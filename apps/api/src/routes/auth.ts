import { Router, Request, Response } from "express";
import { prisma } from "@proofos/db";
import { SiweMessage } from "siwe";
import jwt from "jsonwebtoken";
import axios from "axios";
import { z } from "zod";
import { validateBody } from "../middleware/validate";

const router = Router();

// ─── SIWE: Get Nonce ─────────────────────────────────────────────────────────

router.get("/nonce/:address", async (req: Request, res: Response) => {
  try {
    const { address } = req.params;
    const nonce = Math.random().toString(36).slice(2) + Date.now().toString(36);

    // Store nonce in DB (expires in 5 min in production via redis)
    await prisma.user.upsert({
      where: { walletAddress: address.toLowerCase() },
      create: { walletAddress: address.toLowerCase(), nonce },
      update: { nonce },
    });

    res.json({ success: true, data: { nonce } });
  } catch (err) {
    res.status(500).json({ success: false, error: "Failed to generate nonce" });
  }
});

// ─── SIWE: Verify Signature ───────────────────────────────────────────────────

const siweSchema = z.object({
  message: z.string(),
  signature: z.string(),
});

router.post("/verify", validateBody(siweSchema), async (req: Request, res: Response) => {
  try {
    const { message, signature } = req.body;

    const siweMessage = new SiweMessage(message);
    const result = await siweMessage.verify({ signature });

    if (!result.success) {
      return res.status(401).json({ success: false, error: "Invalid signature" });
    }

    const address = result.data.address.toLowerCase();

    // Load user and check nonce
    const user = await prisma.user.findUnique({ where: { walletAddress: address } });
    if (!user || user.nonce !== siweMessage.nonce) {
      return res.status(401).json({ success: false, error: "Invalid or expired nonce" });
    }

    // Clear nonce after use
    await prisma.user.update({
      where: { walletAddress: address },
      data: { nonce: null },
    });

    const token = jwt.sign(
      { userId: user.id, address: user.walletAddress, role: user.role },
      process.env.JWT_SECRET!,
      { expiresIn: (process.env.JWT_EXPIRY as any) || "7d" }
    );

    return res.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          walletAddress: user.walletAddress,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
          role: user.role,
          githubUsername: user.githubUsername,
          reputationScore: user.reputationScore,
        },
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: "Authentication failed" });
  }
});

// ─── GitHub OAuth Initiate ────────────────────────────────────────────────────

router.get("/github", (req: Request, res: Response) => {
  const state = req.query.wallet as string;
  const githubAuthUrl = `https://github.com/login/oauth/authorize?client_id=${process.env.GITHUB_CLIENT_ID}&redirect_uri=${process.env.GITHUB_CALLBACK_URL}&scope=read:user,repo&state=${state}`;
  res.redirect(githubAuthUrl);
});

// ─── GitHub OAuth Callback ────────────────────────────────────────────────────

router.get("/github/callback", async (req: Request, res: Response) => {
  const { code, state: walletAddress } = req.query;

  if (!code || !walletAddress) {
    return res.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/settings?error=github_failed`);
  }

  try {
    // Exchange code for token
    const tokenResponse = await axios.post(
      "https://github.com/login/oauth/access_token",
      {
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
      },
      { headers: { Accept: "application/json" } }
    );

    const { access_token } = tokenResponse.data;

    // Get GitHub user info
    const userResponse = await axios.get("https://api.github.com/user", {
      headers: { Authorization: `Bearer ${access_token}` },
    });

    const githubUser = userResponse.data;

    // Link to existing wallet user or reject if GitHub already linked to another wallet
    const existingGithubUser = await prisma.user.findUnique({
      where: { githubId: String(githubUser.id) },
    });

    if (existingGithubUser) {
      const dbWallet = existingGithubUser.walletAddress.toLowerCase();
      const oauthWallet = (walletAddress as string).toLowerCase();
      
      if (dbWallet !== oauthWallet) {
        console.warn(`GitHub Link Mismatch: GitHub ID ${githubUser.id} already linked to ${dbWallet}, but current wallet is ${oauthWallet}`);
        return res.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/settings?error=github_already_linked`);
      }
    }

    await prisma.user.update({
      where: { walletAddress: (walletAddress as string).toLowerCase() },
      data: {
        githubId: String(githubUser.id),
        githubUsername: githubUser.login,
        githubAccessToken: access_token,
        avatarUrl: githubUser.avatar_url,
        displayName: githubUser.name || githubUser.login,
        email: githubUser.email,
      },
    });

    return res.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/settings?github=connected`);
  } catch (err) {
    console.error("GitHub OAuth error:", err);
    return res.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/settings?error=github_failed`);
  }
});

// ─── Get Current User ─────────────────────────────────────────────────────────

router.get("/me", async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ success: false, error: "No token provided" });
  }

  try {
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        walletAddress: true,
        displayName: true,
        avatarUrl: true,
        bio: true,
        role: true,
        githubUsername: true,
        reputationScore: true,
        email: true,
        createdAt: true,
      },
    });

    if (!user) return res.status(404).json({ success: false, error: "User not found" });

    return res.json({ success: true, data: user });
  } catch {
    return res.status(401).json({ success: false, error: "Invalid token" });
  }
});

export default router;
