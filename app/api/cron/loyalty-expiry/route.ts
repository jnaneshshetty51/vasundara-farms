import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";

/**
 * Vercel Cron — Loyalty Points Expiry
 *
 * Runs monthly on the 1st. Expires loyalty points that are older than
 * the configured expiry period (default 24 months) and haven't been redeemed.
 *
 * vercel.json:
 * { "crons": [{ "path": "/api/cron/loyalty-expiry", "schedule": "0 2 1 * *" }] }
 */

const EXPIRY_MONTHS = 24; // Points expire after 24 months of inactivity

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const expiryDate = new Date();
  expiryDate.setMonth(expiryDate.getMonth() - EXPIRY_MONTHS);

  try {
    // Find guests with points earned before the expiry threshold
    const guests = await db.guest.findMany({
      where: {
        loyaltyPoints: { gt: 0 },
      },
      select: { id: true, loyaltyPoints: true },
    });

    const results: { guestId: string; pointsExpired: number }[] = [];

    for (const guest of guests) {
      // Check last earning transaction
      const lastEarn = await db.loyaltyTransaction.findFirst({
        where: {
          guestId: guest.id,
          type: { in: ["EARN_STAY", "EARN_FB", "EARN_SPA", "EARN_EVENT", "BONUS"] },
        },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true, points: true },
      });

      if (!lastEarn || new Date(lastEarn.createdAt) > expiryDate) {
        // Last activity is within the window — skip
        continue;
      }

      const pointsToExpire = guest.loyaltyPoints;
      if (pointsToExpire <= 0) continue;

      await db.$transaction([
        db.loyaltyTransaction.create({
          data: {
            guestId: guest.id,
            type: "EXPIRE",
            points: -pointsToExpire,
            description: `Points expired after ${EXPIRY_MONTHS} months of inactivity`,
          },
        }),
        db.guest.update({
          where: { id: guest.id },
          data: { loyaltyPoints: 0 },
        }),
      ]);

      results.push({ guestId: guest.id, pointsExpired: pointsToExpire });
    }

    return NextResponse.json({
      success: true,
      expiryThreshold: expiryDate.toISOString().split("T")[0],
      guestsProcessed: guests.length,
      guestsExpired: results.length,
      results,
    });
  } catch (err) {
    console.error("[CRON] Loyalty expiry failed:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
