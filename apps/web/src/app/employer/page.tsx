"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import {
  Briefcase, Search, Users, CheckCircle, Shield,
  TrendingUp, DollarSign, Star, ArrowRight, ExternalLink,
  Brain, Zap, Bookmark, Sparkles, Filter, ChevronRight
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import api from "@/lib/api";
import { ethers } from "ethers";
import { useAccount, useWalletClient, usePublicClient } from "wagmi";
import { getReputationLevel, truncateAddress, VERIFICATION_FEE_ETH } from "@proofos/shared";
import toast from "react-hot-toast";
import PaymentGatewayABI from "@/lib/abis/PaymentGateway.json";

export default function EmployerPage() {
  const { user, token } = useAuthStore();
  const { address } = useAccount();
  const { data: walletClient } = useWalletClient();
  const publicClient = usePublicClient();
  const [verifiedCandidates, setVerifiedCandidates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState<string | null>(null);
  const [aiQuery, setAiQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [shortlists, setShortlists] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<"search" | "pipeline" | "shortlists">("pipeline");
  const [viewingShortlist, setViewingShortlist] = useState<any | null>(null);
  const [shortlistDetails, setShortlistDetails] = useState<any | null>(null);
  const [loadingShortlist, setLoadingShortlist] = useState(false);

  useEffect(() => {
    if (token) loadInitialData();
  }, [token]);

  async function loadInitialData() {
    setLoading(true);
    try {
      const [candidatesRes, shortlistsRes] = await Promise.all([
        api.get("/api/employer/my-candidates"),
        api.get("/api/shortlists"),
      ]);
      setVerifiedCandidates(candidatesRes.data.data);
      setShortlists(shortlistsRes.data.data);
    } catch {
      console.error("Failed to load initial data");
    } finally {
      setLoading(false);
    }
  }

  async function openShortlist(shortlist: any) {
    setViewingShortlist(shortlist);
    setLoadingShortlist(true);
    try {
      const res = await api.get(`/api/shortlists/${shortlist.id}`);
      setShortlistDetails(res.data.data);
    } catch {
      toast.error("Failed to load shortlist details");
    } finally {
      setLoadingShortlist(false);
    }
  }

  async function shortlistCandidate(candidateId: string, matchScore?: number) {
    if (!token) {
      toast.error("Sign in to save candidates");
      return;
    }
    
    try {
      let shortlistId = shortlists[0]?.id;
      
      // Create a default shortlist if none exists
      if (!shortlistId) {
        const createRes = await api.post("/api/shortlists", { 
          name: "My Pipeline", 
          description: "Default shortlist for interesting candidates" 
        });
        shortlistId = createRes.data.data.id;
        setShortlists([createRes.data.data]);
      }

      await api.post(`/api/shortlists/${shortlistId}/candidates`, {
        candidateId,
        matchScore: matchScore || 0,
        notes: "Saved from AI Search"
      });
      
      toast.success("Candidate saved to your pipeline!");
      loadInitialData(); // Refresh counts
    } catch (err) {
      toast.error("Failed to save candidate");
    }
  }

  async function handleAiSearch() {
    if (!aiQuery.trim()) return;
    setSearching(true);
    setActiveTab("search");
    try {
      const res = await api.get(`/api/employer/ai-search?q=${encodeURIComponent(aiQuery)}`);
      setSearchResults(res.data.data);
    } catch {
      toast.error("AI search failed. Please try again.");
    } finally {
      setSearching(false);
    }
  }

  async function verifyCandidateOnChain(candidateId: string, candidateWallet: string) {
    if (!walletClient || !address) {
      toast.error("Connect your wallet first");
      return;
    }
    setVerifying(candidateId);
    try {
      const gatewayAddress = process.env.NEXT_PUBLIC_PAYMENT_GATEWAY_ADDRESS as `0x${string}`;
      const fee = ethers.parseEther(VERIFICATION_FEE_ETH);

      // Send tx via wagmi walletClient
      const txHash = await (walletClient as any).writeContract({
        address: gatewayAddress,
        abi: PaymentGatewayABI,
        functionName: "payForVerification",
        args: [candidateWallet as `0x${string}`],
        value: fee,
        chain: publicClient.chain,
        account: address as `0x${string}`,
      });

      toast.loading("Transaction sent, waiting for confirmation...");

      // Wait for receipt
      const receipt = await publicClient!.waitForTransactionReceipt({ hash: txHash });

      if (receipt.status === "success") {
        // Record in backend
        await api.post("/api/employer/verify-candidate", { candidateId, txHash });
        toast.success("Candidate verified! Full profile unlocked.");
        await loadInitialData();
      } else {
        toast.error("Transaction failed");
      }
    } catch (err: any) {
      toast.error(err?.message || "Verification failed");
    } finally {
      setVerifying(null);
    }
  }

  const plans = [
    {
      name: "Starter",
      price: "$49/mo",
      description: "Perfect for small teams",
      features: ["10 candidate verifications/month", "Basic search filters", "Profile exports", "Email support"],
      color: "#3b82f6",
      ctaId: "plan-starter",
    },
    {
      name: "Professional",
      price: "$149/mo",
      description: "For growing companies",
      features: ["50 candidate verifications/month", "Advanced skill filters", "API access", "Reputation analytics", "Priority support"],
      color: "#7c3aed",
      popular: true,
      ctaId: "plan-professional",
    },
    {
      name: "Enterprise",
      price: "Custom",
      description: "For large organizations",
      features: ["Unlimited verifications", "Custom integrations", "Dedicated account manager", "SLA guarantee", "On-chain audit trail"],
      color: "#f59e0b",
      ctaId: "plan-enterprise",
    },
  ];

  if (!token) {
    return (
      <div style={{ maxWidth: "900px", margin: "0 auto", padding: "48px 24px" }}>
        <div style={{ textAlign: "center", marginBottom: "64px" }}>
          <Briefcase size={48} style={{ color: "#7c3aed", marginBottom: "16px" }} />
          <h1 style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: "2.2rem", fontWeight: 700, marginBottom: "16px" }}>
            Hire with <span className="gradient-text">Proof</span>, Not Promise
          </h1>
          <p style={{ color: "#a0a0c0", fontSize: "1rem", maxWidth: "520px", margin: "0 auto 32px", lineHeight: 1.7 }}>
            Access a curated pool of developers with cryptographically verified on-chain proof of real work.
            No fake resumes. No unverified claims.
          </p>
          <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
            <Link href="/explore" id="employer-browse-btn">
              <button className="btn-primary">Browse Candidates</button>
            </Link>
          </div>
        </div>

        {/* Stats */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "16px", marginBottom: "64px" }}>
          {[
            { label: "Verified Builders", value: "3,291", icon: Users, color: "#7c3aed" },
            { label: "Avg. Reputation", value: "740 REP", icon: TrendingUp, color: "#10b981" },
            { label: "Employers", value: "450+", icon: Briefcase, color: "#3b82f6" },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="glass-card" style={{ padding: "20px", textAlign: "center" }}>
              <Icon size={24} style={{ color, marginBottom: "8px" }} />
              <div style={{ fontSize: "1.6rem", fontWeight: 800, fontFamily: "Space Grotesk, sans-serif", color }}>{value}</div>
              <div style={{ fontSize: "0.78rem", color: "#7070a0", marginTop: "4px" }}>{label}</div>
            </div>
          ))}
        </div>

        {/* Pricing */}
        <h2 style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: "1.8rem", fontWeight: 700, textAlign: "center", marginBottom: "32px" }}>
          Simple, Transparent Pricing
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "16px" }}>
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={plan.popular ? "animated-border" : "glass-card"}
              style={{ position: "relative" }}
            >
              <div style={{ background: plan.popular ? "#0a0a0f" : "transparent", borderRadius: "14px", padding: "28px" }}>
                {plan.popular && (
                  <div style={{ position: "absolute", top: -12, left: "50%", transform: "translateX(-50%)", background: "linear-gradient(135deg, #7c3aed, #3b82f6)", padding: "3px 14px", borderRadius: 100, fontSize: "0.72rem", fontWeight: 700, color: "white", whiteSpace: "nowrap" }}>
                    Most Popular
                  </div>
                )}
                <h3 style={{ fontFamily: "Space Grotesk, sans-serif", fontWeight: 700, fontSize: "1.2rem", color: plan.color, marginBottom: "4px" }}>{plan.name}</h3>
                <div style={{ fontSize: "2rem", fontWeight: 800, color: "#f0f0ff", marginBottom: "4px" }}>{plan.price}</div>
                <p style={{ fontSize: "0.82rem", color: "#7070a0", marginBottom: "20px" }}>{plan.description}</p>
                <ul style={{ listStyle: "none", marginBottom: "24px" }}>
                  {plan.features.map((f) => (
                    <li key={f} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.85rem", color: "#c0c0e0", marginBottom: "8px" }}>
                      <CheckCircle size={14} style={{ color: plan.color, flexShrink: 0 }} />
                      {f}
                    </li>
                  ))}
                </ul>
                <button
                  className={plan.popular ? "btn-primary" : "btn-secondary"}
                  style={{ width: "100%" }}
                  id={plan.ctaId}
                  onClick={() => toast.success("Connect wallet to subscribe!")}
                >
                  Get Started
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Per verification */}
        <div className="glass-card" style={{ padding: "20px", marginTop: "20px", textAlign: "center" }}>
          <Shield size={20} style={{ color: "#10b981", marginBottom: "8px" }} />
          <p style={{ fontSize: "0.9rem", color: "#f0f0ff", fontWeight: 600, marginBottom: "4px" }}>Pay-Per-Verification</p>
          <p style={{ fontSize: "0.82rem", color: "#7070a0" }}>
            No subscription needed. Pay {VERIFICATION_FEE_ETH} ETH per candidate verification on-chain.
          </p>
        </div>
      </div>
    );
  }

  // Logged in employer view
  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "32px 24px" }}>
      {/* Header & AI Search */}
      <div style={{ marginBottom: "48px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "24px" }}>
          <div>
            <h1 style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: "2.2rem", fontWeight: 700 }}>
              Talent <span className="gradient-text">Assistance</span>
            </h1>
            <p style={{ color: "#a0a0c0", marginTop: "4px" }}>AI-powered developer sourcing and verification</p>
          </div>
          <div style={{ display: "flex", gap: "12px" }}>
            <div className="glass-card" style={{ padding: "8px 16px", display: "flex", alignItems: "center", gap: "8px" }}>
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#10b981" }} />
              <span style={{ fontSize: "0.85rem", fontWeight: 600 }}>Active Search</span>
            </div>
          </div>
        </div>

        <div style={{ position: "relative", maxWidth: "800px" }}>
          <div className="glass-card" style={{ padding: "6px", display: "flex", gap: "8px", borderRadius: "16px", border: "1px solid rgba(124, 58, 237, 0.3)" }}>
            <div style={{ padding: "0 12px", display: "flex", alignItems: "center" }}>
              <Sparkles size={20} style={{ color: "#7c3aed" }} />
            </div>
            <input 
              type="text" 
              placeholder="E.g., Find React dev with high-performance caching experience..."
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAiSearch()}
              style={{ flex: 1, background: "transparent", border: "none", color: "white", outline: "none", fontSize: "1rem" }}
            />
            <button 
              className="btn-primary" 
              onClick={handleAiSearch}
              disabled={searching}
              style={{ borderRadius: "10px", padding: "10px 20px" }}
            >
              {searching ? "Analyzing..." : "AI Search"}
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: "24px", marginBottom: "32px", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
        {[
          { id: "pipeline", label: "My Pipeline", icon: Users },
          { id: "shortlists", label: "Shortlists", icon: Bookmark },
          { id: "search", label: "AI Results", icon: Brain, hidden: searchResults.length === 0 && !searching },
        ].map(tab => !tab.hidden && (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            style={{ 
              background: "none", border: "none", color: activeTab === tab.id ? "#f0f0ff" : "#7070a0",
              padding: "12px 4px", fontSize: "1rem", fontWeight: 600, cursor: "pointer",
              borderBottom: activeTab === tab.id ? "2px solid #7c3aed" : "2px solid transparent",
              display: "flex", alignItems: "center", gap: "8px", transition: "all 0.2s"
            }}
          >
            <tab.icon size={18} />
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ textAlign: "center", padding: "64px", color: "#7070a0" }}>Loading dashboard...</div>
      ) : (
        <>
          {/* AI Search Results */}
          {activeTab === "search" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ display: "grid", gap: "16px" }}>
              {searching ? (
                <div style={{ textAlign: "center", padding: "48px" }}>
                  <div className="spinner" style={{ margin: "0 auto 16px" }} />
                  <p style={{ color: "#7070a0" }}>AI is analyzing 3,200+ verified builders...</p>
                </div>
              ) : searchResults.length === 0 ? (
                <div style={{ textAlign: "center", padding: "48px" }}>No strong matches found. Try a different query.</div>
              ) : (
                searchResults.map((c, i) => (
                  <CandidateItem 
                    key={c.id} 
                    candidate={c} 
                    index={i} 
                    type="search" 
                    onShortlist={() => shortlistCandidate(c.id, c.matchScore)}
                  />
                ))
              )}
            </motion.div>
          )}

          {/* Pipeline */}
          {activeTab === "pipeline" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              {verifiedCandidates.length === 0 ? (
                <div className="glass-card" style={{ padding: "64px", textAlign: "center" }}>
                  <Users size={40} style={{ color: "#7070a0", marginBottom: "16px" }} />
                  <h3>Your pipeline is empty</h3>
                  <p style={{ color: "#7070a0", marginBottom: "24px" }}>Start by searching for candidates using AI.</p>
                </div>
              ) : (
                verifiedCandidates.map((c, i) => (
                  <CandidateItem 
                    key={c.id} 
                    candidate={c} 
                    index={i} 
                    type="pipeline" 
                    onShortlist={() => shortlistCandidate(c.id)}
                  />
                ))
              )}
            </div>
          )}

          {/* Shortlists */}
          {activeTab === "shortlists" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "20px" }}>
              {shortlists.length === 0 ? (
                <p style={{ color: "#7070a0" }}>No shortlists created yet.</p>
              ) : (
                shortlists.map(s => (
                  <div key={s.id} className="glass-card-hover" style={{ padding: "24px" }}>
                    <h3 style={{ fontWeight: 700, marginBottom: "8px" }}>{s.name}</h3>
                    <p style={{ fontSize: "0.85rem", color: "#7070a0", marginBottom: "16px" }}>{s.description || "No description"}</p>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: "0.8rem", color: "#f0f0ff", fontWeight: 600 }}>{s._count?.candidates || 0} Candidates</span>
                      <button 
                        className="btn-secondary btn-sm"
                        onClick={() => openShortlist(s)}
                      >
                        View <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}

      {/* Shortlist Detail Modal/Overlay */}
      {viewingShortlist && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          style={{
            position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
            background: "rgba(5, 5, 8, 0.9)", backdropFilter: "blur(12px)",
            zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center",
            padding: "24px"
          }}
          onClick={() => setViewingShortlist(null)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            style={{
              width: "100%", maxWidth: "800px", maxHeight: "85vh",
              background: "#10101a", borderRadius: "24px", border: "1px solid rgba(255,255,255,0.1)",
              display: "flex", flexDirection: "column", overflow: "hidden"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: "32px", borderBottom: "1px solid rgba(255,255,255,0.05)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <h2 style={{ fontSize: "1.8rem", fontWeight: 700, marginBottom: "8px" }}>{viewingShortlist.name}</h2>
                <p style={{ color: "#7070a0" }}>{viewingShortlist.description}</p>
              </div>
              <button 
                onClick={() => setViewingShortlist(null)}
                style={{ background: "rgba(255,255,255,0.05)", border: "none", color: "white", padding: "8px", borderRadius: "12px", cursor: "pointer" }}
              >
                Close
              </button>
            </div>

            <div style={{ flex: 1, overflowY: "auto", padding: "32px" }}>
              {loadingShortlist ? (
                <div style={{ textAlign: "center", padding: "48px" }}>
                  <div className="spinner" style={{ margin: "0 auto 16px" }} />
                  <p style={{ color: "#7070a0" }}>Loading candidates...</p>
                </div>
              ) : shortlistDetails?.candidates?.length === 0 ? (
                <div style={{ textAlign: "center", padding: "48px", color: "#7070a0" }}>
                  No candidates in this shortlist yet.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  {shortlistDetails?.candidates?.map((item: any, i: number) => (
                    <CandidateItem 
                      key={item.candidateId} 
                      candidate={item.candidate} 
                      index={i} 
                      type="shortlist" 
                    />
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}

function CandidateItem({ candidate: c, index, type, onShortlist }: { candidate: any, index: number, type: string, onShortlist?: () => void }) {
  const level = getReputationLevel(c.reputationScore);
  return (
    <motion.div
      key={c.id}
      className="glass-card-hover"
      initial={{ opacity: 0, x: -15 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05 }}
      style={{ padding: "24px", display: "flex", gap: "24px", alignItems: "center" }}
    >
      <div style={{ position: "relative" }}>
        {c.avatarUrl ? (
          <Image src={c.avatarUrl} alt="" width={64} height={64} style={{ borderRadius: "16px" }} />
        ) : (
          <div style={{ width: 64, height: 64, borderRadius: "16px", background: "linear-gradient(135deg,#7c3aed,#3b82f6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.6rem" }}>
            {(c.displayName || "?")[0].toUpperCase()}
          </div>
        )}
        {type === "search" && (
          <div style={{ position: "absolute", bottom: -8, right: -8, background: "#7c3aed", color: "white", padding: "2px 8px", borderRadius: "100px", fontSize: "0.7rem", fontWeight: 700, border: "2px solid #050508" }}>
            {c.matchScore}% Match
          </div>
        )}
      </div>

      <div style={{ flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
          <span style={{ fontWeight: 700, fontSize: "1.1rem", color: "#f0f0ff" }}>{c.displayName || truncateAddress(c.walletAddress)}</span>
          {c.hireReadyScore >= 80 && (
            <span style={{ background: "rgba(16, 185, 129, 0.1)", color: "#10b981", padding: "2px 8px", borderRadius: "100px", fontSize: "0.65rem", fontWeight: 700, border: "1px solid rgba(16, 185, 129, 0.2)" }}>
              HIRE READY
            </span>
          )}
        </div>
        
        <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "0.65rem", color: "#7070a0", textTransform: "uppercase", letterSpacing: "0.05em" }}>Hire Score</span>
            <span style={{ fontSize: "1rem", fontWeight: 700, color: "#f0f0ff" }}>{c.hireReadyScore || 0}</span>
          </div>
          <div style={{ width: "1px", height: "24px", background: "rgba(255,255,255,0.1)" }} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "0.65rem", color: "#7070a0", textTransform: "uppercase", letterSpacing: "0.05em" }}>Trust Score</span>
            <span style={{ fontSize: "1rem", fontWeight: 700, color: "#3b82f6" }}>{c.trustScore || 0}%</span>
          </div>
          <div style={{ width: "1px", height: "24px", background: "rgba(255,255,255,0.1)" }} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "0.65rem", color: "#7070a0", textTransform: "uppercase", letterSpacing: "0.05em" }}>Reputation</span>
            <span style={{ fontSize: "1rem", fontWeight: 700, color: "#7c3aed" }}>{c.reputationScore}</span>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", gap: "12px" }}>
        <Link href={`/profile/${c.walletAddress}`}>
          <button className="btn-secondary">View Profile</button>
        </Link>
        <button 
          className="btn-primary" 
          style={{ padding: "10px 14px" }}
          onClick={() => onShortlist?.()}
        >
          <Bookmark size={18} />
        </button>
      </div>
    </motion.div>
  );
}

