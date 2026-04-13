"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import {
  Shield, Github, ExternalLink, Award, TrendingUp,
  Copy, CheckCircle, Star, Mail
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import api from "@/lib/api";
import { getReputationLevel, truncateAddress } from "@proofos/shared";
import toast from "react-hot-toast";

const LEVEL_COLORS: Record<string, string> = {
  NEWCOMER: "#6b7280",
  CONTRIBUTOR: "#10b981",
  BUILDER: "#3b82f6",
  EXPERT: "#a855f7",
  LEGEND: "#f59e0b",
};

const LEVEL_ICONS: Record<string, string> = {
  NEWCOMER: "🌱",
  CONTRIBUTOR: "⚡",
  BUILDER: "🔨",
  EXPERT: "💎",
  LEGEND: "🏆",
};

const PROOF_TYPE_ICONS: Record<string, string> = {
  GITHUB_PR: "🔀",
  GITHUB_COMMIT: "💾",
  GITHUB_REPO: "📦",
  TASK_COMPLETION: "✅",
  BOUNTY: "🏆",
  CERTIFICATION: "🎓",
};

export default function ProfilePage() {
  const { user } = useAuthStore();
  const { address } = useParams<{ address: string }>();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!address) return;
    api.get(`/api/users/${address}`)
      .then((res) => setProfile(res.data.data))
      .catch(() => toast.error("Profile not found"))
      .finally(() => setLoading(false));
  }, [address]);

  function copyAddress() {
    navigator.clipboard.writeText(address as string);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "60vh" }}>
        <div style={{ textAlign: "center", color: "#7070a0" }}>
          <Shield size={32} style={{ marginBottom: "12px", opacity: 0.5 }} />
          <p>Loading profile...</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div style={{ textAlign: "center", padding: "96px 24px", color: "#7070a0" }}>
        <Shield size={48} style={{ marginBottom: "16px", opacity: 0.3 }} />
        <h2 style={{ fontWeight: 600, color: "#f0f0ff", marginBottom: "8px" }}>Profile not found</h2>
        <p>This wallet hasn't joined ProofOS yet.</p>
      </div>
    );
  }

  const level = getReputationLevel(profile.reputationScore);
  const levelColor = LEVEL_COLORS[level];
  const levelIcon = LEVEL_ICONS[level];

  return (
    <div style={{ maxWidth: "1000px", margin: "0 auto", padding: "32px 24px" }}>

      {/* Profile Header */}
      <motion.div
        className="glass-card"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        style={{ padding: "32px", marginBottom: "24px" }}
      >
        <div style={{ display: "flex", gap: "24px", alignItems: "flex-start", flexWrap: "wrap" }}>
          {/* Avatar */}
          <div style={{ position: "relative" }}>
            {profile.avatarUrl ? (
              <Image
                src={profile.avatarUrl}
                alt={profile.displayName || "avatar"}
                width={96}
                height={96}
                style={{ borderRadius: "50%", border: `3px solid ${levelColor}55` }}
              />
            ) : (
              <div style={{
                width: 96, height: 96, borderRadius: "50%",
                background: "linear-gradient(135deg, #7c3aed, #3b82f6)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: "2rem",
              }}>
                {(profile.displayName || "?")[0].toUpperCase()}
              </div>
            )}
            <div style={{
              position: "absolute", bottom: 0, right: 0,
              width: 24, height: 24, borderRadius: "50%",
              background: levelColor, border: "2px solid #0a0a0f",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "0.7rem",
            }}>
              {levelIcon}
            </div>
          </div>

          {/* Info */}
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "6px" }}>
              <h1 style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: "1.8rem", fontWeight: 700, color: "#f0f0ff" }}>
                {profile.displayName || truncateAddress(profile.walletAddress)}
              </h1>
              <span style={{
                padding: "3px 10px", borderRadius: 100, fontSize: "0.75rem", fontWeight: 700,
                background: `${levelColor}22`, color: levelColor, border: `1px solid ${levelColor}44`,
              }}>
                {levelIcon} {level}
              </span>
            </div>

            {profile.githubUsername && (
              <a
                href={`https://github.com/${profile.githubUsername}`}
                target="_blank" rel="noopener noreferrer"
                style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: "#7070a0", textDecoration: "none", fontSize: "0.875rem", marginBottom: "8px" }}
              >
                <Github size={15} /> @{profile.githubUsername} <ExternalLink size={12} />
              </a>
            )}

            {profile.email && (
              <a
                href={`mailto:${profile.email}`}
                style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: "#7070a0", textDecoration: "none", fontSize: "0.875rem", marginBottom: "8px" }}
              >
                <Mail size={15} /> {profile.email}
              </a>
            )}

            {profile.bio && (
              <p style={{ color: "#a0a0c0", fontSize: "0.9rem", lineHeight: 1.6, maxWidth: "500px", marginBottom: "12px" }}>
                {profile.bio}
              </p>
            )}

            <div style={{ display: "flex", gap: "10px", marginTop: "16px" }}>
              <button
                onClick={copyAddress}
                style={{
                  display: "inline-flex", alignItems: "center", gap: "6px",
                  padding: "6px 12px", borderRadius: "8px", fontSize: "0.78rem",
                  background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)",
                  color: "#7070a0", cursor: "pointer",
                }}
                id="copy-address-btn"
              >
                {copied ? <CheckCircle size={13} style={{ color: "#10b981" }} /> : <Copy size={13} />}
                {truncateAddress(profile.walletAddress)}
              </button>
              {profile.id === user?.id && (
                <Link href="/settings">
                  <button
                    className="btn-secondary btn-sm"
                    style={{ padding: "6px 12px", fontSize: "0.78rem", display: "flex", alignItems: "center", gap: "6px" }}
                    id="edit-profile-btn"
                  >
                    Edit Profile
                  </button>
                </Link>
              )}
            </div>
          </div>

          {/* Reputation Score */}
          <div style={{ textAlign: "center" }}>
            <div style={{
              width: 90, height: 90, borderRadius: "50%",
              background: `conic-gradient(${levelColor} 0%, rgba(255,255,255,0.05) 0%)`,
              display: "flex", alignItems: "center", justifyContent: "center",
              border: `2px solid ${levelColor}44`,
            }}>
              <div>
                <div style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: "1.4rem", fontWeight: 800, color: levelColor }}>
                  {profile.reputationScore}
                </div>
                <div style={{ fontSize: "0.6rem", color: "#7070a0", textTransform: "uppercase", letterSpacing: "0.05em" }}>REP</div>
              </div>
            </div>
          </div>
        </div>

        {/* Top Skills */}
        {profile.topSkills?.length > 0 && (
          <div style={{ marginTop: "20px", paddingTop: "20px", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
            <p style={{ fontSize: "0.8rem", color: "#7070a0", marginBottom: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>Top Skills</p>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {profile.topSkills.map(({ skill, count }: any) => (
                <span key={skill} className="badge badge-purple" style={{ fontSize: "0.75rem" }}>
                  {skill} <span style={{ opacity: 0.6 }}>×{count}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </motion.div>

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px", marginBottom: "24px" }}>
        {[
          { label: "Proofs Minted", value: profile.proofCount, icon: Shield, color: "#7c3aed" },
          { label: "Reputation", value: `${profile.reputationScore} REP`, icon: TrendingUp, color: "#10b981" },
          { label: "Member Since", value: new Date(profile.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" }), icon: Award, color: "#3b82f6" },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="glass-card" style={{ padding: "16px", textAlign: "center" }}>
            <Icon size={20} style={{ color, marginBottom: "8px" }} />
            <div style={{ fontSize: "1.2rem", fontWeight: 700, fontFamily: "Space Grotesk, sans-serif", color }}>{value}</div>
            <div style={{ fontSize: "0.75rem", color: "#606080", marginTop: "2px" }}>{label}</div>
          </div>
        ))}
      </div>

      {/* Proofs Grid */}
      <h2 style={{ fontFamily: "Space Grotesk, sans-serif", fontWeight: 600, fontSize: "1.2rem", marginBottom: "16px" }}>
        On-Chain Proofs <span style={{ color: "#7070a0", fontSize: "0.9rem" }}>({profile.proofCount})</span>
      </h2>

      {profile.proofs?.length === 0 ? (
        <div className="glass-card" style={{ padding: "48px", textAlign: "center", color: "#7070a0" }}>
          <Shield size={32} style={{ opacity: 0.3, marginBottom: "12px" }} />
          <p>No proofs minted yet</p>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "16px" }}>
          {profile.proofs.map((proof: any, i: number) => (
            <motion.div
              key={proof.id}
              className="glass-card-hover"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              style={{ padding: "20px" }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px" }}>
                <span style={{ fontSize: "1.8rem" }}>{PROOF_TYPE_ICONS[proof.proofType] || "🔒"}</span>
                {proof.tokenId && (
                  <span className="badge badge-green" style={{ fontSize: "0.7rem" }}>
                    SBT #{proof.tokenId}
                  </span>
                )}
              </div>

              <h4 style={{ fontWeight: 600, fontSize: "0.95rem", color: "#f0f0ff", marginBottom: "6px" }}>{proof.title}</h4>
              <p style={{ fontSize: "0.78rem", color: "#7070a0", marginBottom: "12px" }}>
                {proof.proofType.replace(/_/g, " ")}
              </p>

              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "12px" }}>
                {proof.skillTags.slice(0, 3).map((tag: string) => (
                  <span key={tag} style={{
                    fontSize: "0.65rem", padding: "2px 7px", borderRadius: 100,
                    background: "rgba(255,255,255,0.04)", color: "#7070a0",
                    border: "1px solid rgba(255,255,255,0.07)",
                  }}>
                    {tag}
                  </span>
                ))}
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "0.8rem", color: "#50d0a0", fontWeight: 600 }}>+{proof.reputationDelta} REP</span>
                <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                  {proof.evidenceUrl && (
                    <a
                      href={proof.evidenceUrl}
                      target="_blank" rel="noopener noreferrer"
                      style={{ fontSize: "0.72rem", color: "#a78bfa", textDecoration: "none", display: "flex", alignItems: "center", gap: "3px" }}
                    >
                      <Github size={12} /> Source
                    </a>
                  )}
                  {proof.txHash && (
                    <a
                      href={`https://sepolia.etherscan.io/tx/${proof.txHash}`}
                      target="_blank" rel="noopener noreferrer"
                      style={{ fontSize: "0.72rem", color: "#7070a0", textDecoration: "none", display: "flex", alignItems: "center", gap: "3px" }}
                    >
                      On-Chain <ExternalLink size={10} />
                    </a>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
