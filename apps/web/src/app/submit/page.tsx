"use client";

import { useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Shield, Github, CheckCircle, AlertCircle, ArrowLeft, Zap, Link as LinkIcon, Tag, Brain, Sparkles, TrendingUp } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import api from "@/lib/api";
import toast from "react-hot-toast";
import Link from "next/link";

const proofTypes = [
  { value: "GITHUB_PR", label: "Merged GitHub PR", icon: "🔀", rep: 50, desc: "A merged pull request you authored" },
  { value: "GITHUB_COMMIT", label: "GitHub Commit", icon: "💾", rep: 10, desc: "A specific commit in any repo" },
  { value: "GITHUB_REPO", label: "GitHub Repository", icon: "📦", rep: 30, desc: "A repository you own and built" },
  { value: "TASK_COMPLETION", label: "Task Completed", icon: "✅", rep: 40, desc: "Completed a bounty or task" },
  { value: "BOUNTY", label: "Bounty Won", icon: "🏆", rep: 100, desc: "Won a hackathon or bounty" },
  { value: "CERTIFICATION", label: "Certification", icon: "🎓", rep: 80, desc: "Completed a course or certification" },
];

const schema = z.object({
  proofType: z.enum(["GITHUB_PR", "GITHUB_COMMIT", "GITHUB_REPO", "TASK_COMPLETION", "BOUNTY", "CERTIFICATION"]),
  title: z.string().min(5, "Min 5 characters").max(100, "Max 100 characters"),
  description: z.string().min(20, "Min 20 characters").max(1000, "Max 1000 characters"),
  evidenceUrl: z.string().url("Must be a valid URL"),
  skillTags: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

function SubmitContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { token, user } = useAuthStore();
  const defaultType = searchParams.get("type") as any || "GITHUB_PR";

  const [selectedType, setSelectedType] = useState(defaultType);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<any>(null);
  const [verifying, setVerifying] = useState(false);
  const [verificationResult, setVerificationResult] = useState<any>(null);
  const [aiAnalysis, setAiAnalysis] = useState<any>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { proofType: defaultType },
  });

  const evidenceUrl = watch("evidenceUrl");
  const selectedProofType = proofTypes.find((p) => p.value === selectedType);

  async function preVerify() {
    if (!evidenceUrl) return;
    setVerifying(true);
    try {
      const res = await api.post("/api/github/verify", { url: evidenceUrl });
      const { verified, type, details } = res.data.data;
      
      setVerificationResult({ verified, type, details });
      
      if (verified) {
        const friendlyType = type === "EXTERNAL_LINK" ? "Link" : type.replace("GITHUB_", "");
        toast.success(`Verification successful: ${friendlyType} detected`);
        
        // ONLY switch the selection if we detected a SPECIFIC GitHub type (PR, Repo, Commit)
        // and it differs from what the user currently has selected.
        // For generic EXTERNAL_LINK, we preserve the user's manual category choice (e.g. BOUNTY).
        if (type.startsWith("GITHUB_") && type !== selectedType) {
          toast(`Tip: This link is a ${type.replace("GITHUB_", "")}. We've updated the selection for you.`, { icon: "💡" });
          setSelectedType(type as any);
          setValue("proofType", type as any);
        }
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Could not verify GitHub link");
      setVerificationResult({ verified: false });
    } finally {
      setVerifying(false);
    }

    const isGithub = evidenceUrl.includes("github.com");
    if (isGithub && (evidenceUrl.includes("/pull/") || !evidenceUrl.includes("/commit/"))) {
      setAnalyzing(true);
      try {
        const aiRes = await api.post("/api/github/analyze-deep", { url: evidenceUrl });
        setAiAnalysis(aiRes.data.data);
        
        // Auto-fill tags if we got them from AI
        if (aiRes.data.data?.skills?.length > 0) {
          setValue("skillTags", aiRes.data.data.skills.join(", "));
        }
      } catch (err) {
        console.error("AI Analysis failed", err);
      } finally {
        setAnalyzing(false);
      }
    }
  }

  async function onSubmit(data: FormData) {
    if (!token) {
      toast.error("Please connect your wallet and sign in first");
      return;
    }
    setSubmitting(true);
    try {
      const skillTags = data.skillTags
        ? data.skillTags.split(",").map((t) => t.trim()).filter(Boolean)
        : [];

      const res = await api.post("/api/proofs/submit", {
        ...data,
        proofType: selectedType,
        skillTags,
      });

      setSubmitted(res.data.data);
      toast.success("Proof submitted! Verification starting...");
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Submission failed");
    } finally {
      setSubmitting(false);
    }
  }

  if (!token) {
    return (
      <div style={{ maxWidth: "600px", margin: "96px auto", textAlign: "center", padding: "24px" }}>
        <Shield size={48} style={{ color: "#7c3aed", marginBottom: "16px" }} />
        <h2 style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: "1.5rem", fontWeight: 700, marginBottom: "12px" }}>Sign In Required</h2>
        <p style={{ color: "#7070a0", marginBottom: "24px" }}>Connect your wallet and sign in to submit proofs.</p>
        <Link href="/"><button className="btn-primary">Back to Home</button></Link>
      </div>
    );
  }

  if (submitted) {
    return (
      <div style={{ maxWidth: "600px", margin: "96px auto", textAlign: "center", padding: "24px" }}>
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="glass-card"
          style={{ padding: "48px" }}
        >
          <div style={{ width: 72, height: 72, borderRadius: "50%", background: "rgba(16,185,129,0.15)", border: "2px solid rgba(16,185,129,0.3)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 24px" }}>
            <CheckCircle size={36} style={{ color: "#10b981" }} />
          </div>
          <h2 style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: "1.5rem", fontWeight: 700, marginBottom: "12px" }}>Proof Submitted!</h2>
          <p style={{ color: "#7070a0", marginBottom: "8px" }}>Your proof is being verified on-chain.</p>
          <p style={{ color: "#a0a0c0", fontSize: "0.875rem", marginBottom: "32px" }}>
            This usually takes 1–3 minutes. Check your dashboard for updates.
          </p>
          <div style={{ display: "flex", gap: "12px", justifyContent: "center" }}>
            <Link href="/dashboard"><button className="btn-primary">View Dashboard</button></Link>
            <button className="btn-secondary" onClick={() => { setSubmitted(null); setVerificationResult(null); }}>Submit Another</button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: "800px", margin: "0 auto", padding: "32px 24px" }}>

      <Link href="/dashboard" style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: "#7070a0", textDecoration: "none", fontSize: "0.875rem", marginBottom: "24px" }}>
        <ArrowLeft size={15} /> Back to Dashboard
      </Link>

      <h1 style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: "1.8rem", fontWeight: 700, marginBottom: "8px" }}>Submit Proof</h1>
      <p style={{ color: "#7070a0", marginBottom: "32px" }}>Submit verifiable evidence of your work to mint a Soulbound Token.</p>

      {!user?.githubUsername && (
        <div className="glass-card" style={{ padding: "20px", marginBottom: "32px", border: "1px solid rgba(124,58,237,0.3)", background: "rgba(124,58,237,0.05)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ padding: "10px", borderRadius: "10px", background: "rgba(124,58,237,0.15)" }}>
              <Github size={20} style={{ color: "#a78bfa" }} />
            </div>
            <div style={{ flex: 1 }}>
              <h4 style={{ fontWeight: 600, fontSize: "0.95rem", color: "#f0f0ff", marginBottom: "2px" }}>GitHub account not linked</h4>
              <p style={{ fontSize: "0.82rem", color: "#a0a0c0" }}>Link your account in <Link href="/settings" style={{ color: "#a78bfa", textDecoration: "underline" }}>Settings</Link> to enable automatic verification of PRs and repositories.</p>
            </div>
            {user?.walletAddress ? (
              <Link href={`${process.env.NEXT_PUBLIC_API_URL}/api/auth/github?wallet=${user.walletAddress}`} prefetch={false}>
                 <button type="button" className="btn-primary btn-sm">Connect Now</button>
              </Link>
            ) : (
              <button disabled className="btn-secondary btn-sm" style={{ opacity: 0.5, cursor: "not-allowed" }}>Loading...</button>
            )}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)}>

        {/* Step 1: Select Proof Type */}
        <div className="glass-card" style={{ padding: "24px", marginBottom: "20px" }}>
          <h3 style={{ fontFamily: "Space Grotesk, sans-serif", fontWeight: 600, fontSize: "1rem", marginBottom: "16px" }}>
            1. Select Proof Type
          </h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "10px" }}>
            {proofTypes.map((type) => (
              <button
                key={type.value}
                type="button"
                id={`proof-type-${type.value.toLowerCase()}`}
                onClick={() => { setSelectedType(type.value as any); setValue("proofType", type.value as any); }}
                style={{
                  padding: "14px 16px", borderRadius: "12px", textAlign: "left", cursor: "pointer",
                  border: `1px solid ${selectedType === type.value ? "rgba(124,58,237,0.4)" : "rgba(255,255,255,0.07)"}`,
                  background: selectedType === type.value ? "rgba(124,58,237,0.1)" : "rgba(255,255,255,0.02)",
                  transition: "all 0.2s",
                }}
              >
                <div style={{ fontSize: "1.4rem", marginBottom: "6px" }}>{type.icon}</div>
                <div style={{ fontWeight: 600, fontSize: "0.875rem", color: selectedType === type.value ? "#a78bfa" : "#c0c0e0" }}>{type.label}</div>
                <div style={{ fontSize: "0.75rem", color: "#606080", marginTop: "2px" }}>{type.desc}</div>
                <div style={{ fontSize: "0.8rem", color: "#50d0a0", fontWeight: 600, marginTop: "6px" }}>+{type.rep} REP</div>
              </button>
            ))}
          </div>
        </div>

        {/* Step 2: Details */}
        <div className="glass-card" style={{ padding: "24px", marginBottom: "20px" }}>
          <h3 style={{ fontFamily: "Space Grotesk, sans-serif", fontWeight: 600, fontSize: "1rem", marginBottom: "20px" }}>
            2. Proof Details
          </h3>

          <div style={{ marginBottom: "16px" }}>
            <label style={{ fontSize: "0.85rem", fontWeight: 500, color: "#a0a0c0", display: "block", marginBottom: "8px" }}>
              Title *
            </label>
            <input
              {...register("title")}
              className="input-field"
              placeholder={`e.g., Fixed memory leak in ${selectedType === "GITHUB_PR" ? "React rendering" : "authentication module"}`}
              id="proof-title-input"
            />
            {errors.title && <p style={{ color: "#ef4444", fontSize: "0.78rem", marginTop: "4px" }}>{errors.title.message}</p>}
          </div>

          <div style={{ marginBottom: "16px" }}>
            <label style={{ fontSize: "0.85rem", fontWeight: 500, color: "#a0a0c0", display: "block", marginBottom: "8px" }}>
              Description *
            </label>
            <textarea
              {...register("description")}
              className="input-field"
              rows={4}
              placeholder="Describe what you did, what technologies you used, and the impact of your work..."
              id="proof-description-input"
              style={{ resize: "vertical" }}
            />
            {errors.description && <p style={{ color: "#ef4444", fontSize: "0.78rem", marginTop: "4px" }}>{errors.description.message}</p>}
          </div>

          <div style={{ marginBottom: "16px" }}>
            <label style={{ fontSize: "0.85rem", fontWeight: 500, color: "#a0a0c0", display: "block", marginBottom: "8px" }}>
              <LinkIcon size={13} style={{ display: "inline", marginRight: "5px" }} />
              Evidence URL *
            </label>
            <div style={{ display: "flex", gap: "10px" }}>
              <input
                {...register("evidenceUrl")}
                className="input-field"
                placeholder={
                  selectedType === "GITHUB_PR" ? "https://github.com/owner/repo/pull/123" :
                  selectedType === "GITHUB_COMMIT" ? "https://github.com/owner/repo/commit/abc123" :
                  selectedType === "GITHUB_REPO" ? "https://github.com/username/repo" :
                  selectedType === "CERTIFICATION" ? "https://credly.com/badges/your-badge" :
                  selectedType === "BOUNTY" ? "https://hackerone.com/reports/123" :
                  "https://..."
                }
                id="proof-evidence-url-input"
              />
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={preVerify}
                disabled={verifying || !evidenceUrl}
                id="pre-verify-btn"
                style={{ whiteSpace: "nowrap" }}
              >
                {verifying ? "Checking..." : evidenceUrl?.includes("github.com") ? "Verify GitHub Link" : "Verify Link"}
              </button>
            </div>
            {errors.evidenceUrl && <p style={{ color: "#ef4444", fontSize: "0.78rem", marginTop: "4px" }}>{errors.evidenceUrl.message}</p>}

            {/* Verification result inline */}
            {verificationResult && (
              <div style={{
                marginTop: "10px", padding: "12px 14px", borderRadius: "10px",
                background: verificationResult.verified ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)",
                border: `1px solid ${verificationResult.verified ? "rgba(16,185,129,0.3)" : "rgba(239,68,68,0.3)"}`,
                display: "flex", alignItems: "center", gap: "8px",
              }}>
                {verificationResult.verified
                  ? <CheckCircle size={15} style={{ color: "#10b981" }} />
                  : <AlertCircle size={15} style={{ color: "#ef4444" }} />
                }
                <span style={{ fontSize: "0.82rem", color: verificationResult.verified ? "#6ee7b7" : "#fca5a5" }}>
                  {verificationResult.verified
                    ? `✓ ${verificationResult.type.replace("GITHUB_", "")} "${verificationResult.details?.title || verificationResult.details?.name || verificationResult.details?.sha?.slice(0, 7)}" verified!`
                    : "Verification failed. Check the URL and your GitHub connection."}
                </span>
              </div>
            )}

            {/* AI Analysis Preview */}
            {(analyzing || aiAnalysis) && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                style={{
                  marginTop: "16px", padding: "20px", borderRadius: "14px",
                  background: "linear-gradient(135deg, rgba(124,58,237,0.1), rgba(59,130,246,0.1))",
                  border: "1px solid rgba(124,58,237,0.2)", position: "relative", overflow: "hidden"
                }}
              >
                <div style={{ position: "absolute", top: -10, right: -10, opacity: 0.1 }}>
                  <Brain size={120} style={{ color: "#7c3aed" }} />
                </div>
                
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "16px" }}>
                  <Brain size={18} style={{ color: "#a78bfa" }} />
                  <span style={{ fontWeight: 700, fontSize: "0.9rem", color: "#f0f0ff", letterSpacing: "0.02em" }}>DEEP AI INSIGHTS</span>
                  {analyzing && <span className="pulse" style={{ fontSize: "0.7rem", color: "#a78bfa", marginLeft: "auto" }}>{evidenceUrl.includes("/pull/") ? "Analyzing PR..." : "Analyzing Repository..."}</span>}
                </div>

                {analyzing ? (
                   <div style={{ padding: "12px 0" }}>
                      <div style={{ height: 12, width: "60%", background: "rgba(255,255,255,0.05)", borderRadius: 10, marginBottom: 12 }} />
                      <div style={{ height: 12, width: "90%", background: "rgba(255,255,255,0.03)", borderRadius: 10 }} />
                   </div>
                ) : (
                  <div>
                    <div style={{ display: "flex", gap: "20px", marginBottom: "16px" }}>
                      <div>
                        <div style={{ fontSize: "0.65rem", color: "#7070a0", textTransform: "uppercase", marginBottom: "2px" }}>Complexity</div>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <Zap size={14} style={{ color: "#fbbf24" }} />
                          <span style={{ fontSize: "1.1rem", fontWeight: 700, color: "#f0f0ff" }}>{aiAnalysis.complexity}/10</span>
                        </div>
                      </div>
                      <div style={{ width: "1px", background: "rgba(255,255,255,0.1)" }} />
                      <div>
                        <div style={{ fontSize: "0.65rem", color: "#7070a0", textTransform: "uppercase", marginBottom: "2px" }}>Impact</div>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <TrendingUp size={14} style={{ color: "#10b981" }} />
                          <span style={{ fontSize: "1.1rem", fontWeight: 700, color: "#f0f0ff" }}>{aiAnalysis.impact}/10</span>
                        </div>
                      </div>
                    </div>

                    <div style={{ background: "rgba(0,0,0,0.2)", padding: "10px 12px", borderRadius: "8px", borderLeft: "3px solid #7c3aed", marginBottom: "16px" }}>
                       <p style={{ fontSize: "0.85rem", color: "#c0c0e0", lineHeight: 1.5, italic: "italic" }}>
                         "{aiAnalysis.summary}"
                       </p>
                    </div>

                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                      {aiAnalysis.skills.map((skill: string) => (
                        <span key={skill} style={{ fontSize: "0.7rem", background: "rgba(124,58,237,0.2)", color: "#a78bfa", padding: "3px 10px", borderRadius: "100px", border: "1px solid rgba(124,58,237,0.3)" }}>
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </div>

          <div>
            <label style={{ fontSize: "0.85rem", fontWeight: 500, color: "#a0a0c0", display: "block", marginBottom: "8px" }}>
              <Tag size={13} style={{ display: "inline", marginRight: "5px" }} />
              Skill Tags (comma separated)
            </label>
            <input
              {...register("skillTags")}
              className="input-field"
              placeholder="e.g., React, TypeScript, Solidity, DeFi"
              id="proof-tags-input"
            />
          </div>
        </div>

        {/* Reputation Preview */}
        <div className="glass-card" style={{ padding: "20px", marginBottom: "20px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <h4 style={{ fontWeight: 600, color: "#f0f0ff", marginBottom: "4px" }}>Reward Preview</h4>
              <p style={{ fontSize: "0.82rem", color: "#7070a0" }}>If verified, you'll earn:</p>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: "2rem", fontWeight: 800, fontFamily: "Space Grotesk, sans-serif", color: "#50d0a0" }}>
                +{selectedProofType?.rep} REP
              </div>
              <div style={{ fontSize: "0.75rem", color: "#7070a0" }}>+ 1 Soulbound Token</div>
            </div>
          </div>
        </div>

        <button
          type="submit"
          className="btn-primary"
          disabled={submitting}
          id="submit-proof-form-btn"
          style={{ width: "100%", fontSize: "1rem", padding: "14px", opacity: submitting ? 0.7 : 1 }}
        >
          {submitting ? "Submitting..." : (
            <>
              <Zap size={16} style={{ display: "inline", verticalAlign: "middle", marginRight: "8px" }} />
              Submit Proof & Start Verification
            </>
          )}
        </button>

        <p style={{ textAlign: "center", fontSize: "0.78rem", color: "#606080", marginTop: "12px" }}>
          Verification happens automatically. Minting takes ~1–3 minutes.
        </p>
      </form>
    </div>
  );
}

export default function SubmitPage() {
  return (
    <Suspense fallback={<div style={{ textAlign: "center", padding: "64px", color: "#7070a0" }}>Loading...</div>}>
      <SubmitContent />
    </Suspense>
  );
}
