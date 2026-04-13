// ─── User Types ────────────────────────────────────────────────────────────────

export type UserRole = "USER" | "EMPLOYER" | "ADMIN";

export interface User {
  id: string;
  walletAddress: string;
  githubId?: string;
  githubUsername?: string;
  email?: string;
  displayName?: string;
  avatarUrl?: string;
  bio?: string;
  role: UserRole;
  reputationScore: number;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Proof Types ───────────────────────────────────────────────────────────────

export type ProofType =
  | "GITHUB_PR"
  | "GITHUB_COMMIT"
  | "GITHUB_REPO"
  | "TASK_COMPLETION"
  | "BOUNTY"
  | "CERTIFICATION";

export type ProofStatus =
  | "PENDING"
  | "VERIFYING"
  | "VERIFIED"
  | "MINTING"
  | "MINTED"
  | "REJECTED";

export interface Proof {
  id: string;
  userId: string;
  tokenId?: string;
  contractAddress?: string;
  metadataURI?: string;
  proofType: ProofType;
  title: string;
  description: string;
  evidenceUrl: string;
  status: ProofStatus;
  txHash?: string;
  reputationDelta: number;
  skillTags: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ProofMetadata {
  name: string;
  description: string;
  image: string;
  external_url: string;
  attributes: MetadataAttribute[];
  proof: {
    type: ProofType;
    evidenceUrl: string;
    verifiedAt: string;
    verifierAddress: string;
    githubUsername?: string;
    repoUrl?: string;
    prUrl?: string;
    commitCount?: number;
  };
}

export interface MetadataAttribute {
  trait_type: string;
  value: string | number;
}

// ─── Reputation Types ──────────────────────────────────────────────────────────

export interface ReputationEvent {
  id: string;
  userId: string;
  delta: number;
  reason: string;
  proofId?: string;
  createdAt: Date;
}

export interface ReputationScore {
  address: string;
  totalScore: number;
  level: ReputationLevel;
  breakdown: {
    githubContributions: number;
    taskCompletions: number;
    bounties: number;
    certifications: number;
  };
}

export type ReputationLevel =
  | "NEWCOMER"
  | "CONTRIBUTOR"
  | "BUILDER"
  | "EXPERT"
  | "LEGEND";

// ─── GitHub Types ──────────────────────────────────────────────────────────────

export interface GithubContribution {
  id: string;
  userId: string;
  repoUrl: string;
  repoName: string;
  prUrl?: string;
  prTitle?: string;
  commitCount: number;
  mergedAt?: Date;
  languages: string[];
  verified: boolean;
}

// ─── Employer Types ────────────────────────────────────────────────────────────

export interface EmployerSearch {
  id: string;
  employerId: string;
  candidateId: string;
  paid: boolean;
  txHash?: string;
  createdAt: Date;
}

// ─── API Response Types ────────────────────────────────────────────────────────

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

// ─── Search Types ──────────────────────────────────────────────────────────────

export interface CandidateSearchFilters {
  skills?: string[];
  proofType?: ProofType;
  minReputation?: number;
  githubUsername?: string;
  page?: number;
  limit?: number;
}

export interface CandidateSearchResult {
  user: User;
  proofs: Proof[];
  reputationScore: number;
  topSkills: string[];
}

// ─── Constants ─────────────────────────────────────────────────────────────────

export const REPUTATION_THRESHOLDS: Record<ReputationLevel, number> = {
  NEWCOMER: 0,
  CONTRIBUTOR: 100,
  BUILDER: 500,
  EXPERT: 1500,
  LEGEND: 5000,
};

export const PROOF_REPUTATION_WEIGHTS: Record<ProofType, number> = {
  GITHUB_PR: 50,
  GITHUB_COMMIT: 10,
  GITHUB_REPO: 30,
  TASK_COMPLETION: 40,
  BOUNTY: 100,
  CERTIFICATION: 80,
};

export const VERIFICATION_FEE_ETH = "0.001"; // 0.001 ETH per employer verification

export function getReputationLevel(score: number): ReputationLevel {
  if (score >= REPUTATION_THRESHOLDS.LEGEND) return "LEGEND";
  if (score >= REPUTATION_THRESHOLDS.EXPERT) return "EXPERT";
  if (score >= REPUTATION_THRESHOLDS.BUILDER) return "BUILDER";
  if (score >= REPUTATION_THRESHOLDS.CONTRIBUTOR) return "CONTRIBUTOR";
  return "NEWCOMER";
}

export function truncateAddress(address: string, chars = 4): string {
  return `${address.slice(0, chars + 2)}...${address.slice(-chars)}`;
}
