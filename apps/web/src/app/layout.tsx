import React from "react";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { Navbar } from "@/components/layout/Navbar";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "ProofOS — Proof of Human Labor",
  description:
    "Decentralized platform where skills are proven through verifiable on-chain records. Every project, PR, and task becomes a cryptographically verifiable SBT.",
  keywords: ["Web3", "skills", "NFT", "blockchain", "proof of work", "hiring", "developer identity"],
  openGraph: {
    title: "ProofOS — Prove Your Skills On-Chain",
    description: "On-chain skill identity platform. Mint Soulbound Tokens for verified work.",
    type: "website",
    url: "https://proofos.xyz",
  },
  twitter: {
    card: "summary_large_image",
    title: "ProofOS",
    description: "On-chain Skill Identity. Verified. Trustless. Real.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=Space+Grotesk:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className={inter.className} style={{ background: "#0a0a0f", color: "#f0f0ff" }}>
        <Providers>
          <div className="min-h-screen gradient-bg">
            <Navbar />
            <main>{children}</main>
          </div>
        </Providers>
      </body>
    </html>
  );
}
