"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import { Search, Filter, Shield, TrendingUp, Star, ChevronDown, X, SlidersHorizontal } from "lucide-react";
import api from "@/lib/api";
import { getReputationLevel, truncateAddress } from "@proofos/shared";
import { useAuthStore } from "@/store/authStore";
import toast from "react-hot-toast";

const LEVEL_COLORS: Record<string, string> = {
  NEWCOMER: "#6b7280",
  CONTRIBUTOR: "#10b981",
  BUILDER: "#3b82f6",
  EXPERT: "#a855f7",
  LEGEND: "#f59e0b",
};

const PROOF_TYPE_OPTIONS = [
  { label: "All Types", value: "" },
  { label: "GitHub PR", value: "GITHUB_PR" },
  { label: "GitHub Repo", value: "GITHUB_REPO" },
  { label: "Task Completion", value: "TASK_COMPLETION" },
  { label: "Bounty", value: "BOUNTY" },
  { label: "Certification", value: "CERTIFICATION" },
];

const REPUTATION_RANGES = [
  { label: "Any", value: "" },
  { label: "100+ REP", value: "100" },
  { label: "500+ REP", value: "500" },
  { label: "1500+ REP", value: "1500" },
  { label: "5000+ REP", value: "5000" },
];

const POPULAR_SKILLS = ["React", "TypeScript", "Solidity", "Python", "Node.js", "Rust", "DeFi", "Smart Contracts", "Go", "AWS"];

export default function ExplorePage() {
  const { token } = useAuthStore();
  const [candidates, setCandidates] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [filters, setFilters] = useState({
    q: "",
    skills: [] as string[],
    proofType: "",
    minRep: "",
  });

  const search = useCallback(async (reset = false) => {
    setLoading(true);
    const currentPage = reset ? 1 : page;
    if (reset) setPage(1);

    try {
      const params = new URLSearchParams({
        page: String(currentPage),
        limit: "12",
        ...(filters.q && { q: filters.q }),
        ...(filters.skills.length && { skills: filters.skills.join(",") }),
        ...(filters.proofType && { proofType: filters.proofType }),
        ...(filters.minRep && { minRep: filters.minRep }),
      });

      const endpoint = token ? "/api/employer/search" : "/api/users";
      const res = await api.get(`${endpoint}?${params}`);
      const data = res.data.data;

      if (reset) {
        setCandidates(data.items);
      } else {
        setCandidates((prev) => [...prev, ...data.items]);
      }
      setTotal(data.total);
      setHasMore(data.hasMore);
    } catch {
      toast.error("Search failed");
    } finally {
      setLoading(false);
    }
  }, [filters, page, token]);

  useEffect(() => {
    search(true);
  }, [filters]);

  function toggleSkill(skill: string) {
    setFilters((prev) => ({
      ...prev,
      skills: prev.skills.includes(skill)
        ? prev.skills.filter((s) => s !== skill)
        : [...prev.skills, skill],
    }));
  }

  return (
    <div style={{ maxWidth: "1280px", margin: "0 auto", padding: "32px 24px" }}>

      {/* Header */}
      <div style={{ marginBottom: "32px" }}>
        <h1 style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: "1.8rem", fontWeight: 700, color: "#f0f0ff", marginBottom: "8px" }}>
          Explore Verified Builders
        </h1>
        <p style={{ color: "#7070a0" }}>Discover talent with cryptographically verifiable on-chain proof of work.</p>
      </div>

      {/* Search Bar */}
      <div style={{ display: "flex", gap: "12px", marginBottom: "20px", flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: "250px", position: "relative" }}>
          <Search size={17} style={{ position: "absolute", left: "14px", top: "50%", transform: "translateY(-50%)", color: "#7070a0" }} />
          <input
            className="input-field"
            style={{ paddingLeft: "42px" }}
            placeholder="Search by name or GitHub username..."
            value={filters.q}
            onChange={(e) => setFilters((p) => ({ ...p, q: e.target.value }))}
            id="explore-search-input"
          />
        </div>
        <button
          className="btn-secondary btn-sm"
          onClick={() => setFiltersOpen(!filtersOpen)}
          style={{ display: "flex", alignItems: "center", gap: "6px" }}
          id="toggle-filters-btn"
        >
          <SlidersHorizontal size={15} />
          Filters
          {(filters.skills.length || filters.proofType || filters.minRep) && (
            <span style={{ background: "#7c3aed", color: "white", borderRadius: "50%", width: 18, height: 18, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: "0.65rem", fontWeight: 700 }}>
              {filters.skills.length + (filters.proofType ? 1 : 0) + (filters.minRep ? 1 : 0)}
            </span>
          )}
        </button>
      </div>

      {/* Filters Panel */}
      {filtersOpen && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="glass-card"
          style={{ padding: "24px", marginBottom: "20px" }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "20px" }}>

            {/* Proof Type */}
            <div>
              <label style={{ fontSize: "0.8rem", fontWeight: 600, color: "#a0a0c0", display: "block", marginBottom: "8px", textTransform: "uppercase", letterSpacing: "0.05em" }}>Proof Type</label>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                {PROOF_TYPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    id={`filter-proof-type-${opt.value || "all"}`}
                    onClick={() => setFilters((p) => ({ ...p, proofType: opt.value }))}
                    style={{
                      padding: "8px 12px", borderRadius: "8px", textAlign: "left", fontSize: "0.85rem",
                      background: filters.proofType === opt.value ? "rgba(124,58,237,0.15)" : "transparent",
                      border: `1px solid ${filters.proofType === opt.value ? "rgba(124,58,237,0.4)" : "transparent"}`,
                      color: filters.proofType === opt.value ? "#a78bfa" : "#a0a0c0",
                      cursor: "pointer",
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Reputation */}
            <div>
              <label style={{ fontSize: "0.8rem", fontWeight: 600, color: "#a0a0c0", display: "block", marginBottom: "8px", textTransform: "uppercase", letterSpacing: "0.05em" }}>Min Reputation</label>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                {REPUTATION_RANGES.map((opt) => (
                  <button key={opt.value} type="button"
                    id={`filter-rep-${opt.value || "any"}`}
                    onClick={() => setFilters((p) => ({ ...p, minRep: opt.value }))}
                    style={{
                      padding: "8px 12px", borderRadius: "8px", textAlign: "left", fontSize: "0.85rem",
                      background: filters.minRep === opt.value ? "rgba(124,58,237,0.15)" : "transparent",
                      border: `1px solid ${filters.minRep === opt.value ? "rgba(124,58,237,0.4)" : "transparent"}`,
                      color: filters.minRep === opt.value ? "#a78bfa" : "#a0a0c0",
                      cursor: "pointer",
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Skills */}
            <div style={{ gridColumn: "span 1" }}>
              <label style={{ fontSize: "0.8rem", fontWeight: 600, color: "#a0a0c0", display: "block", marginBottom: "8px", textTransform: "uppercase", letterSpacing: "0.05em" }}>Skills</label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {POPULAR_SKILLS.map((skill) => (
                  <button
                    key={skill}
                    type="button"
                    id={`filter-skill-${skill.toLowerCase().replace(/ /g, "-")}`}
                    onClick={() => toggleSkill(skill)}
                    className={`badge ${filters.skills.includes(skill) ? "badge-purple" : ""}`}
                    style={{
                      cursor: "pointer",
                      background: filters.skills.includes(skill) ? "rgba(124,58,237,0.25)" : "rgba(255,255,255,0.04)",
                      border: `1px solid ${filters.skills.includes(skill) ? "rgba(124,58,237,0.4)" : "rgba(255,255,255,0.08)"}`,
                      color: filters.skills.includes(skill) ? "#a78bfa" : "#7070a0",
                      fontSize: "0.78rem",
                    }}
                  >
                    {skill}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setFilters({ q: "", skills: [], proofType: "", minRep: "" })}
            style={{ marginTop: "16px", fontSize: "0.8rem", color: "#7070a0", background: "transparent", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}
            id="clear-filters-btn"
          >
            <X size={13} /> Clear all filters
          </button>
        </motion.div>
      )}

      {/* Active skill tags filter chips */}
      {filters.skills.length > 0 && (
        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "16px" }}>
          {filters.skills.map((skill) => (
            <span key={skill} className="badge badge-purple" style={{ cursor: "pointer" }} onClick={() => toggleSkill(skill)}>
              {skill} <X size={10} />
            </span>
          ))}
        </div>
      )}

      {/* Results count */}
      <div style={{ fontSize: "0.85rem", color: "#7070a0", marginBottom: "20px" }}>
        {loading ? "Searching..." : `${total} builders found`}
      </div>

      {/* Results Grid */}
      {!loading && candidates.length === 0 ? (
        <div className="glass-card" style={{ padding: "64px", textAlign: "center", color: "#7070a0" }}>
          <Shield size={40} style={{ opacity: 0.3, marginBottom: "16px" }} />
          <p>No builders found matching your criteria.</p>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "16px" }}>
          {candidates.map((candidate, i) => {
            const level = getReputationLevel(candidate.reputationScore);
            const levelColor = LEVEL_COLORS[level];
            return (
              <motion.div
                key={candidate.id}
                className="glass-card-hover"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                style={{ padding: "20px" }}
              >
                <div style={{ display: "flex", gap: "14px", marginBottom: "16px" }}>
                  {candidate.avatarUrl ? (
                    <Image src={candidate.avatarUrl} alt="" width={48} height={48} style={{ borderRadius: "50%", border: `2px solid ${levelColor}44` }} />
                  ) : (
                    <div style={{ width: 48, height: 48, borderRadius: "50%", background: "linear-gradient(135deg, #7c3aed, #3b82f6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.2rem", flexShrink: 0 }}>
                      {(candidate.displayName || candidate.walletAddress || "?")[0].toUpperCase()}
                    </div>
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: "0.95rem", color: "#f0f0ff", marginBottom: "2px" }}>
                      {candidate.displayName || truncateAddress(candidate.walletAddress)}
                    </div>
                    {candidate.githubUsername && (
                      <div style={{ fontSize: "0.78rem", color: "#7070a0" }}>@{candidate.githubUsername}</div>
                    )}
                  </div>
                  <div>
                    <span style={{ fontSize: "0.7rem", padding: "2px 8px", borderRadius: 100, background: `${levelColor}22`, color: levelColor, border: `1px solid ${levelColor}44`, fontWeight: 700 }}>
                      {level}
                    </span>
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "12px" }}>
                  <div style={{ textAlign: "center" }}>
                    <div style={{ fontSize: "1.1rem", fontWeight: 700, fontFamily: "Space Grotesk, sans-serif", color: levelColor }}>{candidate.reputationScore}</div>
                    <div style={{ fontSize: "0.65rem", color: "#606080" }}>REP</div>
                  </div>
                  <div style={{ textAlign: "center" }}>
                    <div style={{ fontSize: "1.1rem", fontWeight: 700, fontFamily: "Space Grotesk, sans-serif", color: "#f0f0ff" }}>{candidate.proofCount}</div>
                    <div style={{ fontSize: "0.65rem", color: "#606080" }}>Proofs</div>
                  </div>
                  <div style={{ textAlign: "center" }}>
                    <div style={{ fontSize: "1.1rem", fontWeight: 700, fontFamily: "Space Grotesk, sans-serif", color: candidate.isVerified ? "#10b981" : "#7070a0" }}>
                      {candidate.isVerified ? "✓" : "🔒"}
                    </div>
                    <div style={{ fontSize: "0.65rem", color: "#606080" }}>{candidate.isVerified ? "Unlocked" : "Locked"}</div>
                  </div>
                </div>

                <div style={{ display: "flex", gap: "5px", flexWrap: "wrap", marginBottom: "16px" }}>
                  {(candidate.topSkills || []).slice(0, 4).map((skill: string) => (
                    <span key={skill} style={{ fontSize: "0.65rem", padding: "2px 7px", borderRadius: 100, background: "rgba(255,255,255,0.04)", color: "#7070a0", border: "1px solid rgba(255,255,255,0.07)" }}>
                      {skill}
                    </span>
                  ))}
                </div>

                <Link href={`/profile/${candidate.walletAddress}`} style={{ textDecoration: "none", display: "block" }}>
                  <button
                    className="btn-primary btn-sm"
                    style={{ width: "100%", justifyContent: "center", display: "flex" }}
                    id={`view-candidate-${candidate.id}`}
                  >
                    {candidate.isVerified ? "View Full Profile" : "View Profile"}
                  </button>
                </Link>
              </motion.div>
            );
          })}

          {loading && Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="glass-card" style={{ padding: "20px", height: "220px", animation: "pulse 2s ease-in-out infinite" }} />
          ))}
        </div>
      )}

      {hasMore && !loading && (
        <div style={{ textAlign: "center", marginTop: "32px" }}>
          <button
            className="btn-secondary"
            onClick={() => { setPage((p) => p + 1); search(); }}
            id="load-more-btn"
          >
            Load More
          </button>
        </div>
      )}
    </div>
  );
}
