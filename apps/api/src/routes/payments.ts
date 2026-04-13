import { Router, Request, Response } from "express";
import Stripe from "stripe";
import { prisma } from "@proofos/db";
import { authenticate } from "../middleware/auth";

const router = Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: "2024-04-10" });

// ─── Create Stripe Checkout Session ──────────────────────────────────────────

router.post("/create-checkout", authenticate, async (req: Request, res: Response) => {
  try {
    const { userId } = (req as any).user;
    const { plan } = req.body; // "STARTER" | "PROFESSIONAL" | "ENTERPRISE"

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(404).json({ success: false, error: "User not found" });

    // Get or create Stripe customer
    let customerId: string;
    const subscription = await prisma.subscription.findUnique({ where: { userId } });

    if (subscription?.stripeCustomerId) {
      customerId = subscription.stripeCustomerId;
    } else {
      const customer = await stripe.customers.create({
        email: user.email || undefined,
        metadata: { userId, walletAddress: user.walletAddress },
      });
      customerId = customer.id;

      await prisma.subscription.upsert({
        where: { userId },
        create: { userId, stripeCustomerId: customerId, plan: "FREE" },
        update: { stripeCustomerId: customerId },
      });
    }

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ["card"],
      mode: "subscription",
      line_items: [{ price: process.env.STRIPE_PREMIUM_PRICE_ID, quantity: 1 }],
      success_url: `${process.env.NEXT_PUBLIC_APP_URL}/settings?subscription=success`,
      cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/settings?subscription=cancelled`,
      metadata: { userId, plan },
    });

    return res.json({ success: true, data: { url: session.url } });
  } catch (err) {
    console.error("Stripe checkout error:", err);
    return res.status(500).json({ success: false, error: "Payment session creation failed" });
  }
});

// ─── Stripe Webhook ───────────────────────────────────────────────────────────

router.post("/webhook", async (req: Request, res: Response) => {
  const sig = req.headers["stripe-signature"] as string;

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err) {
    console.error("Webhook signature verification failed:", err);
    return res.status(400).send("Webhook Error");
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.metadata?.userId;
      if (userId && session.subscription) {
        await prisma.subscription.update({
          where: { userId },
          data: {
            plan: "PROFESSIONAL",
            stripeSubscriptionId: session.subscription as string,
            validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          },
        });
      }
      break;
    }

    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      const dbSub = await prisma.subscription.findFirst({
        where: { stripeSubscriptionId: sub.id },
      });
      if (dbSub) {
        await prisma.subscription.update({
          where: { id: dbSub.id },
          data: { plan: "FREE", stripeSubscriptionId: null, validUntil: null },
        });
      }
      break;
    }

    case "invoice.payment_failed": {
      console.warn("Payment failed for subscription:", event.data.object);
      break;
    }
  }

  return res.json({ received: true });
});

// ─── Get Subscription Status ──────────────────────────────────────────────────

router.get("/subscription", authenticate, async (req: Request, res: Response) => {
  try {
    const { userId } = (req as any).user;

    const subscription = await prisma.subscription.findUnique({ where: { userId } });

    return res.json({
      success: true,
      data: subscription || { plan: "FREE", validUntil: null },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: "Failed to fetch subscription" });
  }
});

export default router;
