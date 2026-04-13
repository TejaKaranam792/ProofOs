"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { Github, Shield, Bell, Key, User, CheckCircle, AlertCircle, Trash2 } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import api from "@/lib/api";
import toast from "react-hot-toast";

function SettingsContent() {
  const { user, token, refreshUser } = useAuthStore();
  const searchParams = useSearchParams();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ displayName: "", bio: "", email: "" });

  useEffect(() => {
    if (user) {
      setForm({
        displayName: user.displayName || "",
        bio: user.bio || "",
        email: user.email || "",
      });
    }
    // ...

    // Handle GitHub OAuth callback
    const githubStatus = searchParams.get("github");
    const error = searchParams.get("error");
    if (githubStatus === "connected") {
      toast.success("GitHub connected successfully!");
      refreshUser();
    }
    if (error === "github_failed") toast.error("GitHub connection failed. Try again.");
    if (error === "github_already_linked") toast.error("This GitHub account is already linked to another wallet.");
  }, [user, searchParams, refreshUser]);

  async function saveProfile() {
    if (!token) return;
    setSaving(true);
    try {
      await api.patch("/api/users/profile", form);
      await refreshUser();
      toast.success("Profile updated!");
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  if (!token) {
    return (
      <div style={{ maxWidth: "600px", margin: "96px auto", textAlign: "center", padding: "24px" }}>
        <Shield size={48} style={{ color: "#7c3aed", marginBottom: "16px" }} />
        <h2 style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: "1.5rem", fontWeight: 700 }}>Sign in to access settings</h2>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: "700px", margin: "0 auto", padding: "32px 24px" }}>
      <h1 style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: "1.8rem", fontWeight: 700, marginBottom: "8px" }}>Settings</h1>
      <p style={{ color: "#7070a0", marginBottom: "32px" }}>Manage your profile and connections.</p>

      {/* Profile */}
      <div className="glass-card" style={{ padding: "28px", marginBottom: "20px" }}>
        <h2 style={{ fontFamily: "Space Grotesk, sans-serif", fontWeight: 600, fontSize: "1.1rem", marginBottom: "20px", display: "flex", alignItems: "center", gap: "8px" }}>
          <User size={18} style={{ color: "#7c3aed" }} /> Profile
        </h2>

        <div style={{ marginBottom: "16px" }}>
          <label style={{ fontSize: "0.85rem", fontWeight: 500, color: "#a0a0c0", display: "block", marginBottom: "8px" }}>Display Name</label>
          <input
            className="input-field"
            value={form.displayName}
            onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))}
            placeholder="Your name"
            id="settings-display-name"
          />
        </div>

        <div style={{ marginBottom: "16px" }}>
          <label style={{ fontSize: "0.85rem", fontWeight: 500, color: "#a0a0c0", display: "block", marginBottom: "8px" }}>Bio</label>
          <textarea
            className="input-field"
            value={form.bio}
            onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
            placeholder="Tell employers about yourself..."
            rows={3}
            id="settings-bio"
            style={{ resize: "vertical" }}
          />
        </div>

        <div style={{ marginBottom: "20px" }}>
          <label style={{ fontSize: "0.85rem", fontWeight: 500, color: "#a0a0c0", display: "block", marginBottom: "8px" }}>Email <span style={{ color: "#606080", fontWeight: 400 }}>(for employer contact)</span></label>
          <input
            className="input-field"
            type="email"
            value={form.email}
            onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            placeholder="you@example.com"
            id="settings-email"
          />
        </div>

        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
          <button
            className="btn-primary btn-sm"
            onClick={saveProfile}
            disabled={saving}
            id="save-profile-btn"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
          {user && (
            <Link href={`/profile/${user.walletAddress}`}>
              <button className="btn-secondary btn-sm" id="view-profile-from-settings-btn">
                View Public Profile
              </button>
            </Link>
          )}
        </div>
      </div>

      {/* GitHub */}
      <div className="glass-card" style={{ padding: "28px", marginBottom: "20px" }}>
        <h2 style={{ fontFamily: "Space Grotesk, sans-serif", fontWeight: 600, fontSize: "1.1rem", marginBottom: "20px", display: "flex", alignItems: "center", gap: "8px" }}>
          <Github size={18} style={{ color: "#7c3aed" }} /> GitHub Connection
        </h2>

        {user?.githubUsername ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div className="pulse-dot" />
              <div>
                <div style={{ fontWeight: 600, color: "#f0f0ff" }}>@{user.githubUsername}</div>
                <div style={{ fontSize: "0.78rem", color: "#7070a0" }}>Connected and verified</div>
              </div>
            </div>
            <a
              href={`https://github.com/${user.githubUsername}`}
              target="_blank" rel="noopener noreferrer"
            >
              <button className="btn-secondary btn-sm" id="view-github-btn">View on GitHub ↗</button>
            </a>
          </div>
        ) : (
          <div>
            <p style={{ color: "#7070a0", fontSize: "0.875rem", marginBottom: "16px" }}>
              Connect your GitHub account to start verifying merged PRs, commits, and repositories.
            </p>
            {user?.walletAddress ? (
              <a href={`${process.env.NEXT_PUBLIC_API_URL}/api/auth/github?wallet=${user.walletAddress}`} id="connect-github-settings-btn">
                <button className="btn-primary btn-sm" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <Github size={15} /> Connect GitHub
                </button>
              </a>
            ) : (
              <button disabled className="btn-secondary btn-sm" style={{ opacity: 0.5, cursor: "not-allowed" }}>
                 <Github size={15} /> Loading Wallet...
              </button>
            )}
          </div>
        )}
      </div>

      {/* Wallet Info */}
      <div className="glass-card" style={{ padding: "28px", marginBottom: "20px" }}>
        <h2 style={{ fontFamily: "Space Grotesk, sans-serif", fontWeight: 600, fontSize: "1.1rem", marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
          <Shield size={18} style={{ color: "#7c3aed" }} /> Wallet
        </h2>
        <div style={{
          padding: "12px 16px", borderRadius: "10px",
          background: "rgba(124,58,237,0.08)", border: "1px solid rgba(124,58,237,0.2)",
          fontFamily: "monospace", fontSize: "0.85rem", color: "#a78bfa",
          wordBreak: "break-all",
        }}>
          {user?.walletAddress}
        </div>
        <p style={{ fontSize: "0.78rem", color: "#606080", marginTop: "8px" }}>
          This is your identity on ProofOS. All SBTs are minted to this address.
        </p>
      </div>

      {/* Danger Zone */}
      <div className="glass-card" style={{ padding: "28px", border: "1px solid rgba(239,68,68,0.2)" }}>
        <h2 style={{ fontFamily: "Space Grotesk, sans-serif", fontWeight: 600, fontSize: "1.1rem", marginBottom: "8px", color: "#fca5a5" }}>Danger Zone</h2>
        <p style={{ fontSize: "0.82rem", color: "#7070a0", marginBottom: "16px" }}>
          Disconnecting GitHub will prevent new contribution verifications. Your existing SBTs remain on-chain permanently.
        </p>
        <button
          className="btn-sm"
          style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", color: "#fca5a5", borderRadius: "8px", padding: "8px 16px", cursor: "pointer", fontSize: "0.85rem", display: "flex", alignItems: "center", gap: "6px" }}
          id="disconnect-github-btn"
          onClick={() => toast.error("Disconnect feature coming soon")}
        >
          <Trash2 size={14} /> Disconnect GitHub
        </button>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div style={{ textAlign: "center", padding: "64px", color: "#7070a0" }}>Loading...</div>}>
      <SettingsContent />
    </Suspense>
  );
}
