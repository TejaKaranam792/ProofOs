import { ethers } from "hardhat";
import { writeFileSync } from "fs";
import { join } from "path";

async function main() {
  const [deployer] = await ethers.getSigners();
  const treasury = deployer.address; // In production, use a multisig

  console.log("Deploying ProofOS contracts with account:", deployer.address);
  console.log(
    "Account balance:",
    ethers.formatEther(await ethers.provider.getBalance(deployer.address)),
    "ETH"
  );

  // 1. Deploy ProofSBT
  console.log("\n1. Deploying ProofSBT...");
  const ProofSBT = await ethers.getContractFactory("ProofSBT");
  const proofSBT = await ProofSBT.deploy(deployer.address);
  await proofSBT.waitForDeployment();
  const proofSBTAddress = await proofSBT.getAddress();
  console.log("   ProofSBT deployed to:", proofSBTAddress);

  // 2. Deploy ReputationRegistry
  console.log("\n2. Deploying ReputationRegistry...");
  const ReputationRegistry = await ethers.getContractFactory("ReputationRegistry");
  const reputationRegistry = await ReputationRegistry.deploy(deployer.address);
  await reputationRegistry.waitForDeployment();
  const reputationRegistryAddress = await reputationRegistry.getAddress();
  console.log("   ReputationRegistry deployed to:", reputationRegistryAddress);

  // 3. Deploy PaymentGateway
  console.log("\n3. Deploying PaymentGateway...");
  const verificationFee = ethers.parseEther("0.001"); // 0.001 ETH
  const platformFeePercent = 9000; // 90% to platform, 10% to candidate

  const PaymentGateway = await ethers.getContractFactory("PaymentGateway");
  const paymentGateway = await PaymentGateway.deploy(
    deployer.address,
    treasury,
    verificationFee,
    platformFeePercent
  );
  await paymentGateway.waitForDeployment();
  const paymentGatewayAddress = await paymentGateway.getAddress();
  console.log("   PaymentGateway deployed to:", paymentGatewayAddress);

  // 4. Set up verifier permissions
  // In production: the backend server wallet is the verifier
  console.log("\n4. Setting up verifier permissions...");
  await proofSBT.setVerifier(deployer.address, true);
  await reputationRegistry.setVerifier(deployer.address, true);
  console.log("   Deployer set as verifier for both contracts.");

  // 5. Save deployment addresses
  const deployment = {
    network: (await ethers.provider.getNetwork()).name,
    chainId: (await ethers.provider.getNetwork()).chainId.toString(),
    deployer: deployer.address,
    contracts: {
      ProofSBT: proofSBTAddress,
      ReputationRegistry: reputationRegistryAddress,
      PaymentGateway: paymentGatewayAddress,
    },
    deployedAt: new Date().toISOString(),
  };

  const outputPath = join(__dirname, "../deployments", `${deployment.network}.json`);
  writeFileSync(outputPath, JSON.stringify(deployment, null, 2));

  console.log("\n✅ Deployment complete!");
  console.log("=".repeat(50));
  console.log("ProofSBT:           ", proofSBTAddress);
  console.log("ReputationRegistry: ", reputationRegistryAddress);
  console.log("PaymentGateway:     ", paymentGatewayAddress);
  console.log("=".repeat(50));
  console.log("\nSaved to:", outputPath);
  console.log("\nAdd to .env:");
  console.log(`NEXT_PUBLIC_PROOF_SBT_ADDRESS=${proofSBTAddress}`);
  console.log(`NEXT_PUBLIC_REPUTATION_REGISTRY_ADDRESS=${reputationRegistryAddress}`);
  console.log(`NEXT_PUBLIC_PAYMENT_GATEWAY_ADDRESS=${paymentGatewayAddress}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
