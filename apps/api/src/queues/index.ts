import Bull from "bull";
import { prisma } from "@proofos/db";
import { PROOF_REPUTATION_WEIGHTS } from "@proofos/shared";
import { mintProofOnChain } from "../services/blockchain";
import { uploadMetadataToIPFS } from "../services/ipfs";
import { updateReputationOnChain } from "../services/blockchain";
import { analyzeGithubPR, generateEmbeddings } from "../services/ai";
import { calculateWeightedReputation, calculateHireReadyScore, updateSkillGraph } from "../services/trust-engine";
import axios from "axios";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

export const verificationQueue = new Bull("verification", REDIS_URL);

export async function setupQueues() {
  // Process verification jobs
  verificationQueue.process("verify-proof", 5, async (job) => {
    const { proofId, userId, proofType, evidenceUrl } = job.data;

    try {
      console.log(`[Queue] Verifying proof ${proofId} (${proofType})`);

      // Update status to verifying
      await prisma.proof.update({
        where: { id: proofId },
        data: { status: "VERIFYING" },
      });

      // ─── Verify Evidence Based on Type ─────────────────────────────────

      let verified = false;
      let aiAnalysis = null;
      let embeddings = null;

      if (proofType === "GITHUB_PR") {
        verified = await verifyGithubPR(userId, evidenceUrl);
        if (verified) {
          // Fetch PR diff and analyze with AI
          const diffUrl = `${evidenceUrl}.diff`;
          try {
            const { data: diff } = await axios.get(diffUrl);
            aiAnalysis = await analyzeGithubPR(diff);
            // Generate embeddings for the PR title and ai summary
            if (aiAnalysis) {
              embeddings = await generateEmbeddings(`${aiAnalysis.summary} ${aiAnalysis.skills.join(" ")}`);
            }
          } catch (e) {
            console.warn("Could not fetch PR diff for AI analysis", e);
          }
        }
      } else if (proofType === "GITHUB_COMMIT") {
        verified = await verifyGithubCommit(userId, evidenceUrl);
      } else if (proofType === "GITHUB_REPO") {
        verified = await verifyGithubRepo(userId, evidenceUrl);
      } else if (["TASK_COMPLETION", "BOUNTY", "CERTIFICATION"].includes(proofType)) {
        try {
          await axios.get(evidenceUrl, { timeout: 5000, headers: { 'User-Agent': 'ProofOS-Verifier/1.0' } });
          verified = true;
        } catch {
          verified = false;
        }
      }

      if (!verified) {
        await prisma.proof.update({
          where: { id: proofId },
          data: {
            status: "REJECTED",
            rejectionReason: "Could not verify evidence authenticity",
          },
        });
        return { success: false, reason: "Verification failed" };
      }

      // ─── Calculate Weighted Scores ─────────────────────────────────────

      const { delta, trustIncrement } = calculateWeightedReputation({
        proofType: proofType as any,
        complexityScore: aiAnalysis?.complexity,
        impactScore: aiAnalysis?.impact,
      });

      // ─── Mark Verified + Update Reputation DB ───────────────────────────

      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) throw new Error("User not found");

      const newSkillGraph = updateSkillGraph(
        user.skillGraph, 
        aiAnalysis?.skills || [], 
        delta
      );

      const newReputation = user.reputationScore + delta;
      const newTrust = user.trustScore + trustIncrement;
      const hireReadyScore = calculateHireReadyScore(newReputation, newTrust);

      await Promise.all([
        prisma.proof.update({
          where: { id: proofId },
          data: { 
            status: "VERIFIED", 
            reputationDelta: delta, 
            verifiedAt: new Date(),
            complexityScore: aiAnalysis?.complexity,
            impactScore: aiAnalysis?.impact,
            aiAnalysis: aiAnalysis as any,
            embeddings: embeddings as any,
            skillTags: aiAnalysis?.skills ? { set: aiAnalysis.skills } : undefined
          },
        }),
        prisma.user.update({
          where: { id: userId },
          data: { 
            reputationScore: newReputation,
            trustScore: Math.min(100, newTrust),
            hireReadyScore,
            skillGraph: newSkillGraph
          },
        }),
        prisma.reputationEvent.create({
          data: {
            userId,
            proofId,
            delta,
            reason: `Verified ${proofType.replace("_", " ").toLowerCase()} proof (Trust +${trustIncrement})`,
          },
        }),
      ]);

      // ─── Auto-Mint SBT ────────────────────────────────────────────────

      const proof = await prisma.proof.findUnique({ where: { id: proofId } });
      if (!proof) throw new Error("Proof not found");

      await prisma.proof.update({ where: { id: proofId }, data: { status: "MINTING" } });

      const metadataURI = await uploadMetadataToIPFS({
        name: proof.title,
        description: proof.description,
        proofType: proof.proofType,
        evidenceUrl: proof.evidenceUrl,
        walletAddress: user.walletAddress,
        githubUsername: user.githubUsername || undefined,
        skillTags: proof.skillTags,
        verifiedAt: new Date().toISOString(),
      });

      const { tokenId, txHash } = await mintProofOnChain({
        to: user.walletAddress,
        metadataURI,
        proofType: proof.proofType,
        title: proof.title,
        evidenceUrl: proof.evidenceUrl,
        reputationDelta: delta,
      });

      await updateReputationOnChain(user.walletAddress, delta, proofType);

      await prisma.proof.update({
        where: { id: proofId },
        data: { status: "MINTED", tokenId, txHash, metadataURI, mintedAt: new Date() },
      });

      console.log(`[Queue] Proof ${proofId} minted! Token: ${tokenId}, TX: ${txHash}`);
      return { success: true, tokenId, txHash };
    } catch (err) {
      console.error(`[Queue] Proof ${proofId} failed:`, err);
      await prisma.proof.update({
        where: { id: proofId },
        data: { status: "REJECTED", rejectionReason: "Verification pipeline error" },
      }).catch(() => {});
      throw err;
    }
  });

  verificationQueue.on("completed", (job, result) => {
    console.log(`[Queue] Job ${job.id} completed:`, result);
  });

  verificationQueue.on("failed", (job, err) => {
    console.error(`[Queue] Job ${job.id} failed:`, err.message);
  });

  console.log("✅ Bull queues initialized");
}

// ─── GitHub Verification Helpers ──────────────────────────────────────────────

async function verifyGithubPR(userId: string, prUrl: string): Promise<boolean> {
  try {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user?.githubAccessToken || !user.githubUsername) return false;

    const match = prUrl.match(/(?:www\.)?github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)/i);
    if (!match) return false;

    const [, owner, repo, prNumber] = match;
    const response = await axios.get(
      `https://api.github.com/repos/${owner}/${repo}/pulls/${prNumber}`,
      { headers: { Authorization: `Bearer ${user.githubAccessToken}` } }
    );

    const pr = response.data;
    const githubAuthor = pr.user.login.toLowerCase();
    const linkedUsername = user.githubUsername.toLowerCase();

    return (
      githubAuthor === linkedUsername &&
      pr.state === "closed" &&
      (pr.merged === true || !!pr.merged_at)
    );
  } catch {
    return false;
  }
}

async function verifyGithubCommit(userId: string, commitUrl: string): Promise<boolean> {
  try {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user?.githubAccessToken || !user.githubUsername) return false;

    const match = commitUrl.match(/(?:www\.)?github\.com\/([^/]+)\/([^/]+)\/commit\/([a-f0-9]+)/i);
    if (!match) return false;

    const [, owner, repo, sha] = match;
    const response = await axios.get(
      `https://api.github.com/repos/${owner}/${repo}/commits/${sha}`,
      { headers: { Authorization: `Bearer ${user.githubAccessToken}` } }
    );

    const commitAuthor = (response.data.author?.login || "").toLowerCase();
    const linkedUsername = user.githubUsername.toLowerCase();

    return commitAuthor === linkedUsername;
  } catch {
    return false;
  }
}

async function verifyGithubRepo(userId: string, repoUrl: string): Promise<boolean> {
  try {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user?.githubAccessToken || !user.githubUsername) return false;

    const match = repoUrl.match(/(?:www\.)?github\.com\/([^/]+)\/([^/]+)/i);
    if (!match) return false;

    const [, owner, repo] = match;
    const response = await axios.get(
      `https://api.github.com/repos/${owner}/${repo}`,
      { headers: { Authorization: `Bearer ${user.githubAccessToken}` } }
    );

    const repoOwner = (response.data.owner?.login || "").toLowerCase();
    const linkedUsername = user.githubUsername.toLowerCase();

    return repoOwner === linkedUsername;
  } catch {
    return false;
  }
}
