import { Router, Request, Response } from "express";
import { prisma } from "@proofos/db";
import { getReputationLevel } from "@proofos/shared";

const router = Router();

// ─── Get Reputation Score By Wallet ──────────────────────────────────────────

router.get("/:address", async (req: Request, res: Response) => {
  try {
    const address = req.params.address.toLowerCase();

    const user = await prisma.user.findUnique({
      where: { walletAddress: address },
      select: {
        reputationScore: true,
        trustScore: true,
        hireReadyScore: true,
        skillGraph: true,
        proofs: {
          where: { status: "MINTED" },
          select: { proofType: true, reputationDelta: true },
        },
        reputationEvents: {
          orderBy: { createdAt: "desc" },
          take: 20,
          select: { delta: true, reason: true, createdAt: true },
        },
      },
    });

    if (!user) {
      return res.status(404).json({ success: false, error: "User not found" });
    }

    const breakdown = {
      github: 0,
      task: 0,
      bounty: 0,
      certification: 0,
    };

    for (const proof of user.proofs) {
      if (["GITHUB_PR", "GITHUB_COMMIT", "GITHUB_REPO"].includes(proof.proofType)) {
        breakdown.github += proof.reputationDelta;
      } else if (proof.proofType === "TASK_COMPLETION") {
        breakdown.task += proof.reputationDelta;
      } else if (proof.proofType === "BOUNTY") {
        breakdown.bounty += proof.reputationDelta;
      } else if (proof.proofType === "CERTIFICATION") {
        breakdown.certification += proof.reputationDelta;
      }
    }

    return res.json({
      success: true,
      data: {
        address,
        totalScore: user.reputationScore,
        trustScore: user.trustScore,
        hireReadyScore: user.hireReadyScore,
        skillGraph: user.skillGraph,
        level: getReputationLevel(user.reputationScore),
        breakdown,
        history: user.reputationEvents,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: "Failed to fetch reputation" });
  }
});

// ─── Leaderboard ──────────────────────────────────────────────────────────────

router.get("/leaderboard/top", async (req: Request, res: Response) => {
  try {
    const { limit = "20" } = req.query;

    const users = await prisma.user.findMany({
      where: { reputationScore: { gt: 0 } },
      orderBy: { reputationScore: "desc" },
      take: Math.min(parseInt(limit as string), 100),
      select: {
        walletAddress: true,
        displayName: true,
        avatarUrl: true,
        githubUsername: true,
        reputationScore: true,
        trustScore: true,
        hireReadyScore: true,
        _count: { select: { proofs: { where: { status: "MINTED" } } } },
      },
    });

    return res.json({
      success: true,
      data: users.map((u: any, i: number) => ({
        rank: i + 1,
        ...u,
        level: getReputationLevel(u.reputationScore),
        proofCount: u._count.proofs,
      })),
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: "Failed to fetch leaderboard" });
  }
});

export default router;
