/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  experimental: {
    serverComponentsExternalPackages: ["@prisma/client"],
  },
  images: {
    domains: [
      "avatars.githubusercontent.com",
      "github.com",
      "ipfs.io",
      "nftstorage.link",
      "raw.githubusercontent.com",
      "api.dicebear.com",
    ],
  },
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID,
    NEXT_PUBLIC_PROOF_SBT_ADDRESS: process.env.NEXT_PUBLIC_PROOF_SBT_ADDRESS,
    NEXT_PUBLIC_REPUTATION_REGISTRY_ADDRESS: process.env.NEXT_PUBLIC_REPUTATION_REGISTRY_ADDRESS,
    NEXT_PUBLIC_PAYMENT_GATEWAY_ADDRESS: process.env.NEXT_PUBLIC_PAYMENT_GATEWAY_ADDRESS,
    NEXT_PUBLIC_CHAIN_ID: process.env.NEXT_PUBLIC_CHAIN_ID,
  },
  webpack: (config) => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      net: false,
      tls: false,
    };
    config.resolve.alias = {
      ...config.resolve.alias,
      "@react-native-async-storage/async-storage": false,
      "pino-pretty": false,
    };
    return config;
  },
};

module.exports = nextConfig;
