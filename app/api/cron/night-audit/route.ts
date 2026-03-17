import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";

/**
 * Vercel Cron — Night Audit trigger
 *
 * Runs automatically at the configured nightAuditTime for each active resort.
 * Protected by CRON_SECRET to prevent unauthorized runs.
 *
 * Add to vercel.json:
 * {
 *   "crons": [{ "path": "/api/cron/night-audit", "schedule": "59 23 * * *" }]
 * }
 */
export async function GET(req: NextRequest) {
  // Verify request is from Vercel Cron or authorized caller
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const businessDate = new Date();
  businessDate.setHours(0, 0, 0, 0);

  const results: { resortId: string; resortName: string; status: string; error?: string }[] = [];

  try {
    // Get all active resorts
    const resorts = await db.resort.findMany({
      where: { isActive: true },
      select: { id: true, name: true, nightAuditTime: true, timezone: true },
    });

    for (const resort of resorts) {
      // Check if audit already ran for today
      const start = new Date(businessDate);
      const end = new Date(businessDate);
      end.setHours(23, 59, 59, 999);

      const existing = await db.nightAuditLog.findFirst({
        where: {
          resortId: resort.id,
          businessDate: { gte: start, lte: end },
          status: { in: ["COMPLETED", "IN_PROGRESS"] },
        },
      });

      if (existing) {
        results.push({ resortId: resort.id, resortName: resort.name, status: "SKIPPED_ALREADY_RAN" });
        continue;
      }

      // Create audit log record
      const auditLog = await db.nightAuditLog.create({
        data: {
          resortId: resort.id,
          businessDate,
          status: "IN_PROGRESS",
          runBy: "CRON",
        },
      });

      try {
        const result = await runAuditForResort(resort.id, businessDate, auditLog.id);

        await db.nightAuditLog.update({
          where: { id: auditLog.id },
          data: {
            status: "COMPLETED",
            completedAt: new Date(),
            roomChargesPosted: result.roomChargesPosted,
            roomRevenue: result.roomRevenue,
            fbRevenue: result.fbRevenue,
            totalRevenue: result.totalRevenue,
            occupiedRooms: result.occupiedRooms,
            totalRooms: result.totalRooms,
            occupancyRate: result.occupancyRate,
            adr: result.adr,
            revPAR: result.revPAR,
            noShows: result.noShows,
          },
        });

        // Send notification to managers
        await notifyManagers(resort.id, result);

        results.push({ resortId: resort.id, resortName: resort.name, status: "COMPLETED" });
      } catch (err) {
        await db.nightAuditLog.update({
          where: { id: auditLog.id },
          data: { status: "FAILED", errorMessage: String(err) },
        });
        results.push({
          resortId: resort.id,
          resortName: resort.name,
          status: "FAILED",
          error: String(err),
        });
      }
    }

    return NextResponse.json({ success: true, businessDate: businessDate.toISOString(), results });
  } catch (err) {
    console.error("[CRON] Night audit failed:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

async function runAuditForResort(resortId: string, businessDate: Date, auditLogId: string) {
  const start = new Date(businessDate);
  start.setHours(0, 0, 0, 0);
  const end = new Date(businessDate);
  end.setHours(23, 59, 59, 999);

  let roomChargesPosted = 0;
  let roomRevenue = 0;
  let noShows = 0;

  // ── Step 1: Mark CONFIRMED arrivals that didn't check in as NO_SHOW ──────
  const unshownReservations = await db.reservation.findMany({
    where: {
      resortId,
      status: "CONFIRMED",
      reservationRooms: { some: { checkInDate: { gte: start, lte: end } } },
    },
  });

  for (const res of unshownReservations) {
    await db.reservation.update({ where: { id: res.id }, data: { status: "NO_SHOW" } });
    noShows++;
  }

  // ── Step 2: Post room charges for all CHECKED_IN reservations ────────────
  const checkedInReservations = await db.reservation.findMany({
    where: { resortId, status: "CHECKED_IN" },
    include: {
      reservationRooms: {
        where: { checkInDate: { lte: end }, checkOutDate: { gt: start } },
        include: { room: true, ratePlan: { select: { name: true } } },
      },
      folios: { where: { type: "PRIMARY", status: "OPEN" } },
    },
  });

  const taxRules = await db.taxRule.findMany({ where: { resortId, isActive: true } });

  for (const res of checkedInReservations) {
    const folio = res.folios[0];
    if (!folio) continue;

    for (const rr of res.reservationRooms) {
      const nightlyRate = Number(rr.ratePerNight);
      const applicableTax = taxRules
        .filter((t) => t.applicableTo.includes("ROOM_CHARGE"))
        .reduce((sum, t) => sum + nightlyRate * Number(t.rate), 0);

      await db.folioItem.create({
        data: {
          folioId: folio.id,
          type: "ROOM_CHARGE",
          description: `Room charge — ${formatDate(businessDate)} (Room ${rr.room?.number ?? "—"})`,
          qty: 1,
          unitPrice: nightlyRate,
          taxAmount: Math.round(applicableTax * 100) / 100,
          subtotal: nightlyRate,
          total: Math.round((nightlyRate + applicableTax) * 100) / 100,
          isNightAuditPosted: true,
          nightAuditDate: businessDate,
        },
      });

      roomChargesPosted++;
      roomRevenue += nightlyRate;
    }
  }

  // ── Step 3: Collect revenue figures from folio items ─────────────────────
  const todayItems = await db.folioItem.findMany({
    where: {
      folio: { resortId, status: { not: "VOIDED" } },
      postedAt: { gte: start, lte: end },
      isVoided: false,
    },
  });

  const fbRevenue = todayItems
    .filter((i) => i.type === "FB_CHARGE")
    .reduce((s, i) => s + Number(i.total), 0);

  const totalRevenue = roomRevenue + fbRevenue;

  // ── Step 4: Occupancy KPIs ────────────────────────────────────────────────
  const totalRooms = await db.room.count({ where: { resortId } });
  const occupiedRooms = await db.room.count({ where: { resortId, status: "OCCUPIED" } });
  const occupancyRate = totalRooms > 0 ? (occupiedRooms / totalRooms) * 100 : 0;
  const adr = occupiedRooms > 0 ? roomRevenue / occupiedRooms : 0;
  const revPAR = totalRooms > 0 ? roomRevenue / totalRooms : 0;

  // ── Step 5: Generate HK tasks for tomorrow ────────────────────────────────
  const tomorrow = new Date(businessDate);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const stayingReservations = await db.reservation.findMany({
    where: {
      resortId,
      status: "CHECKED_IN",
      reservationRooms: {
        some: { checkInDate: { lte: start }, checkOutDate: { gte: tomorrow }, roomId: { not: null } },
      },
    },
    include: {
      reservationRooms: { where: { roomId: { not: null } }, select: { roomId: true } },
    },
  });

  for (const res of stayingReservations) {
    for (const rr of res.reservationRooms) {
      if (!rr.roomId) continue;
      // Avoid duplicates
      const exists = await db.housekeepingTask.findFirst({
        where: { resortId, roomId: rr.roomId, type: "STAYOVER_CLEAN", scheduledDate: { gte: tomorrow } },
      });
      if (!exists) {
        await db.housekeepingTask.create({
          data: {
            resortId,
            roomId: rr.roomId,
            type: "STAYOVER_CLEAN",
            status: "PENDING",
            scheduledDate: tomorrow,
            notes: `Auto-generated by night audit (${formatDate(businessDate)})`,
          },
        });
      }
    }
  }

  // ── Step 6: Checkout-clean tasks for tomorrow's departures ───────────────
  const checkoutsToday = await db.reservationRoom.findMany({
    where: {
      reservation: { resortId, status: "CHECKED_IN" },
      checkOutDate: { gte: start, lte: end },
      roomId: { not: null },
    },
    select: { roomId: true },
  });

  for (const rr of checkoutsToday) {
    if (!rr.roomId) continue;
    const exists = await db.housekeepingTask.findFirst({
      where: { resortId, roomId: rr.roomId, type: "CHECKOUT_CLEAN", scheduledDate: { gte: start, lte: end } },
    });
    if (!exists) {
      await db.housekeepingTask.create({
        data: {
          resortId,
          roomId: rr.roomId,
          type: "CHECKOUT_CLEAN",
          status: "PENDING",
          scheduledDate: end,
          notes: `Auto-generated by night audit — checkout day`,
        },
      });
    }
  }

  return {
    roomChargesPosted,
    roomRevenue: Math.round(roomRevenue * 100) / 100,
    fbRevenue: Math.round(fbRevenue * 100) / 100,
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    occupiedRooms,
    totalRooms,
    occupancyRate: Math.round(occupancyRate * 100) / 100,
    adr: Math.round(adr * 100) / 100,
    revPAR: Math.round(revPAR * 100) / 100,
    noShows,
  };
}

async function notifyManagers(resortId: string, result: Awaited<ReturnType<typeof runAuditForResort>>) {
  try {
    const managers = await db.staff.findMany({
      where: {
        resortId,
        isActive: true,
        role: { in: ["SUPER_ADMIN", "RESORT_MANAGER", "ACCOUNTANT"] },
      },
      include: { user: { select: { id: true } } },
    });

    for (const manager of managers) {
      await db.notification.create({
        data: {
          resortId,
          userId: manager.user.id,
          type: "NIGHT_AUDIT_COMPLETE",
          title: "Night Audit Completed",
          body: `Night audit ran successfully. ${result.roomChargesPosted} room charges posted. Revenue: ₹${result.totalRevenue.toLocaleString()}. Occupancy: ${result.occupancyRate.toFixed(1)}%.`,
          isRead: false,
        },
      });
    }
  } catch (err) {
    // Non-fatal — notification failure shouldn't fail the audit
    console.error("[CRON] Failed to send audit notifications:", err);
  }
}

function formatDate(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}
