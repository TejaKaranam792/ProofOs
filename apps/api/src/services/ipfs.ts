import axios from "axios";

// Supports Pinata (PINATA_JWT) and NFT.Storage REST API (NFT_STORAGE_API_KEY)
// Pinata is recommended — no broken npm deps, just REST calls.

export interface ProofMetadataInput {
  name: string;
  description: string;
  proofType: string;
  evidenceUrl: string;
  walletAddress: string;
  githubUsername?: string;
  skillTags: string[];
  verifiedAt: string;
}

function buildNftJson(metadata: ProofMetadataInput): object {
  const attributes = [
    { trait_type: "Proof Type", value: metadata.proofType.replace(/_/g, " ") },
    { trait_type: "Skill Tags", value: metadata.skillTags.join(", ") || "General" },
    { trait_type: "Verified At", value: metadata.verifiedAt },
    { trait_type: "Platform", value: "ProofOS" },
    { trait_type: "Version", value: "1.0" },
  ];
  if (metadata.githubUsername) {
    attributes.push({ trait_type: "GitHub", value: metadata.githubUsername });
  }

  return {
    name: metadata.name,
    description: metadata.description,
    image: "ipfs://bafybeibozpulxtpv5nhfa2ue3dcjx23ndh3bwfd3msbm7ahezphv4kd6a4",
    external_url: `https://proofos.xyz/profile/${metadata.walletAddress}`,
    attributes,
    proof: {
      type: metadata.proofType,
      evidenceUrl: metadata.evidenceUrl,
      verifiedAt: metadata.verifiedAt,
      platform: "ProofOS",
      walletAddress: metadata.walletAddress,
      githubUsername: metadata.githubUsername,
      skillTags: metadata.skillTags,
    },
  };
}

/** Upload JSON metadata to Pinata and return ipfs:// CID URI */
async function uploadToPinata(json: object): Promise<string> {
  const jwt = process.env.PINATA_JWT;
  if (!jwt) throw new Error("PINATA_JWT not set");

  const response = await axios.post(
    "https://api.pinata.cloud/pinning/pinJSONToIPFS",
    {
      pinataContent: json,
      pinataMetadata: { name: "proofos-metadata.json" },
      pinataOptions: { cidVersion: 1 },
    },
    {
      headers: {
        Authorization: `Bearer ${jwt}`,
        "Content-Type": "application/json",
      },
    }
  );

  const cid = response.data.IpfsHash;
  return `ipfs://${cid}`;
}

/** Fallback: NFT.Storage REST API (no npm package) */
async function uploadToNFTStorage(json: object): Promise<string> {
  const apiKey = process.env.NFT_STORAGE_API_KEY;
  if (!apiKey) throw new Error("NFT_STORAGE_API_KEY not set");

  const response = await axios.post(
    "https://api.nft.storage/upload",
    JSON.stringify(json),
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
    }
  );

  const cid = response.data.value.cid;
  return `ipfs://${cid}`;
}

export async function uploadMetadataToIPFS(metadata: ProofMetadataInput): Promise<string> {
  const json = buildNftJson(metadata);

  try {
    // Try Pinata first, then NFT.Storage REST, then fallback to base64
    if (process.env.PINATA_JWT) return await uploadToPinata(json);
    if (process.env.NFT_STORAGE_API_KEY) return await uploadToNFTStorage(json);
    throw new Error("No IPFS credentials configured");
  } catch (err) {
    console.error("IPFS upload error:", err);
    // Local base64 fallback for dev/testing
    const b64 = Buffer.from(JSON.stringify(json)).toString("base64");
    return `data:application/json;base64,${b64}`;
  }
}
