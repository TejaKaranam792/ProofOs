const { PrismaClient } = require("@prisma/client");
const axios = require("axios");

const prisma = new PrismaClient();
const GEMINI_API_KEY = "AIzaSyCCNc5eaUXb-3-ZoVrhlYCbKNL61jKRaUQ";

async function getEmbedding(text) {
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
    console.error("Embedding fail:", err.message);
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
    },
    {
      wallet: "0xMockUserJordanAI",
      name: "Jordan Smith",
      role: "AI / ML Infrastructure Architect",
      bio: "Building the neural backbone for autonomous systems. 10 years experience in distributed training.",
      skills: ["Python", "PyTorch", "Pinecone", "CUDA", "TensorFlow"],
      proofs: [
        {
          title: "Large Scale Vector Search Optimization",
          desc: "Optimized retrieval performance for LLMs by 40% using custom sharding techniques.",
          impact: 9,
          complexity: 10,
          summary: "Implemented high-concurrency vector shards for massive datasets."
        }
      ]
    }
  ];

  for (const c of candidates) {
    console.log(`Creating ${c.name}...`);
    try {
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
        console.log(` Generating embedding for "${p.title}"...`);
        const embedding = await getEmbedding(`${p.title} ${p.desc} ${p.summary}`);
        if (embedding) {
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
              aiAnalysis: { summary: p.summary, skills: c.skills },
              skillTags: { set: c.skills },
              embeddings: embedding
            }
          });
        }
      }
    } catch (e) {
      console.error(`Failed to seed ${c.name}:`, e.message);
    }
  }

  console.log("✅ Seed completed!");
}

seed().catch(console.error).finally(() => prisma.$disconnect());
