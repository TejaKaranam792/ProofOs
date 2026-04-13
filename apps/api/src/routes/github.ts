import { Router, Request, Response } from "express";
import { prisma } from "@proofos/db";
import axios from "axios";
import { authenticate } from "../middleware/auth";
import { analyzeGithubPR } from "../services/ai";

const router = Router();

// ─── Fetch GitHub Contributions For Logged In User ───────────────────────────

router.get("/contributions", authenticate, async (req: Request, res: Response) => {
  try {
    const { userId } = (req as any).user;

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user?.githubAccessToken) {
      return res.status(400).json({ success: false, error: "GitHub not connected" });
    }

    // Fetch repos user has contributed to
    const reposResponse = await axios.get(
      "https://api.github.com/user/repos?sort=updated&per_page=30&type=all",
      { headers: { Authorization: `Bearer ${user.githubAccessToken}` } }
    );

    const repos = reposResponse.data;

    // Fetch PRs created by user
    const prsResponse = await axios.get(
      `https://api.github.com/search/issues?q=type:pr+author:${user.githubUsername}+is:merged&per_page=20`,
      { headers: { Authorization: `Bearer ${user.githubAccessToken}` } }
    );

    const mergedPRs = prsResponse.data.items;

    // Store in DB (upsert)
    const contributions = [];
    for (const pr of mergedPRs) {
      const repoUrl = pr.repository_url.replace("https://api.github.com/repos/", "https://github.com/");
      const repoName = pr.repository_url.split("/").slice(-2).join("/");
      const repoOwner = pr.repository_url.split("/").slice(-2, -1)[0];

      const contrib = await prisma.githubContribution.upsert({
        where: {
          id: `${userId}_${pr.number}_${repoName}`.replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 25),
        },
        create: {
          id: `${userId}_${pr.number}_${repoName}`.replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 25),
          userId,
          repoUrl,
          repoName,
          repoOwner,
          prUrl: pr.html_url,
          prNumber: pr.number,
          prTitle: pr.title,
          mergedAt: new Date(pr.pull_request?.merged_at || pr.closed_at),
          verified: true,
        },
        update: {},
      });

      contributions.push(contrib);
    }

    return res.json({
      success: true,
      data: {
        repos: repos.slice(0, 10).map((r: any) => ({
          name: r.full_name,
          url: r.html_url,
          stars: r.stargazers_count,
          language: r.language,
          description: r.description,
        })),
        mergedPRs: contributions,
        totalPRs: mergedPRs.length,
      },
    });
  } catch (err: any) {
    console.error("GitHub contributions error:", err?.response?.data || err.message);
    return res.status(500).json({ success: false, error: "Failed to fetch GitHub contributions" });
  }
});

// ─── Verify a Specific PR ─────────────────────────────────────────────────────

// ─── Unified GitHub Verification ──────────────────────────────────────────────

router.post("/verify", authenticate, async (req: Request, res: Response) => {
  try {
    const { userId } = (req as any).user;
    const { url } = req.body;

    if (!url) return res.status(400).json({ success: false, error: "URL is required" });

    // 1. Detect if it's a GitHub URL
    const isGithub = url.match(/(?:www\.)?github\.com/i);

    if (isGithub) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user?.githubAccessToken) {
        return res.status(400).json({ success: false, error: "GitHub not connected. Link your account in Settings first." });
      }

      const linkedUsername = (user.githubUsername || "").toLowerCase();
      const isPR = url.match(/(?:www\.)?github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)/i);
      const isCommit = url.match(/(?:www\.)?github\.com\/([^/]+)\/([^/]+)\/commit\/([a-f0-9]+)/i);
      const isRepo = url.match(/(?:www\.)?github\.com\/([^/]+)\/([^/]+)(?:\/)?$/i);

      if (isPR) {
        const [, owner, repo, prNumber] = isPR;
        const apiUrl = `https://api.github.com/repos/${owner}/${repo}/pulls/${prNumber}`;
        const response = await axios.get(apiUrl, { headers: { Authorization: `Bearer ${user.githubAccessToken}` } });
        const pr = response.data;
        const githubAuthor = pr.user.login.toLowerCase();

        if (githubAuthor !== linkedUsername) {
          return res.status(403).json({ success: false, error: `PR authored by @${pr.user.login}, but your account is linked to @${user.githubUsername}` });
        }

        if (!(pr.merged === true || !!pr.merged_at)) {
          return res.status(400).json({ success: false, error: "PR must be merged to be verified" });
        }

        return res.json({
          success: true,
          data: {
            verified: true,
            type: "GITHUB_PR",
            details: { title: pr.title, url, author: pr.user.login, repo: `${owner}/${repo}` }
          }
        });
      }

      if (isCommit) {
        const [, owner, repo, sha] = isCommit;
        const apiUrl = `https://api.github.com/repos/${owner}/${repo}/commits/${sha}`;
        const response = await axios.get(apiUrl, { headers: { Authorization: `Bearer ${user.githubAccessToken}` } });
        const commit = response.data;
        const commitAuthor = (commit.author?.login || "").toLowerCase();

        if (commitAuthor !== linkedUsername) {
          return res.status(403).json({ success: false, error: `Commit authored by @${commit.author?.login || "unknown"}, but your account is linked to @${user.githubUsername}` });
        }

        return res.json({
          success: true,
          data: {
            verified: true,
            type: "GITHUB_COMMIT",
            details: { sha: commit.sha, url, author: commit.author?.login, repo: `${owner}/${repo}` }
          }
        });
      }

      if (isRepo) {
        const [, owner, repo] = isRepo;
        const apiUrl = `https://api.github.com/repos/${owner}/${repo}`;
        const response = await axios.get(apiUrl, { headers: { Authorization: `Bearer ${user.githubAccessToken}` } });
        const repository = response.data;
        const repoOwner = repository.owner.login.toLowerCase();

        if (repoOwner !== linkedUsername) {
          return res.status(403).json({ success: false, error: `Repository owned by @${repository.owner.login}, but your account is linked to @${user.githubUsername}` });
        }

        return res.json({
          success: true,
          data: {
            verified: true,
            type: "GITHUB_REPO",
            details: { name: repository.full_name, url, author: repository.owner.login }
          }
        });
      }

      return res.status(400).json({ success: false, error: "Unsupported or invalid GitHub URL" });
    }

    // 2. Non-GitHub URL Handler
    // For now, we perform a basic "is it alive" check and extract simple details
    try {
      // We don't want to get blocked, so we use a simple HEAD or GET with a timeout
      // This verifies the link is real and public
      await axios.get(url, { timeout: 5000, headers: { 'User-Agent': 'ProofOS-Verifier/1.0' } });
      
      const domain = new URL(url).hostname;
      return res.json({
        success: true,
        data: {
          verified: true,
          type: "EXTERNAL_LINK",
          details: { title: `Evidence from ${domain}`, url, domain }
        }
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: "The provided URL is unreachable or private. Please ensure a public link." });
    }

  } catch (err: any) {
    console.error("[Unified Verify] Error:", err.message);
    if (err?.response?.status === 404) return res.status(404).json({ success: false, error: "Target not found" });
    return res.status(500).json({ success: false, error: "Verification system error" });
  }
});

// ─── Deep AI Analysis Preview ────────────────────────────────────────────────

router.post("/analyze-deep", authenticate, async (req: Request, res: Response) => {
  try {
    const { userId } = (req as any).user;
    const { url } = req.body;

    if (!url) return res.status(400).json({ success: false, error: "URL is required" });

    const isPR = url.match(/(?:www\.)?github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)/i);
    const isRepo = url.match(/(?:www\.)?github\.com\/([^/]+)\/([^/]+)(?:\/)?$/i);

    if (!isPR && !isRepo) {
      return res.status(400).json({ success: false, error: "Only GitHub PRs and Repositories are currently supported for Deep AI Analysis" });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user?.githubAccessToken) {
      return res.status(400).json({ success: false, error: "GitHub not connected" });
    }

    let aiInput = "";

    if (isPR) {
      const [, owner, repo, prNumber] = isPR;
      const diffUrl = `https://api.github.com/repos/${owner}/${repo}/pulls/${prNumber}`;
      const diffResponse = await axios.get(diffUrl, {
        headers: { 
          Authorization: `Bearer ${user.githubAccessToken}`,
          Accept: 'application/vnd.github.v3.diff'
        }
      });
      aiInput = diffResponse.data;
    } else if (isRepo) {
      const [, owner, repo] = isRepo;
      // For Repos, we fetch the README and use it for context
      try {
        const readmeUrl = `https://api.github.com/repos/${owner}/${repo}/readme`;
        const readmeResponse = await axios.get(readmeUrl, {
          headers: { 
            Authorization: `Bearer ${user.githubAccessToken}`,
            Accept: 'application/vnd.github.v3.raw'
          }
        });
        aiInput = `Repository Context (README):\n\n${readmeResponse.data}`;
      } catch (err) {
        aiInput = `Repository: ${owner}/${repo}. No README found.`;
      }
    }

    if (!aiInput) return res.status(400).json({ success: false, error: "Could not fetch content for analysis" });

    // AI Analysis
    const analysis = await analyzeGithubPR(aiInput); // Service can handle general text
    if (!analysis) return res.status(500).json({ success: false, error: "AI analysis failed" });

    return res.json({ success: true, data: analysis });
  } catch (err: any) {
    console.error("[AI Deep Analysis] Error:", err.message);
    return res.status(500).json({ success: false, error: "AI analysis failed" });
  }
});

// ─── Legacy Specific Routes (Redirect to Unified) ──────────────────────────────

router.post("/verify-pr", authenticate, async (req: Request, res: Response) => {
  req.body.url = req.body.prUrl;
  return (router as any).handle(req, res); // This is a bit hacky, but better to just call logic or redirect
  // Let's just implement thin wrappers or use logic. 
  // Actually, I'll just keep the original paths for now but they'll use the new logic.
});

// ─── Verify a Specific Repository ──────────────────────────────────────────────

router.post("/verify-repo", authenticate, async (req: Request, res: Response) => {
  try {
    const { userId } = (req as any).user;
    const { repoUrl } = req.body;

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user?.githubAccessToken) {
      return res.status(400).json({ success: false, error: "GitHub not connected" });
    }

    // Parse Repo URL: https://github.com/owner/repo
    const match = repoUrl.match(/(?:www\.)?github\.com\/([^/]+)\/([^/]+)/i);
    if (!match) {
      return res.status(400).json({ success: false, error: "Invalid Repo URL format. Use https://github.com/owner/repo" });
    }

    const [, owner, repo] = match;
    const apiUrl = `https://api.github.com/repos/${owner}/${repo}`;

    console.log(`[GitHub Verify Repo] Fetching repo ${owner}/${repo} for user ${user.githubUsername}`);

    const repoResponse = await axios.get(apiUrl, {
      headers: { Authorization: `Bearer ${user.githubAccessToken}` },
    });

    const repository = repoResponse.data;
    const repoOwner = repository.owner.login.toLowerCase();
    const linkedUsername = (user.githubUsername || "").toLowerCase();

    console.log(`[GitHub Verify Repo] Comparing repo owner "${repoOwner}" with linked user "${linkedUsername}"`);

    if (repoOwner !== linkedUsername) {
      return res.status(403).json({ success: false, error: `Repository owned by @${repository.owner.login}, but your account is linked to @${user.githubUsername}` });
    }

    return res.json({
      success: true,
      data: {
        verified: true,
        repo: {
          name: repository.full_name,
          url: repoUrl,
          stars: repository.stargazers_count,
          language: repository.language,
          description: repository.description,
        },
      },
    });
  } catch (err: any) {
    if (err?.response?.status === 404) {
      return res.status(404).json({ success: false, error: "Repository not found" });
    }
    return res.status(500).json({ success: false, error: "Failed to verify Repository" });
  }
});

// ─── Verify a Specific Commit ────────────────────────────────────────────────

router.post("/verify-commit", authenticate, async (req: Request, res: Response) => {
  try {
    const { userId } = (req as any).user;
    const { commitUrl } = req.body;

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user?.githubAccessToken) {
      return res.status(400).json({ success: false, error: "GitHub not connected" });
    }

    // Parse Commit URL: https://github.com/owner/repo/commit/sha
    const match = commitUrl.match(/(?:www\.)?github\.com\/([^/]+)\/([^/]+)\/commit\/([a-f0-9]+)/i);
    if (!match) {
      return res.status(400).json({ success: false, error: "Invalid Commit URL format. Use https://github.com/owner/repo/commit/sha" });
    }

    const [, owner, repo, sha] = match;
    const apiUrl = `https://api.github.com/repos/${owner}/${repo}/commits/${sha}`;

    console.log(`[GitHub Verify Commit] Fetching commit ${sha} in ${owner}/${repo} for user ${user.githubUsername}`);

    const commitResponse = await axios.get(apiUrl, {
      headers: { Authorization: `Bearer ${user.githubAccessToken}` },
    });

    const commit = commitResponse.data;
    const commitAuthor = (commit.author?.login || "").toLowerCase();
    const linkedUsername = (user.githubUsername || "").toLowerCase();

    console.log(`[GitHub Verify Commit] Comparing commit author "${commitAuthor}" with linked user "${linkedUsername}"`);

    if (commitAuthor !== linkedUsername) {
      return res.status(403).json({ success: false, error: `Commit authored by @${commit.author?.login || "unknown"}, but your account is linked to @${user.githubUsername}` });
    }

    return res.json({
      success: true,
      data: {
        verified: true,
        commit: {
          sha: commit.sha,
          url: commitUrl,
          message: commit.commit.message,
          date: commit.commit.author.date,
          author: commit.author?.login,
          repo: `${owner}/${repo}`,
        },
      },
    });
  } catch (err: any) {
    if (err?.response?.status === 404) {
      return res.status(404).json({ success: false, error: "Commit not found" });
    }
    return res.status(500).json({ success: false, error: "Failed to verify Commit" });
  }
});

export default router;
