import { createTRPCRouter, staffProcedure, createPermissionProcedure } from "@/server/api/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";

const auditProcedure = createPermissionProcedure("night_audit", "run");

export const nightAuditRouter = createTRPCRouter({
  // ─── Get status of today's audit ──────────────────────────────
  getStatus: staffProcedure
    .input(z.object({ date: z.coerce.date().optional() }))
    .query(async ({ ctx, input }) => {
      const businessDate = input.date ?? new Date();
      const start = new Date(businessDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(businessDate);
      end.setHours(23, 59, 59, 999);

      const auditLog = await ctx.db.nightAuditLog.findFirst({
        where: {
          resortId: ctx.resortId,
          businessDate: { gte: start, lte: end },
        },
        orderBy: { businessDate: "desc" },
      });

      // Preflight checks
      const checkedInCount = await ctx.db.reservation.count({
        where: { resortId: ctx.resortId, status: "CHECKED_IN" },
      });

      const openFolioBalance = await ctx.db.folio.findMany({
        where: { resortId: ctx.resortId, status: "OPEN" },
        include: {
          items: { where: { isVoided: false } },
          payments: true,
        },
      });

      const unsettledCount = openFolioBalance.filter((f) => {
        const charges = f.items.reduce((s, i) => s + Number(i.total), 0);
        const paid = f.payments.reduce((s, p) => s + Number(p.amount), 0);
        return charges - paid > 0.01;
      }).length;

      return {
        auditLog,
        businessDate,
        preflightChecks: {
          checkedInGuests: checkedInCount,
          unsettledFolios: unsettledCount,
          canRun: !auditLog || auditLog.status === "ROLLED_BACK",
        },
      };
    }),

  // ─── Get audit history ────────────────────────────────────────
  getHistory: staffProcedure
    .input(z.object({ limit: z.number().default(30) }))
    .query(async ({ ctx, input }) => {
      return ctx.db.nightAuditLog.findMany({
        where: { resortId: ctx.resortId },
        orderBy: { businessDate: "desc" },
        take: input.limit,
      });
    }),

  // ─── Run night audit ──────────────────────────────────────────
  runAudit: auditProcedure
    .input(z.object({ businessDate: z.coerce.date() }))
    .mutation(async ({ ctx, input }) => {
      const businessDate = input.businessDate;
      const start = new Date(businessDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(businessDate);
      end.setHours(23, 59, 59, 999);

      // Check no audit already completed today
      const existing = await ctx.db.nightAuditLog.findFirst({
        where: {
          resortId: ctx.resortId,
          businessDate: { gte: start, lte: end },
          status: { in: ["COMPLETED", "IN_PROGRESS"] },
        },
      });
      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Night audit already run or in progress for this date",
        });
      }

      // Create audit log as IN_PROGRESS
      // runBy is a String? (staff name or id), not a relation
      const auditLog = await ctx.db.nightAuditLog.create({
        data: {
          resortId: ctx.resortId,
          businessDate,
          status: "IN_PROGRESS",
          runBy: ctx.staffId ?? undefined,
        },
      });

      try {
        const result = await runNightAuditProcessor(ctx, businessDate, auditLog.id);

        // Mark complete
        await ctx.db.nightAuditLog.update({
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

        return { success: true, auditLogId: auditLog.id, ...result };
      } catch (error) {
        await ctx.db.nightAuditLog.update({
          where: { id: auditLog.id },
          data: { status: "FAILED", errorMessage: String(error) },
        });
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Night audit failed: ${String(error)}`,
        });
      }
    }),

  // ─── Rollback audit ───────────────────────────────────────────
  rollbackAudit: auditProcedure
    .input(z.object({ auditLogId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const auditLog = await ctx.db.nightAuditLog.findFirst({
        where: { id: input.auditLogId, resortId: ctx.resortId, status: "COMPLETED" },
      });
      if (!auditLog) throw new TRPCError({ code: "NOT_FOUND", message: "Completed audit log not found" });

      // Delete all folio items posted during this audit
      await ctx.db.folioItem.deleteMany({
        where: {
          folio: { resortId: ctx.resortId },
          nightAuditDate: auditLog.businessDate,
          isNightAuditPosted: true,
        },
      });

      // Mark as rolled back
      await ctx.db.nightAuditLog.update({
        where: { id: input.auditLogId },
        data: { status: "ROLLED_BACK", rollbackCount: { increment: 1 } },
      });

      return { success: true };
    }),
});

// ─── 13-Step Night Audit Processor ────────────────────────────

async function runNightAuditProcessor(
  ctx: { db: import("@prisma/client").PrismaClient; resortId: string; staffId: string | null },
  businessDate: Date,
  auditLogId: string
) {
  const db = ctx.db;
  const resortId = ctx.resortId;

  let roomChargesPosted = 0;
  let roomRevenue = 0;
  let noShows = 0;

  // Step 1: Get resort config
  const resort = await db.resort.findUnique({ where: { id: resortId } });
  if (!resort) throw new Error("Resort not found");

  // Step 2: Mark expected arrivals as NO_SHOW
  const start = new Date(businessDate);
  start.setHours(0, 0, 0, 0);
  const end = new Date(businessDate);
  end.setHours(23, 59, 59, 999);

  const unshownReservations = await db.reservation.findMany({
    where: {
      resortId,
      status: "CONFIRMED",
      reservationRooms: {
        some: { checkInDate: { gte: start, lte: end } },
      },
    },
  });

  for (const res of unshownReservations) {
    await db.reservation.update({
      where: { id: res.id },
      data: { status: "NO_SHOW" },
    });
    noShows++;
  }

  // Step 3: Post room charges for all CHECKED_IN reservations
  const checkedInReservations = await db.reservation.findMany({
    where: { resortId, status: "CHECKED_IN" },
    include: {
      reservationRooms: {
        where: {
          checkInDate: { lte: end },
          checkOutDate: { gt: start },
        },
        include: {
          room: true,
          ratePlan: true,
        },
      },
      folios: { where: { type: "PRIMARY", status: "OPEN" } },
    },
  });

  const taxRules = await db.taxRule.findMany({
    where: { resortId, isActive: true },
  });

  for (const res of checkedInReservations) {
    const primaryFolio = res.folios[0];
    if (!primaryFolio) continue;

    for (const rr of res.reservationRooms) {
      const nightlyRate = Number(rr.ratePerNight);

      // Calculate tax
      const applicableTax = taxRules
        .filter((t) => t.applicableTo.includes("ROOM_CHARGE"))
        .reduce((sum, t) => sum + (nightlyRate * Number(t.rate)) / 100, 0);

      const subtotal = nightlyRate;
      const total = nightlyRate + applicableTax;

      // Post room charge
      await db.folioItem.create({
        data: {
          folioId: primaryFolio.id,
          type: "ROOM_CHARGE",
          description: `Room charge — ${format(businessDate)} (${rr.room?.number ?? "Unassigned"})`,
          qty: 1,
          unitPrice: nightlyRate,
          taxAmount: applicableTax,
          subtotal,
          total,
          isNightAuditPosted: true,
          nightAuditDate: businessDate,
        },
      });

      roomChargesPosted++;
      roomRevenue += nightlyRate;
    }
  }

  // Step 4: Get all revenue for today
  const todayFolioItems = await db.folioItem.findMany({
    where: {
      folio: { resortId, status: { not: "VOIDED" } },
      postedAt: { gte: start, lte: end },
      isVoided: false,
      total: { gt: 0 },
    },
    include: { folio: true },
  });

  const fbRevenue = todayFolioItems
    .filter((i) => i.type === "FB_CHARGE")
    .reduce((s, i) => s + Number(i.total), 0);

  const totalRevenue = roomRevenue + fbRevenue;

  // Step 5: Calculate occupancy KPIs
  const totalRoomsCount = await db.room.count({ where: { resortId } });
  const occupiedRoomsCount = await db.room.count({
    where: { resortId, status: "OCCUPIED" },
  });

  const occupancyRate = totalRoomsCount > 0
    ? (occupiedRoomsCount / totalRoomsCount) * 100
    : 0;

  const adr = occupiedRoomsCount > 0 ? roomRevenue / occupiedRoomsCount : 0;
  const revPAR = totalRoomsCount > 0 ? roomRevenue / totalRoomsCount : 0;

  // Step 6: Generate stayover HK tasks for tomorrow
  const tomorrow = new Date(businessDate);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const stayingReservations = await db.reservation.findMany({
    where: {
      resortId,
      status: "CHECKED_IN",
      reservationRooms: {
        some: {
          checkInDate: { lte: start },
          checkOutDate: { gte: tomorrow },
          roomId: { not: null },
        },
      },
    },
    include: {
      reservationRooms: {
        where: { roomId: { not: null } },
        select: { roomId: true },
      },
    },
  });

  for (const res of stayingReservations) {
    for (const rr of res.reservationRooms) {
      if (!rr.roomId) continue;
      await db.housekeepingTask.create({
        data: {
          resortId,
          roomId: rr.roomId,
          type: "STAYOVER_CLEAN",
          status: "PENDING",
          scheduledDate: tomorrow,
          notes: "Auto-generated by night audit",
        },
      });
    }
  }

  return {
    roomChargesPosted,
    roomRevenue,
    fbRevenue,
    totalRevenue,
    occupiedRooms: occupiedRoomsCount,
    totalRooms: totalRoomsCount,
    occupancyRate,
    adr,
    revPAR,
    noShows,
  };
}

// Simple date formatter for descriptions
function format(date: Date): string {
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
