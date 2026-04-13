import { ProofType } from "@proofos/db";

export interface RepResult {
  delta: number;
  trustIncrement: number;
}

/**
 * Calculates the reputation delta and trust increment for a verified proof.
 * Uses a weighted formula based on proof type, complexity, and impact.
 */
export function calculateWeightedReputation(params: {
  proofType: ProofType;
  complexityScore?: number | null;
  impactScore?: number | null;
}): RepResult {
  const baseWeights: Record<ProofType, number> = {
    GITHUB_PR: 20,
    GITHUB_COMMIT: 5,
    GITHUB_REPO: 50,
    TASK_COMPLETION: 15,
    BOUNTY: 100,
    CERTIFICATION: 30,
  };

  const base = baseWeights[params.proofType] || 10;
  
  // Quality Multiplier: (complexity + impact) / 10 -> ranges from 0.2 to 2.0
  // If scores aren't provided (e.g. non-AI verified), default to 1.0 (medium quality)
  let qualityMult = 1.0;
  
  if (params.complexityScore !== undefined && params.complexityScore !== null &&
      params.impactScore !== undefined && params.impactScore !== null) {
    qualityMult = (params.complexityScore + params.impactScore) / 10;
  }

  const delta = Math.round(base * qualityMult);
  
  // Trust increment: Based on the difficulty of gaming the proof.
  // Large codebases and merged PRs give more trust.
  const trustWeights: Record<ProofType, number> = {
    GITHUB_PR: 5,
    GITHUB_COMMIT: 1,
    GITHUB_REPO: 10,
    TASK_COMPLETION: 2,
    BOUNTY: 15,
    CERTIFICATION: 3,
  };

  const trustIncrement = trustWeights[params.proofType] || 1;

  return { delta, trustIncrement };
}

/**
 * Calculates the aggregate Hire-Ready score for a user.
 * Combines reputation (skill depth) and trust score (veracity).
 */
export function calculateHireReadyScore(reputation: number, trust: number): number {
  // Normalize rep: 1000 rep points = 50% of the score (simplified)
  const repComponent = Math.min(50, (reputation / 1000) * 50);
  
  // Normalize trust: 100 trust points = 100% (but capped at 50% for the total HireReady math)
  const trustComponent = Math.min(50, (Math.min(100, trust) / 100) * 50);

  return Math.round(repComponent + trustComponent);
}

/**
 * Updates the skill graph (expertist heatmap) based on new verified skills.
 */
export function updateSkillGraph(currentGraph: any, newSkills: string[], weight: number): any {
  const graph = currentGraph && typeof currentGraph === 'object' ? { ...currentGraph } : {};

  newSkills.forEach(skill => {
    const normalizedSkill = skill.toLowerCase().trim();
    if (graph[normalizedSkill]) {
      graph[normalizedSkill] += weight;
    } else {
      graph[normalizedSkill] = weight;
    }
  });

  return graph;
}
