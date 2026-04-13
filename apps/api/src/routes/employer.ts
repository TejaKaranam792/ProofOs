import { Router, Request, Response } from "express";
import { prisma } from "@proofos/db";
import { authenticate } from "../middleware/auth";
import { ethers } from "ethers";
import { generateEmbeddings } from "../services/ai";
import PaymentGatewayABI from "../abis/PaymentGateway.json";

const router = Router();

// ─── Search Candidates ────────────────────────────────────────────────────────

router.get("/search", authenticate, async (req: Request, res: Response) => {
  const { userId } = (req as any).user;
  const { skills, minRep, proofType, q, page = "1", limit = "12" } = req.query;

  try {
    const where: any = {
      role: "USER",
      OR: [
        { proofs: { some: { status: "MINTED" } } },
        { displayName: { not: null } },
        { githubUsername: { not: null } },
      ],
    };

    if (q) {
      where.AND = [
        {
          OR: [
            { displayName: { contains: q as string, mode: "insensitive" } },
            { githubUsername: { contains: q as string, mode: "insensitive" } },
          ],
        },
      ];
    }
    if (minRep) where.reputationScore = { gte: parseInt(minRep as string) };
    if (skills) {
      where.proofs = {
        some: { status: "MINTED", skillTags: { hasSome: (skills as string).split(",") } },
      };
    }
    if (proofType) {
      where.proofs = { some: { status: "MINTED", proofType } };
    }

    const pageNum = parseInt(page as string);
    const limitNum = Math.min(parseInt(limit as string), 50);
    const skip = (pageNum - 1) * limitNum;

    const [candidates, total, subscription] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          walletAddress: true,
          displayName: true,
          avatarUrl: true,
          githubUsername: true,
          reputationScore: true,
          trustScore: true,
          hireReadyScore: true,
          proofs: {
            where: { status: "MINTED" },
            select: { id: true, proofType: true, title: true, skillTags: true, mintedAt: true, evidenceUrl: true, txHash: true },
            take: 3,
          },
          _count: { select: { proofs: { where: { status: "MINTED" } } } },
        },
        orderBy: { hireReadyScore: "desc" },
        skip,
        take: limitNum,
      }),
      prisma.user.count({ where }),
      prisma.subscription.findUnique({ where: { userId } }),
    ]);

    const isPremium = subscription?.plan === "PROFESSIONAL" || subscription?.plan === "ENTERPRISE";

    // Check which candidates have been verified by this employer
    const verificationRecord = await prisma.employerSearch.findMany({
      where: { employerId: userId, paid: true },
      select: { candidateId: true },
    });
    const verifiedCandidateIds = new Set(verificationRecord.map((v: any) => v.candidateId));

    return res.json({
      success: true,
      data: {
        items: candidates.map((c: any) => ({
          ...c,
          proofCount: c._count.proofs,
          isVerified: isPremium || verifiedCandidateIds.has(c.id),
          walletAddress: c.walletAddress,
        })),
        total,
        page: pageNum,
        limit: limitNum,
        hasMore: skip + limitNum < total,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: "Search failed" });
  }
});

// ─── AI Search Assistant ──────────────────────────────────────────────────────

router.get("/ai-search", authenticate, async (req: Request, res: Response) => {
  const { q, limit = "10" } = req.query;

  if (!q) {
    return res.status(400).json({ success: false, error: "Query 'q' is required" });
  }

  try {
    // 1. Generate query embedding
    const queryEmbedding = await generateEmbeddings(q as string);
    if (!queryEmbedding) {
      return res.status(500).json({ success: false, error: "AI Embedding service unavailable" });
    }

    // 2. Fetch candidates with their proof embeddings
    // In a production app with millions of users, we would use PGVector 'vector_l2_ops'
    // or a specialized vector index. For this transformation, we retrieve a high-rep subset.
    const candidates = await prisma.user.findMany({
      where: { role: "USER", reputationScore: { gt: 0 } },
      select: {
        id: true,
        displayName: true,
        walletAddress: true,
        avatarUrl: true,
        reputationScore: true,
        trustScore: true,
        hireReadyScore: true,
        proofs: {
          where: { status: "MINTED", NOT: { embeddings: { equals: null as any } } },
          select: { title: true, embeddings: true },
        },
      },
      orderBy: { hireReadyScore: "desc" },
      take: 100, // Top 100 for fast local similarity check
    });

    // 3. Compute cosine similarity in memory
    const results = candidates.map((candidate: any) => {
      let maxSim = 0;
      candidate.proofs.forEach((proof: any) => {
        if (proof.embeddings) {
          const sim = cosineSimilarity(queryEmbedding, proof.embeddings as unknown as number[]);
          if (sim > maxSim) maxSim = sim;
        }
      });

      return {
        ...candidate,
        matchScore: Math.round(maxSim * 100),
      };
    });

    // 4. Sort by match score and return
    const sorted = results
      .filter((r: any) => r.matchScore > 20) // Filter out weak matches
      .sort((a: any, b: any) => b.matchScore - a.matchScore)
      .slice(0, parseInt(limit as string));

    return res.json({ success: true, data: sorted });
  } catch (err) {
    console.error("AI Search failed:", err);
    return res.status(500).json({ success: false, error: "AI search failed" });
  }
});

function cosineSimilarity(vecA: number[], vecB: number[]): number {
  if (!vecA || !vecB || vecA.length !== vecB.length) return 0;
  let dotProduct = 0;
  let mA = 0;
  let mB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    mA += vecA[i] * vecA[i];
    mB += vecB[i] * vecB[i];
  }
  mA = Math.sqrt(mA);
  mB = Math.sqrt(mB);
  if (mA === 0 || mB === 0) return 0;
  return dotProduct / (mA * mB);
}

// ─── Record Off-Chain Verification (after on-chain tx) ───────────────────────

router.post("/verify-candidate", authenticate, async (req: Request, res: Response) => {
  try {
    const { userId } = (req as any).user;
    const { candidateId, txHash } = req.body;

    if (!candidateId || !txHash) {
      return res.status(400).json({ success: false, error: "Missing candidateId or txHash" });
    }

    // Verify the tx on-chain
    const provider = new ethers.JsonRpcProvider(process.env.SEPOLIA_RPC_URL);
    const receipt = await provider.getTransactionReceipt(txHash);

    if (!receipt || receipt.status !== 1) {
      return res.status(400).json({ success: false, error: "Transaction failed or not found" });
    }

    // Record in DB
    const search = await prisma.employerSearch.upsert({
      where: {
        id: `${userId}_${candidateId}`,
      },
      create: {
        id: `${userId}_${candidateId}`,
        employerId: userId,
        candidateId,
        paid: true,
        txHash,
      },
      update: { paid: true, txHash },
    });

    // Return full profile
    const candidate = await prisma.user.findUnique({
      where: { id: candidateId },
      select: {
        id: true,
        walletAddress: true,
        displayName: true,
        avatarUrl: true,
        bio: true,
        email: true,
        githubUsername: true,
        reputationScore: true,
        proofs: { where: { status: "MINTED" }, orderBy: { mintedAt: "desc" } },
      },
    });

    return res.json({ success: true, data: { search, candidate } });
  } catch (err) {
    console.error("Verify candidate error:", err);
    return res.status(500).json({ success: false, error: "Failed to record verification" });
  }
});

// ─── Get Employer's Verified Candidates ───────────────────────────────────────

router.get("/my-candidates", authenticate, async (req: Request, res: Response) => {
  try {
    const { userId } = (req as any).user;

    const searches = await prisma.employerSearch.findMany({
      where: { employerId: userId, paid: true },
      include: {
        candidate: {
          select: {
            id: true,
            walletAddress: true,
            displayName: true,
            avatarUrl: true,
            email: true,
            githubUsername: true,
            reputationScore: true,
            proofs: {
              where: { status: "MINTED" },
              orderBy: { mintedAt: "desc" },
              take: 5,
            },
            _count: { select: { proofs: { where: { status: "MINTED" } } } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return res.json({
      success: true,
      data: searches.map((s: any) => ({
        ...s.candidate,
        verifiedAt: s.createdAt,
        txHash: s.txHash,
        proofCount: s.candidate._count.proofs,
      })),
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: "Failed to fetch candidates" });
  }
});

export default router;
