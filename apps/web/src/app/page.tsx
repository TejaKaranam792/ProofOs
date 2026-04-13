"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import {
  Shield, Github, Star, ArrowRight, CheckCircle, Zap,
  Lock, Globe, Users, TrendingUp, Award, Code
} from "lucide-react";

const stats = [
  { label: "Proofs Minted", value: "12,847", icon: Shield },
  { label: "Verified Builders", value: "3,291", icon: Users },
  { label: "Employers", value: "450+", icon: Globe },
  { label: "Avg. Reputation", value: "740", icon: TrendingUp },
];

const features = [
  {
    icon: Github,
    title: "GitHub Verification",
    description: "Prove your open-source contributions with cryptographically verified PRs, commits, and repositories.",
    badge: "Live",
    color: "#7c3aed",
  },
  {
    icon: Shield,
    title: "Soulbound Tokens",
    description: "Each verified skill becomes a non-transferable SBT (ERC-5114) bound permanently to your wallet.",
    badge: "On-Chain",
    color: "#3b82f6",
  },
  {
    icon: Lock,
    title: "Zero-Trust Hiring",
    description: "Employers pay to unlock candidate profiles verified by blockchain — no fake resumes, ever.",
    badge: "Trustless",
    color: "#06b6d4",
  },
  {
    icon: Award,
    title: "Reputation System",
    description: "On-chain reputation scoring across GitHub, tasks, bounties, and certifications builds your credibility.",
    badge: "Progressive",
    color: "#10b981",
  },
  {
    icon: Zap,
    title: "Instant Minting",
    description: "Submit proof → Auto-verify → Auto-mint. The whole pipeline runs in minutes, not days.",
    badge: "Fast",
    color: "#f59e0b",
  },
  {
    icon: Globe,
    title: "Cross-Platform",
    description: "Import from GitHub, Gitcoin, ETHGlobal, and more. Your entire work history in one place.",
    badge: "Coming Soon",
    color: "#ec4899",
  },
];

const proofTypes = [
  { type: "GitHub PR", icon: "🔀", rep: "+50 REP", color: "badge-purple" },
  { type: "GitHub Repo", icon: "📦", rep: "+30 REP", color: "badge-blue" },
  { type: "Task Completed", icon: "✅", rep: "+40 REP", color: "badge-green" },
  { type: "Bounty Won", icon: "🏆", rep: "+100 REP", color: "badge-yellow" },
  { type: "Certification", icon: "🎓", rep: "+80 REP", color: "badge-cyan" },
];

const userJourney = [
  { step: "01", title: "Connect Wallet", desc: "Sign in with MetaMask or any Web3 wallet via SIWE." },
  { step: "02", title: "Link GitHub", desc: "Connect your GitHub to sync merged PRs and contributions." },
  { step: "03", title: "Submit Proof", desc: "Submit a PR URL, task evidence, or certificate link." },
  { step: "04", title: "Auto-Verify", desc: "Our pipeline verifies the proof authentically on-chain." },
  { step: "05", title: "SBT Minted", desc: "Your Soulbound Token is minted forever to your wallet." },
  { step: "06", title: "Get Hired", desc: "Employers discover and verify your real on-chain profile." },
];

export default function HomePage() {
  return (
    <div style={{ minHeight: "100vh" }}>

      {/* ─── Hero ─────────────────────────────────────────────── */}
      <section style={{ textAlign: "center", padding: "100px 24px 80px", position: "relative", overflow: "hidden" }}>
        {/* Background orbs */}
        <div style={{
          position: "absolute", top: "-200px", left: "50%", transform: "translateX(-50%)",
          width: "800px", height: "800px", borderRadius: "50%",
          background: "radial-gradient(circle, rgba(124,58,237,0.12) 0%, transparent 70%)",
          pointerEvents: "none",
        }} />
        <div style={{
          position: "absolute", top: "100px", left: "10%",
          width: "300px", height: "300px", borderRadius: "50%",
          background: "radial-gradient(circle, rgba(59,130,246,0.08) 0%, transparent 70%)",
          pointerEvents: "none",
        }} />

        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", marginBottom: "24px" }}>
            <span className="badge badge-purple" style={{ fontSize: "0.8rem" }}>
              <Zap size={12} /> Now on Sepolia Testnet
            </span>
          </div>

          <h1 style={{
            fontFamily: "Space Grotesk, sans-serif",
            fontSize: "clamp(2.5rem, 6vw, 4.5rem)",
            fontWeight: 800, lineHeight: 1.1,
            maxWidth: "900px", margin: "0 auto 24px",
            color: "#f0f0ff",
          }}>
            Your Skills Deserve{" "}
            <span className="gradient-text">On-Chain Proof</span>
          </h1>

          <p style={{
            fontSize: "clamp(1rem, 2.5vw, 1.25rem)",
            color: "#a0a0c0",
            maxWidth: "640px",
            margin: "0 auto 40px",
            lineHeight: 1.7,
          }}>
            Replace resumes with cryptographically verifiable Soulbound Tokens.
            Every GitHub contribution, task, and bounty becomes an immutable proof
            of your real work — trustlessly.
          </p>

          <div style={{ display: "flex", gap: "16px", justifyContent: "center", flexWrap: "wrap" }}>
            <Link href="/dashboard" id="hero-cta-primary">
              <button className="btn-primary" style={{ fontSize: "1rem", padding: "14px 32px" }}>
                Build Your Profile <ArrowRight size={18} style={{ display: "inline", verticalAlign: "middle", marginLeft: "8px" }} />
              </button>
            </Link>
            <Link href="/explore" id="hero-cta-secondary">
              <button className="btn-secondary" style={{ fontSize: "1rem", padding: "14px 32px" }}>
                <Users size={18} style={{ display: "inline", verticalAlign: "middle", marginRight: "8px" }} />
                Hire Builders
              </button>
            </Link>
          </div>
        </motion.div>

        {/* Floating proof cards */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.8 }}
          style={{ marginTop: "64px", display: "flex", justifyContent: "center", gap: "12px", flexWrap: "wrap" }}
        >
          {proofTypes.map(({ type, icon, rep, color }) => (
            <div key={type} className="glass-card" style={{
              padding: "14px 20px",
              display: "flex", alignItems: "center", gap: "10px",
              minWidth: "160px",
            }}>
              <span style={{ fontSize: "1.2rem" }}>{icon}</span>
              <div style={{ textAlign: "left" }}>
                <div style={{ fontSize: "0.8rem", color: "#a0a0c0", fontWeight: 500 }}>{type}</div>
                <div className={`badge ${color}`} style={{ marginTop: "2px" }}>{rep}</div>
              </div>
            </div>
          ))}
        </motion.div>
      </section>

      {/* ─── Stats ────────────────────────────────────────────── */}
      <section style={{ padding: "48px 24px", borderTop: "1px solid rgba(255,255,255,0.05)", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
        <div style={{ maxWidth: "1200px", margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "32px" }}>
          {stats.map(({ label, value, icon: Icon }) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              style={{ textAlign: "center" }}
            >
              <Icon size={24} style={{ color: "#7c3aed", marginBottom: "8px" }} />
              <div style={{ fontSize: "2rem", fontWeight: 800, fontFamily: "Space Grotesk, sans-serif", color: "#f0f0ff" }}>{value}</div>
              <div style={{ fontSize: "0.85rem", color: "#606080", marginTop: "4px" }}>{label}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ─── Features ─────────────────────────────────────────── */}
      <section style={{ padding: "96px 24px" }}>
        <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: "64px" }}>
            <h2 style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: "clamp(1.8rem, 4vw, 2.8rem)", fontWeight: 700, marginBottom: "16px" }}>
              Everything you need to <span className="gradient-text">prove your work</span>
            </h2>
            <p style={{ color: "#a0a0c0", fontSize: "1rem", maxWidth: "500px", margin: "0 auto" }}>
              A complete end-to-end verification platform from contribution to on-chain credential.
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "20px" }}>
            {features.map((feature, i) => {
              const Icon = feature.icon;
              return (
                <motion.div
                  key={feature.title}
                  className="glass-card-hover"
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  style={{ padding: "28px" }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px" }}>
                    <div style={{
                      width: 48, height: 48, borderRadius: 12,
                      background: `${feature.color}22`,
                      border: `1px solid ${feature.color}44`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}>
                      <Icon size={22} style={{ color: feature.color }} />
                    </div>
                    <span className="badge badge-purple" style={{ fontSize: "0.7rem" }}>{feature.badge}</span>
                  </div>
                  <h3 style={{ fontFamily: "Space Grotesk, sans-serif", fontWeight: 600, fontSize: "1.05rem", marginBottom: "10px", color: "#f0f0ff" }}>
                    {feature.title}
                  </h3>
                  <p style={{ color: "#7070a0", fontSize: "0.875rem", lineHeight: 1.6 }}>{feature.description}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── How It Works ─────────────────────────────────────── */}
      <section style={{ padding: "96px 24px", background: "rgba(15,15,26,0.6)" }}>
        <div style={{ maxWidth: "1000px", margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: "64px" }}>
            <h2 style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: "clamp(1.8rem, 4vw, 2.8rem)", fontWeight: 700 }}>
              From work to <span className="gradient-text">wallet</span> in 6 steps
            </h2>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "24px" }}>
            {userJourney.map((step, i) => (
              <motion.div
                key={step.step}
                className="glass-card"
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                style={{ padding: "24px", display: "flex", gap: "16px" }}
              >
                <div style={{
                  minWidth: 40, height: 40, borderRadius: "10px",
                  background: "linear-gradient(135deg, #7c3aed, #3b82f6)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "0.75rem", fontWeight: 800, color: "white",
                }}>
                  {step.step}
                </div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: "0.95rem", color: "#f0f0ff", marginBottom: "6px" }}>{step.title}</div>
                  <div style={{ fontSize: "0.82rem", color: "#7070a0", lineHeight: 1.5 }}>{step.desc}</div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── CTA ──────────────────────────────────────────────── */}
      <section style={{ padding: "96px 24px", textAlign: "center" }}>
        <div style={{ maxWidth: "700px", margin: "0 auto" }}>
          <div className="animated-border" style={{ padding: "64px 48px" }}>
            <div style={{ background: "rgba(10,10,15,0.95)", borderRadius: "14px", padding: "64px 48px" }}>
              <Shield size={48} style={{ color: "#7c3aed", marginBottom: "24px" }} />
              <h2 style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: "2rem", fontWeight: 700, marginBottom: "16px" }}>
                Ready to prove your work?
              </h2>
              <p style={{ color: "#a0a0c0", marginBottom: "32px", lineHeight: 1.6 }}>
                Connect your wallet, link GitHub, and start building your on-chain proof identity today.
                Free to start. Proof for life.
              </p>
              <Link href="/dashboard" id="bottom-cta-btn">
                <button className="btn-primary" style={{ fontSize: "1rem", padding: "14px 36px" }}>
                  Get Started — It's Free <ArrowRight size={16} style={{ display: "inline", verticalAlign: "middle", marginLeft: "6px" }} />
                </button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer style={{ padding: "32px 24px", borderTop: "1px solid rgba(255,255,255,0.05)", textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
          <Shield size={16} style={{ color: "#7c3aed" }} />
          <span style={{ fontFamily: "Space Grotesk, sans-serif", fontWeight: 700, color: "#f0f0ff" }}>ProofOS</span>
        </div>
        <p style={{ color: "#404060", fontSize: "0.8rem" }}>
          © 2024 ProofOS. Decentralized. Trustless. Real.
        </p>
      </footer>
    </div>
  );
}
