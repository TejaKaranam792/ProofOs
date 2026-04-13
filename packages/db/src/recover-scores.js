const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function recover() {
  console.log("📈 Recalculating User Scores...");

  const user = await prisma.user.findFirst({
    where: { walletAddress: "0xbf7b285440b3c59f05b693b343378e19ebd33bd4" },
    include: { proofs: { where: { status: "MINTED" } } }
  });

  if (!user) {
    console.log("User not found.");
    return;
  }

  const trustWeights = {
    GITHUB_PR: 5,
    GITHUB_COMMIT: 1,
    GITHUB_REPO: 10,
    TASK_COMPLETION: 2,
    BOUNTY: 15,
    CERTIFICATION: 3,
  };

  let totalTrust = 0;
  user.proofs.forEach(p => {
    totalTrust += trustWeights[p.proofType] || 1;
  });

  // Calculate Hire Ready Score
  // (reputation / 1000) * 50 + (trust / 100) * 50
  const repComponent = Math.min(50, (user.reputationScore / 1000) * 50);
  const trustComponent = Math.min(50, (totalTrust / 100) * 50);
  const hireReadyScore = Math.round(repComponent + trustComponent);

  console.log(`User: ${user.displayName}`);
  console.log(`Old Trust: ${user.trustScore} -> New Trust: ${totalTrust}`);
  console.log(`Old Hire Score: ${user.hireReadyScore} -> New Hire Score: ${hireReadyScore}`);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      trustScore: totalTrust,
      hireReadyScore: hireReadyScore
    }
  });

  console.log("✅ Scores synced!");
}

recover().catch(console.error).finally(() => prisma.$disconnect());
