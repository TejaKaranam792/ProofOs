import { ethers } from "ethers";
import ProofSBTABI from "../abis/ProofSBT.json";
import ReputationRegistryABI from "../abis/ReputationRegistry.json";

const PROOF_TYPE_MAP: Record<string, number> = {
  GITHUB_PR: 0,
  GITHUB_COMMIT: 1,
  GITHUB_REPO: 2,
  TASK_COMPLETION: 3,
  BOUNTY: 4,
  CERTIFICATION: 5,
};

const REPUTATION_CATEGORY_MAP: Record<string, number> = {
  GITHUB_PR: 0,
  GITHUB_COMMIT: 0,
  GITHUB_REPO: 0,
  TASK_COMPLETION: 1,
  BOUNTY: 2,
  CERTIFICATION: 3,
};

function getProvider() {
  return new ethers.JsonRpcProvider(process.env.SEPOLIA_RPC_URL);
}

function getSigner() {
  const provider = getProvider();
  return new ethers.Wallet(process.env.PRIVATE_KEY!, provider);
}

function getProofSBTContract() {
  return new ethers.Contract(
    process.env.NEXT_PUBLIC_PROOF_SBT_ADDRESS!,
    ProofSBTABI,
    getSigner()
  );
}

function getReputationContract() {
  return new ethers.Contract(
    process.env.NEXT_PUBLIC_REPUTATION_REGISTRY_ADDRESS!,
    ReputationRegistryABI,
    getSigner()
  );
}

export async function mintProofOnChain(params: {
  to: string;
  metadataURI: string;
  proofType: string;
  title: string;
  evidenceUrl: string;
  reputationDelta: number;
}): Promise<{ tokenId: string; txHash: string }> {
  const contract = getProofSBTContract();

  const tx = await contract.mint(
    params.to,
    params.metadataURI,
    PROOF_TYPE_MAP[params.proofType] ?? 0,
    params.title,
    params.evidenceUrl,
    BigInt(params.reputationDelta)
  );

  const receipt = await tx.wait();
  const txHash = receipt.hash;

  // Parse ProofMinted event to get tokenId
  const event = receipt.logs
    .map((log: any) => {
      try {
        return contract.interface.parseLog(log);
      } catch {
        return null;
      }
    })
    .find((e: any) => e?.name === "ProofMinted");

  const tokenId = event?.args?.tokenId?.toString() || "0";

  return { tokenId, txHash };
}

export async function updateReputationOnChain(
  userAddress: string,
  delta: number,
  proofType: string
): Promise<void> {
  try {
    const contract = getReputationContract();
    const category = REPUTATION_CATEGORY_MAP[proofType] ?? 0;

    const tx = await contract.updateScore(
      userAddress,
      BigInt(delta),
      true,
      category,
      `Proof verified: ${proofType}`
    );
    await tx.wait();
  } catch (err) {
    console.error("Failed to update on-chain reputation:", err);
    // Non-critical: don't throw, DB score already updated
  }
}
