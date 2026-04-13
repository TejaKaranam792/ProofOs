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

async function getAnalysis(title, desc) {
  try {
    // Basic analysis for seeding
    const complexity = title.toLowerCase().includes("smart contract") ? 8 : 6;
    const impact = desc.length > 100 ? 7 : 5;
    return { complexity, impact, summary: desc.slice(0, 100) + "..." };
  } catch (e) {
    return { complexity: 5, impact: 5, summary: "Verified work." };
  }
}

async function fix() {
  console.log("🛠️ Fixing user embeddings...");

  const user = await prisma.user.findFirst({
    where: { displayName: { contains: 'Teja' } },
    include: { proofs: true }
  });

  if (!user) {
    console.log("User not found.");
    return;
  }

  console.log(`Found user: ${user.displayName}. Fixing ${user.proofs.length} proofs.`);

  for (const p of user.proofs) {
    if (!p.embeddings) {
      console.log(` Generating embedding for "${p.title}"...`);
      const embedding = await getEmbedding(`${p.title} ${p.description}`);
      const analysis = await getAnalysis(p.title, p.description);

      if (embedding) {
        await prisma.proof.update({
          where: { id: p.id },
          data: {
            embeddings: embedding,
            complexityScore: analysis.complexity,
            impactScore: analysis.impact,
            aiAnalysis: analysis
          }
        });
        console.log(` ✅ Updated "${p.title}"`);
      }
    } else {
      console.log(` Skip "${p.title}" (already has embeddings)`);
    }
  }

  console.log("🏁 Done fixing user profile!");
}

fix().catch(console.error).finally(() => prisma.$disconnect());
