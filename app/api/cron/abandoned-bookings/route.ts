import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";
import { sendAbandonedBookingEmail } from "@/lib/email";

/**
 * Cron job: Abandoned Booking Recovery
 * Runs every hour via Vercel Cron.
 * Finds sessions that have:
 *  - status = ACTIVE or PAYMENT_PENDING
 *  - guestEmail set (entered details step)
 *  - lastActivityAt between 1h and 24h ago
 *  - recoveryEmailSentAt is null (not yet emailed)
 * Sends a recovery email and marks recoveryEmailSentAt.
 * Sessions older than 48h are marked EXPIRED.
 *
 * vercel.json config:
 *   { "crons": [{ "path": "/api/cron/abandoned-bookings", "schedule": "0 * * * *" }] }
 */
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const fortyEightHoursAgo = new Date(now.getTime() - 48 * 60 * 60 * 1000);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";

  // 1. Mark stale sessions as EXPIRED
  const expired = await db.bookingSession.updateMany({
    where: {
      status: { in: ["ACTIVE", "PAYMENT_PENDING"] },
      lastActivityAt: { lt: fortyEightHoursAgo },
    },
    data: { status: "EXPIRED" },
  });

  // 2. Find sessions eligible for recovery email
  const abandoned = await db.bookingSession.findMany({
    where: {
      status: { in: ["ACTIVE", "PAYMENT_PENDING"] },
      guestEmail: { not: null },
      lastActivityAt: { lt: oneHourAgo, gte: twentyFourHoursAgo },
      recoveryEmailSentAt: null,
    },
    include: {
      resort: { select: { name: true, slug: true } },
    },
    take: 50, // Process max 50 per run
  });

  let emailsSent = 0;
  let errors = 0;

  for (const session of abandoned) {
    if (!session.guestEmail) continue;

    const guestName = [session.guestFirstName, session.guestLastName].filter(Boolean).join(" ") || "Guest";
    const resumeUrl = `${appUrl}/book/${session.resort.slug}/payment?sessionToken=${session.sessionToken}&clientSecret=${session.stripeClientSecret ?? ""}`;

    const fmt = (d: Date) =>
      new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

    try {
      const result = await sendAbandonedBookingEmail({
        to: session.guestEmail,
        guestName,
        resortName: session.resort.name,
        roomTypeName: session.selectedRoomTypeName ?? "Selected Room",
        checkInDate: fmt(session.checkIn),
        checkOutDate: fmt(session.checkOut),
        total: session.total ? `₹${Number(session.total).toLocaleString()}` : "—",
        resumeUrl,
      });

      if (result) {
        await db.bookingSession.update({
          where: { id: session.id },
          data: {
            recoveryEmailSentAt: now,
            status: "ABANDONED",
          },
        });
        emailsSent++;
      }
    } catch (err) {
      console.error(`[abandoned-bookings] Failed for session ${session.id}:`, err);
      errors++;
    }
  }

  return NextResponse.json({
    expiredCount: expired.count,
    abandonedFound: abandoned.length,
    emailsSent,
    errors,
    processedAt: now.toISOString(),
  });
}
