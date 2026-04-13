import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import dotenv from "dotenv";
import rateLimit from "express-rate-limit";

import authRoutes from "./routes/auth";
import proofRoutes from "./routes/proofs";
import githubRoutes from "./routes/github";
import userRoutes from "./routes/users";
import employerRoutes from "./routes/employer";
import reputationRoutes from "./routes/reputation";
import paymentRoutes from "./routes/payments";
import shortlistRoutes from "./routes/shortlists";
import { errorHandler } from "./middleware/errorHandler";
import { setupQueues } from "./queues";

dotenv.config({ path: "../../.env" });

const app = express();
const PORT = process.env.PORT || 4000;

// ─── Security Middleware ──────────────────────────────────────────────────────

app.use(helmet());
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || "http://localhost:3000",
    credentials: true,
  })
);

// ─── Rate Limiting ────────────────────────────────────────────────────────────

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: "Too many requests, please try again later." },
});

const strictLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(limiter);

// ─── Body Parsing ─────────────────────────────────────────────────────────────

// Stripe webhook needs raw body
app.use("/api/payments/webhook", express.raw({ type: "application/json" }));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// ─── Logging ─────────────────────────────────────────────────────────────────

if (process.env.NODE_ENV !== "test") {
  app.use(morgan("combined"));
}

// ─── Routes ──────────────────────────────────────────────────────────────────

app.get("/health", (_, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString(), version: "1.0.0" });
});

app.use("/api/auth", strictLimiter, authRoutes);
app.use("/api/proofs", proofRoutes);
app.use("/api/github", githubRoutes);
app.use("/api/users", userRoutes);
app.use("/api/employer", employerRoutes);
app.use("/api/reputation", reputationRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/shortlists", shortlistRoutes);

// ─── Error Handler ────────────────────────────────────────────────────────────

app.use(errorHandler);

// ─── Start ────────────────────────────────────────────────────────────────────

async function bootstrap() {
  await setupQueues();

  app.listen(PORT, () => {
    console.log(`🚀 ProofOS API running on http://localhost:${PORT}`);
    console.log(`   Environment: ${process.env.NODE_ENV || "development"}`);
  });
}

bootstrap().catch(console.error);

export default app;
