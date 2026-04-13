import { http, createConfig } from "wagmi";
import { sepolia, mainnet, hardhat } from "wagmi/chains";
import { getDefaultConfig } from "@rainbow-me/rainbowkit";

const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || "00000000000000000000000000000000";

const globalForWagmi = global as unknown as { wagmiConfig: any };

export const wagmiConfig = globalForWagmi.wagmiConfig || getDefaultConfig({
  appName: "ProofOS",
  projectId,
  chains: [sepolia, mainnet, hardhat],
  transports: {
    [sepolia.id]: http(process.env.NEXT_PUBLIC_ALCHEMY_KEY
      ? `https://eth-sepolia.g.alchemy.com/v2/${process.env.NEXT_PUBLIC_ALCHEMY_KEY}`
      : undefined),
    [mainnet.id]: http(),
    [hardhat.id]: http("http://127.0.0.1:8545"),
  },
  ssr: true,
});

if (process.env.NODE_ENV !== "production") globalForWagmi.wagmiConfig = wagmiConfig;

export { sepolia, mainnet, hardhat };
