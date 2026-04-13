"use client";

import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import Link from "next/link";
import {
  Shield, Github, Plus, TrendingUp, Clock, CheckCircle,
  AlertCircle, Zap, Star, Award, ArrowRight, RefreshCw
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import api from "@/lib/api";
import { getReputationLevel, truncateAddress, REPUTATION_THRESHOLDS } from "@proofos/shared";
import toast from "react-hot-toast";

interface Proof {
  id: string;
  proofType: string;
  title: string;
  status: string;
  reputationDelta: number;
  tokenId?: string;
  txHash?: string;
  createdAt: string;
  evidenceUrl?: string;
  skillTags: string[];
}

interface GitHubData {
  repos: any[];
  mergedPRs: any[];
  totalPRs: number;
}

const proofTypeColors: Record<string, string> = {
  GITHUB_PR: "badge-purple",
  GITHUB_COMMIT: "badge-blue",
  GITHUB_REPO: "badge-cyan",
  TASK_COMPLETION: "badge-green",
  BOUNTY: "badge-yellow",
  CERTIFICATION: "badge-pink",
};

function ProofCard({ proof }: { proof: Proof }) {
  const statusClass = `status-${proof.status.toLowerCase()}`;
  return (
    <motion.div
      className="glass-card-hover"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      style={{ padding: "20px" }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "10px" }}>
        <div>
          <span className={`badge ${proofTypeColors[proof.proofType] || "badge-purple"}`} style={{ marginBottom: "6px" }}>
            {proof.proofType.replace(/_/g, " ")}
          </span>
          <h4 style={{ fontWeight: 600, fontSize: "0.95rem", color: "#f0f0ff", marginTop: "4px" }}>{proof.title}</h4>
        </div>
        <span className={statusClass}>{proof.status}</span>
      </div>

      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "10px" }}>
        {proof.skillTags.slice(0, 4).map((tag) => (
          <span key={tag} style={{
            fontSize: "0.7rem", padding: "2px 8px", borderRadius: 100,
            background: "rgba(255,255,255,0.05)", color: "#7070a0",
            border: "1px solid rgba(255,255,255,0.08)",
          }}>
            {tag}
          </span>
        ))}
      </div>

      <div style={{ marginTop: "12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: "0.8rem", color: "#50d0a0", fontWeight: 600 }}>
          +{proof.reputationDelta} REP
        </span>
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          {proof.evidenceUrl && (
            <a
              href={proof.evidenceUrl}
              target="_blank" rel="noopener noreferrer"
              style={{ fontSize: "0.75rem", color: "#a78bfa", textDecoration: "none", display: "flex", alignItems: "center", gap: "3px" }}
            >
              <Github size={12} /> Source
            </a>
          )}
          {proof.txHash && (
            <a
              href={`https://sepolia.etherscan.io/tx/${proof.txHash}`}
              target="_blank" rel="noopener noreferrer"
              style={{ fontSize: "0.75rem", color: "#7070a0", textDecoration: "none" }}
            >
              View TX ↗
            </a>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export default function DashboardPage() {
  const { isConnected } = useAccount();
  const { user, token } = useAuthStore();
  const router = useRouter();
  const [proofs, setProofs] = useState<Proof[]>([]);
  const [github, setGithub] = useState<GitHubData | null>(null);
  const [loading, setLoading] = useState(true);
  const [githubLoading, setGithubLoading] = useState(false);

  useEffect(() => {
    if (!token) {
      router.push("/");
      return;
    }
    loadData();
  }, [token]);

  async function loadData() {
    setLoading(true);
    try {
      const [proofsRes] = await Promise.all([
        api.get("/api/proofs/my?limit=20"),
      ]);
      setProofs(proofsRes.data.data.items);
    } catch (err) {
      toast.error("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  }

  async function fetchGitHub() {
    setGithubLoading(true);
    try {
      const res = await api.get("/api/github/contributions");
      setGithub(res.data.data);
      toast.success(`Found ${res.data.data.totalPRs} merged PRs!`);
    } catch (err: any) {
      if (err?.response?.status === 400) {
        toast.error("Connect your GitHub first in Settings");
        router.push("/settings?connect=github");
      } else {
        toast.error("Failed to fetch GitHub data");
      }
    } finally {
      setGithubLoading(false);
    }
  }

  if (!token) return null;

  const level = user ? getReputationLevel(user.reputationScore) : "NEWCOMER";
  const mintedCount = proofs.filter((p) => p.status === "MINTED").length;
  const pendingCount = proofs.filter((p) => ["PENDING", "VERIFYING", "MINTING"].includes(p.status)).length;

  // Rep progress to next level
  const thresholds = Object.entries(REPUTATION_THRESHOLDS);
  const currentScore = user?.reputationScore || 0;
  const currentLevelIdx = thresholds.findIndex(([l]) => l === level);
  const nextLevel = thresholds[currentLevelIdx + 1];
  const currentThreshold = thresholds[currentLevelIdx]?.[1] || 0;
  const nextThreshold = nextLevel?.[1] || currentScore + 1;
  const progress = Math.min(((currentScore - currentThreshold) / (nextThreshold - currentThreshold)) * 100, 100);

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "32px 24px" }}>

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "32px", flexWrap: "wrap", gap: "16px" }}>
        <div>
          <h1 style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: "1.8rem", fontWeight: 700, color: "#f0f0ff" }}>
            Dashboard
          </h1>
          <p style={{ color: "#7070a0", marginTop: "4px", fontSize: "0.875rem" }}>
            {user?.walletAddress ? truncateAddress(user.walletAddress) : ""}
            {user?.githubUsername && ` · @${user.githubUsername}`}
          </p>
        </div>
        <Link href="/submit" id="submit-proof-btn">
          <button className="btn-primary btn-sm">
            <Plus size={15} style={{ display: "inline", verticalAlign: "middle", marginRight: "6px" }} />
            Submit Proof
          </button>
        </Link>
      </div>

      {/* Stats Row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px", marginBottom: "32px" }}>
        {[
          { label: "Reputation Score", value: user?.reputationScore || 0, icon: TrendingUp, color: "#7c3aed", suffix: " REP" },
          { label: "Proofs Minted", value: mintedCount, icon: Shield, color: "#10b981", suffix: " SBTs" },
          { label: "Pending", value: pendingCount, icon: Clock, color: "#f59e0b", suffix: "" },
          { label: "Level", value: level, icon: Award, color: "#3b82f6", suffix: "" },
        ].map(({ label, value, icon: Icon, color, suffix }) => (
          <div key={label} className="glass-card" style={{ padding: "20px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
              <div style={{
                width: 36, height: 36, borderRadius: 8,
                background: `${color}22`, border: `1px solid ${color}44`,
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <Icon size={18} style={{ color }} />
              </div>
              <span style={{ fontSize: "0.8rem", color: "#7070a0" }}>{label}</span>
            </div>
            <div style={{ fontSize: "1.6rem", fontWeight: 800, fontFamily: "Space Grotesk, sans-serif", color }}>
              {value}{suffix}
            </div>
          </div>
        ))}
      </div>

      {/* Reputation Progress */}
      {nextLevel && (
        <div className="glass-card" style={{ padding: "20px", marginBottom: "32px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "10px" }}>
            <span style={{ fontSize: "0.85rem", fontWeight: 600, color: "#f0f0ff" }}>
              Progress to {nextLevel[0]}
            </span>
            <span style={{ fontSize: "0.8rem", color: "#7070a0" }}>
              {currentScore} / {nextThreshold} REP
            </span>
          </div>
          <div style={{ height: 8, background: "rgba(255,255,255,0.06)", borderRadius: 100, overflow: "hidden" }}>
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 1, ease: "easeOut" }}
              style={{ height: "100%", background: "linear-gradient(90deg, #7c3aed, #3b82f6)", borderRadius: 100 }}
            />
          </div>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: "24px" }}>

        {/* Proofs List */}
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
            <h2 style={{ fontFamily: "Space Grotesk, sans-serif", fontWeight: 600, fontSize: "1.1rem" }}>Your Proofs</h2>
            <button
              onClick={loadData}
              style={{ background: "transparent", border: "none", color: "#7070a0", cursor: "pointer", display: "flex", gap: "4px", alignItems: "center", fontSize: "0.8rem" }}
              id="refresh-proofs-btn"
            >
              <RefreshCw size={13} /> Refresh
            </button>
          </div>

          {loading ? (
            <div style={{ textAlign: "center", padding: "48px", color: "#7070a0" }}>Loading proofs...</div>
          ) : proofs.length === 0 ? (
            <div className="glass-card" style={{ padding: "48px", textAlign: "center" }}>
              <Shield size={40} style={{ color: "#7070a0", marginBottom: "16px" }} />
              <h3 style={{ fontWeight: 600, marginBottom: "8px", color: "#f0f0ff" }}>No proofs yet</h3>
              <p style={{ color: "#7070a0", fontSize: "0.875rem", marginBottom: "24px" }}>Submit your first proof to start building your on-chain identity.</p>
              <Link href="/submit">
                <button className="btn-primary btn-sm">Submit Your First Proof</button>
              </Link>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {proofs.map((proof) => (
                <ProofCard key={proof.id} proof={proof} />
              ))}
            </div>
          )}
        </div>

        {/* Right Sidebar */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>

          {/* GitHub Panel */}
          <div className="glass-card" style={{ padding: "20px" }}>
            <h3 style={{ fontFamily: "Space Grotesk, sans-serif", fontWeight: 600, fontSize: "1rem", marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
              <Github size={18} style={{ color: "#7c3aed" }} /> GitHub
            </h3>

            {user?.githubUsername ? (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "16px" }}>
                  <div className="pulse-dot" />
                  <span style={{ fontSize: "0.85rem", color: "#7070a0" }}>Connected as <span style={{ color: "#a78bfa" }}>@{user.githubUsername}</span></span>
                </div>

                {github ? (
                  <div>
                    <div style={{ fontSize: "0.85rem", color: "#a0a0c0", marginBottom: "8px" }}>{github.totalPRs} merged PRs found</div>
                    {github.repos.slice(0, 3).map((r: any) => (
                      <div key={r.name} style={{ padding: "8px 0", borderBottom: "1px solid rgba(255,255,255,0.05)", fontSize: "0.8rem" }}>
                        <div style={{ color: "#c0c0e0", fontWeight: 500 }}>{r.name}</div>
                        <div style={{ color: "#606080" }}>⭐ {r.stars} · {r.language}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <button
                    className="btn-secondary btn-sm"
                    onClick={fetchGitHub}
                    disabled={githubLoading}
                    id="fetch-github-btn"
                    style={{ width: "100%", justifyContent: "center", display: "flex", gap: "6px" }}
                  >
                    {githubLoading ? "Loading..." : "Sync Contributions"}
                  </button>
                )}
              </>
            ) : (
              <div>
                <p style={{ fontSize: "0.82rem", color: "#7070a0", marginBottom: "12px" }}>Connect GitHub to start verifying contributions.</p>
                {user?.walletAddress ? (
                  <a href={`${process.env.NEXT_PUBLIC_API_URL}/api/auth/github?wallet=${user.walletAddress}`} id="connect-github-btn">
                    <button className="btn-primary btn-sm" style={{ display: "flex", alignItems: "center", gap: "6px", width: "100%", justifyContent: "center" }}>
                      <Github size={15} /> Connect GitHub
                    </button>
                  </a>
                ) : (
                  <button disabled className="btn-secondary btn-sm" style={{ opacity: 0.5, cursor: "not-allowed", width: "100%" }}>
                     <Github size={15} /> Loading...
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Quick Submit */}
          <div className="glass-card" style={{ padding: "20px" }}>
            <h3 style={{ fontFamily: "Space Grotesk, sans-serif", fontWeight: 600, fontSize: "1rem", marginBottom: "12px" }}>Quick Submit</h3>
            {[
              { label: "Merged PR", href: "/submit?type=GITHUB_PR", rep: "+50" },
              { label: "Completed Task", href: "/submit?type=TASK_COMPLETION", rep: "+40" },
              { label: "Bounty Won", href: "/submit?type=BOUNTY", rep: "+100" },
            ].map(({ label, href, rep }) => (
              <Link key={label} href={href} style={{ textDecoration: "none", display: "block", marginBottom: "8px" }}>
                <div style={{
                  display: "flex", justifyContent: "space-between", alignItems: "center",
                  padding: "10px 14px", borderRadius: "10px",
                  background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)",
                  cursor: "pointer", transition: "all 0.2s",
                }}>
                  <span style={{ fontSize: "0.85rem", color: "#c0c0e0" }}>{label}</span>
                  <span style={{ fontSize: "0.8rem", color: "#50d0a0", fontWeight: 600 }}>{rep} REP</span>
                </div>
              </Link>
            ))}
          </div>

          {/* Profile Link */}
          {user && (
            <Link href={`/profile/${user.walletAddress}`} style={{ textDecoration: "none" }}>
              <button className="btn-secondary" style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }} id="view-profile-btn">
                View Public Profile <ArrowRight size={15} />
              </button>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
