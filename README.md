# ProofOS: The AI-Driven Skill Identity Layer

ProofOS is a production-ready, AI-native platform designed to transform "Proof of Work" into a verifiable, on-chain skill identity. By combining **Gemini 3.1 Flash** for deep code analysis and **Gemini Embedding 2 Preview** for semantic talent discovery, ProofOS solves the trust gap in global hiring.

---

## 🚀 Key Features

*   **Deep AI PR Analysis**: Automated complexity and impact scoring for GitHub Pull Requests.
*   **Semantic Talent Search**: Natural language candidate discovery using high-dimensional vector embeddings.
*   **Trust Engine 2.0**: A weighted reputation system that rewards verifiable high-impact contributions while capping gaming attempts.
*   **Employer Dashboard**: A premium, real-time interface for sourcing, verifying, and shortlisting top-tier builders.
*   **On-Chain Verification**: Minting Soulbound Tokens (SBTs) for every verified proof of work.

## 🛠 Tech Stack

*   **Frontend**: Next.js 14, React, Tailwind CSS, Framer Motion, Lucide Icons.
*   **Backend**: Node.js, Express, TypeScript, BullMQ (Queue Management).
*   **Database**: PostgreSQL, Prisma ORM.
*   **AI Layer**: Google Gemini 3.1 Flash, Gemini Embedding 2 Preview.
*   **Web3**: Viem, Wagmi, Ethers.js, Solidity (SBT Contracts).
*   **Monorepo**: Turborepo, NPM Workspaces.

## 🏗 Project Structure

```text
├── apps
│   ├── api          # Express server with AI & Trust logic
│   └── web          # Next.js high-fidelity dashboard
├── packages
│   ├── db           # Central Prisma schema & seed logic
│   └── shared       # Common types & reputation utility
```

## 🏁 Getting Started

### Prerequisites

*   Node.js (v18+)
*   Docker (for PostgreSQL/Redis)
*   Google Generative AI API Key

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/TejaKaranam792/ProofOS.git
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure Environment:
   ```bash
   cp .env.example .env
   # Add your GEMINI_API_KEY and DATABASE_URL
   ```

4. Initialize Database:
   ```bash
   npx prisma db push --schema packages/db/prisma/schema.prisma
   ```

5. Run local development:
   ```bash
   npm run dev
   ```

## 🛡 Security & Reliability

*   **Duplicate Prevention**: Global collision detection for evidence URLs.
*   **Trust Capping**: Percentage-based reliability metrics (capped at 100%).
*   **Live AI Verification**: Real-time feedback for users before final submission.

## 📄 License

MIT © [Teja Karanam](https://github.com/TejaKaranam792)
