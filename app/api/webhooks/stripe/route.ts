import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";

/**
 * Stripe Webhook Handler
 *
 * Processes:
 *  - payment_intent.succeeded   → mark payment collected, update folio
 *  - payment_intent.failed      → log failure
 *  - checkout.session.completed → for platform SaaS billing
 *
 * Set STRIPE_WEBHOOK_SECRET in .env, add endpoint in Stripe dashboard.
 */

async function verifyStripeSignature(body: string, signature: string, secret: string) {
  const { createHmac } = await import("crypto");

  const elements = signature.split(",");
  const timestampEl = elements.find((el) => el.startsWith("t="));
  const sigEl = elements.find((el) => el.startsWith("v1="));

  if (!timestampEl || !sigEl) return false;

  const timestamp = timestampEl.split("=")[1];
  const expectedSig = sigEl.split("=")[1];
  const payload = `${timestamp}.${body}`;
  const computedSig = createHmac("sha256", secret).update(payload).digest("hex");

  // Timing-safe compare
  if (computedSig.length !== expectedSig.length) return false;
  let diff = 0;
  for (let i = 0; i < computedSig.length; i++) {
    diff |= computedSig.charCodeAt(i) ^ expectedSig.charCodeAt(i);
  }
  return diff === 0;
}

export async function POST(req: NextRequest) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.error("[Stripe] STRIPE_WEBHOOK_SECRET not configured");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 });
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "No signature" }, { status: 400 });
  }

  const body = await req.text();

  const isValid = await verifyStripeSignature(body, signature, webhookSecret);
  if (!isValid) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: { type: string; data: { object: Record<string, unknown> } };
  try {
    event = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "payment_intent.succeeded": {
        const pi = event.data.object as {
          id: string;
          amount: number;
          currency: string;
          metadata?: { folioId?: string; reservationId?: string; resortId?: string };
        };

        const folioId = pi.metadata?.folioId;
        if (folioId) {
          const folio = await db.folio.findUnique({ where: { id: folioId } });
          if (folio) {
            const amountInINR = pi.amount / 100;
            await db.payment.create({
              data: {
                folioId,
                resortId: folio.resortId,
                method: "STRIPE",
                amount: amountInINR,
                amountInBaseCurrency: amountInINR,
                currency: pi.currency.toUpperCase(),
                transactionRef: pi.id,
                paidAt: new Date(),
                collectedById: null,
              },
            });

            await db.notification.create({
              data: {
                resortId: folio.resortId,
                userId: "", // System notification — will be delivered to managers
                type: "PAYMENT_RECEIVED",
                title: "Stripe Payment Received",
                body: `₹${(pi.amount / 100).toLocaleString()} received via Stripe for folio ${folioId}`,
                isRead: false,
              },
            }).catch(() => {/* non-fatal */});
          }
        }
        break;
      }

      case "payment_intent.payment_failed": {
        const pi = event.data.object as {
          id: string;
          last_payment_error?: { message?: string };
          metadata?: { folioId?: string };
        };
        console.warn(
          "[Stripe] Payment failed:",
          pi.id,
          pi.last_payment_error?.message
        );
        break;
      }

      case "checkout.session.completed": {
        // Handle SaaS platform subscription billing here if needed
        const session = event.data.object as {
          id: string;
          customer_email?: string;
          metadata?: { resortId?: string };
        };
        console.log("[Stripe] Checkout completed:", session.id, session.customer_email);
        break;
      }

      default:
        console.log("[Stripe] Unhandled event type:", event.type);
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[Stripe] Webhook processing error:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
