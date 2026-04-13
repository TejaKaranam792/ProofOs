import { Router, Request, Response } from "express";
import { prisma } from "@proofos/db";
import { z } from "zod";
import { authenticate } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import { verificationQueue } from "../queues";
import { mintProofOnChain } from "../services/blockchain";
import { uploadMetadataToIPFS } from "../services/ipfs";

const router = Router();

// ─── Submit Proof ─────────────────────────────────────────────────────────────

const submitSchema = z.object({
  proofType: z.enum(["GITHUB_PR", "GITHUB_COMMIT", "GITHUB_REPO", "TASK_COMPLETION", "BOUNTY", "CERTIFICATION"]),
  title: z.string().min(5).max(100),
  description: z.string().min(20).max(1000),
  evidenceUrl: z.string().url(),
  skillTags: z.array(z.string()).max(10).default([]),
});

router.post("/submit", authenticate, validateBody(submitSchema), async (req: Request, res: Response) => {
  try {
    const { userId } = (req as any).user;
    const { proofType, title, description, evidenceUrl, skillTags } = req.body;

    // Check for duplicates
    const existingProof = await prisma.proof.findFirst({
      where: { evidenceUrl },
      select: { userId: true, status: true }
    });

    if (existingProof) {
      if (existingProof.userId === userId) {
        return res.status(400).json({ success: false, error: "You have already submitted this evidence." });
      } else {
        return res.status(400).json({ success: false, error: "This evidence has already been claimed by another user." });
      }
    }

    const proof = await prisma.proof.create({
      data: {
        userId,
        proofType,
        title,
        description,
        evidenceUrl,
        skillTags,
        status: "PENDING",
      },
    });

    // Queue for async verification
    await verificationQueue.add("verify-proof", {
      proofId: proof.id,
      userId,
      proofType,
      evidenceUrl,
    });

    return res.status(201).json({
      success: true,
      data: proof,
      message: "Proof submitted! Verification in progress.",
    });
  } catch (err) {
    console.error("Submit proof error:", err);
    return res.status(500).json({ success: false, error: "Failed to submit proof" });
  }
});

// ─── Get User Proofs ──────────────────────────────────────────────────────────

router.get("/my", authenticate, async (req: Request, res: Response) => {
  try {
    const { userId } = (req as any).user;
    const { page = "1", limit = "10", status } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: any = { userId };
    if (status) where.status = status;

    const [proofs, total] = await Promise.all([
      prisma.proof.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limitNum,
      }),
      prisma.proof.count({ where }),
    ]);

    return res.json({
      success: true,
      data: {
        items: proofs,
        total,
        page: pageNum,
        limit: limitNum,
        hasMore: skip + limitNum < total,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: "Failed to fetch proofs" });
  }
});

// ─── Get Proof by ID ──────────────────────────────────────────────────────────

router.get("/:id", async (req: Request, res: Response) => {
  try {
    const proof = await prisma.proof.findUnique({
      where: { id: req.params.id },
      include: {
        user: {
          select: {
            walletAddress: true,
            displayName: true,
            avatarUrl: true,
            githubUsername: true,
          },
        },
      },
    });

    if (!proof) return res.status(404).json({ success: false, error: "Proof not found" });

    return res.json({ success: true, data: proof });
  } catch (err) {
    return res.status(500).json({ success: false, error: "Failed to fetch proof" });
  }
});

// ─── Manual Trigger Mint (after verification) ─────────────────────────────────

router.post("/:id/mint", authenticate, async (req: Request, res: Response) => {
  try {
    const { userId } = (req as any).user;
    const proof = await prisma.proof.findFirst({
      where: { id: req.params.id, userId },
    });

    if (!proof) return res.status(404).json({ success: false, error: "Proof not found" });
    if (proof.status !== "VERIFIED") {
      return res.status(400).json({ success: false, error: "Proof must be verified before minting" });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(404).json({ success: false, error: "User not found" });

    // Update to minting
    await prisma.proof.update({ where: { id: proof.id }, data: { status: "MINTING" } });

    // Upload metadata to IPFS
    const metadataURI = await uploadMetadataToIPFS({
      name: proof.title,
      description: proof.description,
      proofType: proof.proofType,
      evidenceUrl: proof.evidenceUrl,
      walletAddress: user.walletAddress,
      githubUsername: user.githubUsername || undefined,
      skillTags: proof.skillTags,
      verifiedAt: proof.verifiedAt?.toISOString() || new Date().toISOString(),
    });

    // Mint on-chain
    const { tokenId, txHash } = await mintProofOnChain({
      to: user.walletAddress,
      metadataURI,
      proofType: proof.proofType,
      title: proof.title,
      evidenceUrl: proof.evidenceUrl,
      reputationDelta: proof.reputationDelta,
    });

    const updatedProof = await prisma.proof.update({
      where: { id: proof.id },
      data: {
        status: "MINTED",
        tokenId,
        txHash,
        metadataURI,
        mintedAt: new Date(),
      },
    });

    return res.json({ success: true, data: updatedProof, message: "SBT minted successfully!" });
  } catch (err) {
    console.error("Mint error:", err);
    await prisma.proof.update({ where: { id: req.params.id }, data: { status: "VERIFIED" } });
    return res.status(500).json({ success: false, error: "Minting failed" });
  }
});

// ─── Get Proofs for Public Profile ────────────────────────────────────────────

router.get("/public/:walletAddress", async (req: Request, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { walletAddress: req.params.walletAddress.toLowerCase() },
    });

    if (!user) return res.status(404).json({ success: false, error: "User not found" });

    const proofs = await prisma.proof.findMany({
      where: { userId: user.id, status: "MINTED" },
      orderBy: { mintedAt: "desc" },
    });

    return res.json({ success: true, data: proofs });
  } catch (err) {
    return res.status(500).json({ success: false, error: "Failed to fetch proofs" });
  }
});

export default router;
