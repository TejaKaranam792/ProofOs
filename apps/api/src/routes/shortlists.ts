import { Router, Request, Response } from "express";
import { prisma } from "@proofos/db";
import { authenticate } from "../middleware/auth";

const router = Router();

// ─── Create Shortlist ─────────────────────────────────────────────────────────

router.post("/", authenticate, async (req: Request, res: Response) => {
  try {
    const { userId } = (req as any).user;
    const { name, description } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, error: "Name is required" });
    }

    const shortlist = await prisma.shortlist.create({
      data: {
        name,
        description,
        employerId: userId,
      },
    });

    return res.json({ success: true, data: shortlist });
  } catch (err) {
    return res.status(500).json({ success: false, error: "Failed to create shortlist" });
  }
});

// ─── List My Shortlists ───────────────────────────────────────────────────────

router.get("/", authenticate, async (req: Request, res: Response) => {
  try {
    const { userId } = (req as any).user;

    const shortlists = await prisma.shortlist.findMany({
      where: { employerId: userId },
      include: {
        _count: { select: { candidates: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return res.json({ success: true, data: shortlists });
  } catch (err) {
    return res.status(500).json({ success: false, error: "Failed to fetch shortlists" });
  }
});

// ─── Add Candidate to Shortlist ──────────────────────────────────────────────

router.post("/:id/candidates", authenticate, async (req: Request, res: Response) => {
  try {
    const { userId } = (req as any).user;
    const shortlistId = req.params.id;
    const { candidateId, notes, matchScore } = req.body;

    // Verify ownership
    const shortlist = await prisma.shortlist.findUnique({
      where: { id: shortlistId },
    });

    if (!shortlist || shortlist.employerId !== userId) {
      return res.status(403).json({ success: false, error: "Forbidden" });
    }

    const item = await prisma.shortlistCandidate.upsert({
      where: {
        shortlistId_candidateId: { shortlistId, candidateId },
      },
      create: {
        shortlistId,
        candidateId,
        notes,
        matchScore,
      },
      update: {
        notes,
        matchScore,
      },
    });

    return res.json({ success: true, data: item });
  } catch (err) {
    return res.status(500).json({ success: false, error: "Failed to add candidate" });
  }
});

// ─── Get Shortlist Details ────────────────────────────────────────────────────

router.get("/:id", authenticate, async (req: Request, res: Response) => {
  try {
    const { userId } = (req as any).user;
    const shortlistId = req.params.id;

    const shortlist = await prisma.shortlist.findUnique({
      where: { id: shortlistId },
      include: {
        candidates: {
          include: {
            candidate: {
              select: {
                id: true,
                displayName: true,
                walletAddress: true,
                avatarUrl: true,
                githubUsername: true,
                reputationScore: true,
                trustScore: true,
                hireReadyScore: true,
                skillGraph: true,
              },
            },
          },
        },
      },
    });

    if (!shortlist || shortlist.employerId !== userId) {
      return res.status(403).json({ success: false, error: "Forbidden" });
    }

    return res.json({ success: true, data: shortlist });
  } catch (err) {
    return res.status(500).json({ success: false, error: "Failed to fetch shortlist" });
  }
});

export default router;
