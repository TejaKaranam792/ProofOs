import { Router, Request, Response } from "express";
import { prisma } from "@proofos/db";
import { z } from "zod";
import { authenticate } from "../middleware/auth";
import { validateBody } from "../middleware/validate";

const router = Router();

// ─── Get Public Profile By Wallet ─────────────────────────────────────────────

router.get("/:walletAddress", async (req: Request, res: Response) => {
  try {
    const address = req.params.walletAddress.toLowerCase();

    const user = await prisma.user.findUnique({
      where: { walletAddress: address },
      select: {
        id: true,
        walletAddress: true,
        displayName: true,
        avatarUrl: true,
        bio: true,
        email: true,
        githubUsername: true,
        reputationScore: true,
        role: true,
        createdAt: true,
        proofs: {
          where: { status: "MINTED" },
          orderBy: { mintedAt: "desc" },
          take: 20,
        },
        reputationEvents: {
          orderBy: { createdAt: "desc" },
          take: 10,
        },
        _count: {
          select: { proofs: { where: { status: "MINTED" } } },
        },
      },
    });

    if (!user) {
      return res.status(404).json({ success: false, error: "User not found" });
    }

    const skillMap: Record<string, number> = {};
    for (const proof of user.proofs) {
      for (const tag of proof.skillTags) {
        skillMap[tag] = (skillMap[tag] || 0) + 1;
      }
    }

    const topSkills = Object.entries(skillMap)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([skill, count]) => ({ skill, count }));

    return res.json({
      success: true,
      data: {
        ...user,
        topSkills,
        proofCount: user._count.proofs,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: "Failed to fetch user" });
  }
});

// ─── Update Profile ───────────────────────────────────────────────────────────

const updateProfileSchema = z.object({
  displayName: z.string().min(2).max(50).optional(),
  bio: z.string().max(500).optional(),
  email: z.string().email().optional(),
});

router.patch("/profile", authenticate, validateBody(updateProfileSchema), async (req: Request, res: Response) => {
  try {
    const { userId } = (req as any).user;

    const user = await prisma.user.update({
      where: { id: userId },
      data: req.body,
      select: {
        id: true,
        walletAddress: true,
        displayName: true,
        bio: true,
        email: true,
        avatarUrl: true,
        role: true,
        githubUsername: true,
        reputationScore: true,
      },
    });

    return res.json({ success: true, data: user });
  } catch (err) {
    return res.status(500).json({ success: false, error: "Failed to update profile" });
  }
});

// ─── Search Users ─────────────────────────────────────────────────────────────

router.get("/", async (req: Request, res: Response) => {
  try {
    const { q, skills, minRep, page = "1", limit = "12" } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = Math.min(parseInt(limit as string), 50);
    const skip = (pageNum - 1) * limitNum;

    const where: any = {
      role: "USER",
      OR: [
        { proofs: { some: { status: "MINTED" } } },
        { displayName: { not: null } },
        { githubUsername: { not: null } },
      ],
    };

    if (q) {
      where.OR = [
        { displayName: { contains: q as string, mode: "insensitive" } },
        { githubUsername: { contains: q as string, mode: "insensitive" } },
      ];
    }

    if (minRep) {
      where.reputationScore = { gte: parseInt(minRep as string) };
    }

    if (skills) {
      const skillArray = (skills as string).split(",");
      where.proofs = {
        some: {
          status: "MINTED",
          skillTags: { hasSome: skillArray },
        },
      };
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { reputationScore: "desc" },
        skip,
        take: limitNum,
        select: {
          id: true,
          walletAddress: true,
          displayName: true,
          avatarUrl: true,
          githubUsername: true,
          reputationScore: true,
          createdAt: true,
          proofs: {
            where: { status: "MINTED" },
            select: { proofType: true, skillTags: true, title: true, evidenceUrl: true, txHash: true },
            take: 5,
          },
          _count: { select: { proofs: { where: { status: "MINTED" } } } },
        },
      }),
      prisma.user.count({ where }),
    ]);

    return res.json({
      success: true,
      data: {
        items: users.map((u: any) => ({
          ...u,
          proofCount: u._count.proofs,
          topSkills: [
            ...new Set(u.proofs.flatMap((p: any) => p.skillTags)),
          ].slice(0, 5),
        })),
        total,
        page: pageNum,
        limit: limitNum,
        hasMore: skip + limitNum < total,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: "Failed to search users" });
  }
});

export default router;
