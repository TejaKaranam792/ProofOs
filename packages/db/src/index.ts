export { PrismaClient } from "@prisma/client";
export type {
  User,
  Proof,
  GithubContribution,
  Task,
  ReputationEvent,
  EmployerSearch,
  Subscription,
  ApiKey,
  UserRole,
  ProofType,
  ProofStatus,
  SubscriptionPlan,
} from "@prisma/client";

import { PrismaClient } from "@prisma/client";

declare global {
  var __prisma: PrismaClient | undefined;
}

export const prisma =
  global.__prisma ||
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  global.__prisma = prisma;
}
