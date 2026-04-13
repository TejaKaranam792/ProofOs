import { PrismaClient } from "@prisma/client";
import axios from "axios";

const prisma = new PrismaClient();
const GEMINI_API_KEY = "AIzaSyCCNc5eaUXb-3-ZoVrhlYCbKNL61jKRaUQ";

async function getEmbedding(text: string) {
  try {
    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-2-preview:embedContent?key=${GEMINI_API_KEY}`,
      {
        model: "models/gemini-embedding-2-preview",
        content: { parts: [{ text }] }
      }
    );
    return response.data.embedding.values;
  } catch (err) {
    console.error("Embedding fail:", err);
    return null;
  }
}

async function seed() {
  console.log("🌱 Seeding high-quality candidates...");

  const candidates = [
    {
      wallet: "0xMockUserAlexNextJS",
      name: "Alex Rivers",
      role: "Senior Full-stack Engineer",
      bio: "Expert in building scalable freelance platforms and SaaS dashboards using Next.js and Tailwind.",
      skills: ["Next.js", "React", "Node.js", "PostgreSQL", "Tailwind"],
      proofs: [
        {
          title: "High Performance Freelance Engine",
          desc: "Built a custom platform for freelancers with real-time bidding and secure payments.",
          impact: 9,
          complexity: 8,
          summary: "Highly complex freelance engine using Next.js 14 and specialized state management for real-time bids."
        }
      ]
    },
    {
      wallet: "0xMockUserSarahDefi",
      name: "Sarah Chen",
      role: "Web3 & Smart Contract Lead",
      bio: "Securing the future of DeFi. Built $500M+ TVL protocols on Ethereum and Solana.",
      skills: ["Solidity", "Rust", "Ethers.js", "DeFi", "Foundry"],
      proofs: [
        {
          title: "Cross-chain Liquidity Protocol",
          desc: "Developed a secure cross-chain bridge for liquidity migration between EVM chains.",
          impact: 10,
          complexity: 9,
          summary: "Critical security architecture for multi-chain liquidity synchronization."
        }
      ]
    }
  ];

  for (const c of candidates) {
    console.log(`Creating ${c.name}...`);
    const user = await prisma.user.upsert({
      where: { walletAddress: c.wallet },
      update: {},
      create: {
        walletAddress: c.wallet,
        displayName: c.name,
        role: "USER",
        reputationScore: 500,
        trustScore: 85,
        hireReadyScore: 92,
        avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${c.name}`
      }
    });

    for (const p of c.proofs) {
      const embedding = await getEmbedding(`${p.title} ${p.desc} ${p.summary}`);
      await prisma.proof.create({
        data: {
          userId: user.id,
          title: p.title,
          description: p.desc,
          status: "MINTED",
          proofType: "GITHUB_PR",
          evidenceUrl: "https://github.com/mock/repo",
          complexityScore: p.complexity,
          impactScore: p.impact,
          aiAnalysis: { summary: p.summary, skills: c.skills } as any,
          skillTags: { set: c.skills },
          embeddings: embedding as any
        }
      });
    }
  }

  console.log("✅ Seed completed!");
}

seed().catch(console.error).finally(() => prisma.$disconnect());
