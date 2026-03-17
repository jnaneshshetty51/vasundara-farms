import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";
import { sendPreArrivalEmail } from "@/lib/email";

/**
 * Vercel Cron — Pre-Arrival Email
 *
 * Runs daily. Finds all CONFIRMED reservations with check-in exactly 2 days
 * from now and sends a pre-arrival email to the guest.
 *
 * vercel.json:
 * { "crons": [{ "path": "/api/cron/pre-arrival", "schedule": "0 9 * * *" }] }
 */
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Target: check-ins happening 2 days from today
  const targetDate = new Date(today);
  targetDate.setDate(targetDate.getDate() + 2);
  const targetEnd = new Date(targetDate);
  targetEnd.setHours(23, 59, 59, 999);

  try {
    const reservations = await db.reservation.findMany({
      where: {
        status: "CONFIRMED",
        reservationRooms: {
          some: {
            checkInDate: { gte: targetDate, lte: targetEnd },
          },
        },
      },
      include: {
        guest: { select: { firstName: true, lastName: true, email: true } },
        resort: { select: { name: true, checkInTime: true } },
        reservationRooms: {
          where: { checkInDate: { gte: targetDate, lte: targetEnd } },
          select: { checkInDate: true },
          take: 1,
        },
      },
    });

    const results: { reservationId: string; status: string; email?: string }[] = [];

    for (const res of reservations) {
      const guest = res.guest;
      if (!guest.email) {
        results.push({ reservationId: res.id, status: "SKIPPED_NO_EMAIL" });
        continue;
      }

      const checkInDate = res.reservationRooms[0]?.checkInDate;
      const checkInDateStr = checkInDate
        ? new Date(checkInDate).toLocaleDateString("en-GB", {
            weekday: "long",
            day: "2-digit",
            month: "long",
            year: "numeric",
          })
        : "—";

      const checkInTime = res.resort.checkInTime ?? "14:00";

      const sent = await sendPreArrivalEmail({
        to: guest.email,
        guestName: `${guest.firstName} ${guest.lastName}`,
        resortName: res.resort.name,
        checkInDate: checkInDateStr,
        checkInTime,
        confirmationNo: res.confirmationNo,
      });

      results.push({
        reservationId: res.id,
        status: sent ? "SENT" : "FAILED",
        email: guest.email,
      });
    }

    return NextResponse.json({
      success: true,
      targetDate: targetDate.toISOString().split("T")[0],
      processed: results.length,
      results,
    });
  } catch (err) {
    console.error("[CRON] Pre-arrival email failed:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
