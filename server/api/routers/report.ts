import { createTRPCRouter, staffProcedure } from "@/server/api/trpc";
import { z } from "zod";

export const reportRouter = createTRPCRouter({
  // ─── Occupancy report (last N days) ──────────────────────────
  getOccupancy: staffProcedure
    .input(
      z.object({
        from: z.coerce.date(),
        to: z.coerce.date(),
      })
    )
    .query(async ({ ctx, input }) => {
      const auditLogs = await ctx.db.nightAuditLog.findMany({
        where: {
          resortId: ctx.resortId,
          businessDate: { gte: input.from, lte: input.to },
          status: "COMPLETED",
        },
        orderBy: { businessDate: "asc" },
        select: {
          businessDate: true,
          occupancyRate: true,
          adr: true,
          revPAR: true,
          occupiedRooms: true,
          totalRooms: true,
          roomRevenue: true,
        },
      });

      return auditLogs.map((log) => ({
        date: log.businessDate,
        occupancyRate: Number(log.occupancyRate ?? 0),
        adr: Number(log.adr ?? 0),
        revPAR: Number(log.revPAR ?? 0),
        occupiedRooms: log.occupiedRooms ?? 0,
        totalRooms: log.totalRooms ?? 0,
        roomRevenue: Number(log.roomRevenue ?? 0),
      }));
    }),

  // ─── Revenue breakdown ────────────────────────────────────────
  getRevenue: staffProcedure
    .input(
      z.object({
        from: z.coerce.date(),
        to: z.coerce.date(),
        groupBy: z.enum(["day", "week", "month"]).default("day"),
      })
    )
    .query(async ({ ctx, input }) => {
      const auditLogs = await ctx.db.nightAuditLog.findMany({
        where: {
          resortId: ctx.resortId,
          businessDate: { gte: input.from, lte: input.to },
          status: "COMPLETED",
        },
        orderBy: { businessDate: "asc" },
        select: {
          businessDate: true,
          roomRevenue: true,
          fbRevenue: true,
          otherRevenue: true,
          totalRevenue: true,
        },
      });

      return auditLogs.map((log) => ({
        date: log.businessDate,
        roomRevenue: Number(log.roomRevenue ?? 0),
        fbRevenue: Number(log.fbRevenue ?? 0),
        otherRevenue: Number(log.otherRevenue ?? 0),
        totalRevenue: Number(log.totalRevenue ?? 0),
      }));
    }),

  // ─── Daily summary (single business day) ─────────────────────
  getDailySummary: staffProcedure
    .input(z.object({ date: z.coerce.date() }))
    .query(async ({ ctx, input }) => {
      const start = new Date(input.date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(input.date);
      end.setHours(23, 59, 59, 999);

      const [arrivals, departures, inHouse, payments, auditLog] = await Promise.all([
        ctx.db.reservation.count({
          where: {
            resortId: ctx.resortId,
            reservationRooms: { some: { checkInDate: { gte: start, lte: end } } },
          },
        }),
        ctx.db.reservation.count({
          where: {
            resortId: ctx.resortId,
            reservationRooms: { some: { checkOutDate: { gte: start, lte: end } } },
            status: { in: ["CHECKED_IN", "CHECKED_OUT"] },
          },
        }),
        ctx.db.reservation.count({
          where: { resortId: ctx.resortId, status: "CHECKED_IN" },
        }),
        ctx.db.payment.findMany({
          where: {
            paidAt: { gte: start, lte: end },
            folio: { resortId: ctx.resortId },
          },
          select: { method: true, amount: true },
        }),
        ctx.db.nightAuditLog.findFirst({
          where: { resortId: ctx.resortId, businessDate: { gte: start, lte: end }, status: "COMPLETED" },
        }),
      ]);

      const paymentsByMethod = payments.reduce((acc, p) => {
        acc[p.method] = (acc[p.method] ?? 0) + Number(p.amount);
        return acc;
      }, {} as Record<string, number>);

      const totalCollected = payments.reduce((s, p) => s + Number(p.amount), 0);

      return {
        arrivals,
        departures,
        inHouse,
        totalCollected,
        paymentsByMethod,
        auditLog: auditLog
          ? {
              totalRevenue: Number(auditLog.totalRevenue ?? 0),
              roomRevenue: Number(auditLog.roomRevenue ?? 0),
              fbRevenue: Number(auditLog.fbRevenue ?? 0),
              occupancyRate: Number(auditLog.occupancyRate ?? 0),
              adr: Number(auditLog.adr ?? 0),
              revPAR: Number(auditLog.revPAR ?? 0),
            }
          : null,
      };
    }),

  // ─── Guest statistics ─────────────────────────────────────────
  getGuestStats: staffProcedure.query(async ({ ctx }) => {
    const [total, vip, blacklisted, byNationality, byTier] = await Promise.all([
      ctx.db.guest.count({ where: { resortId: ctx.resortId } }),
      ctx.db.guest.count({ where: { resortId: ctx.resortId, isVIP: true } }),
      ctx.db.guest.count({ where: { resortId: ctx.resortId, isBlacklisted: true } }),
      ctx.db.guest.groupBy({
        by: ["nationality"],
        where: { resortId: ctx.resortId, nationality: { not: null } },
        _count: true,
        orderBy: { _count: { nationality: "desc" } },
        take: 10,
      }),
      ctx.db.guest.groupBy({
        by: ["loyaltyTier"],
        where: { resortId: ctx.resortId },
        _count: true,
      }),
    ]);

    return {
      total,
      vip,
      blacklisted,
      byNationality: byNationality.map((g) => ({ nationality: g.nationality ?? "Unknown", count: g._count })),
      byTier: byTier.map((g) => ({ tier: g.loyaltyTier, count: g._count })),
    };
  }),

  // ─── Reservation statistics ────────────────────────────────────
  getReservationStats: staffProcedure
    .input(z.object({ from: z.coerce.date(), to: z.coerce.date() }))
    .query(async ({ ctx, input }) => {
      const [byStatus, bySource] = await Promise.all([
        ctx.db.reservation.groupBy({
          by: ["status"],
          where: {
            resortId: ctx.resortId,
            createdAt: { gte: input.from, lte: input.to },
          },
          _count: true,
        }),
        ctx.db.reservation.groupBy({
          by: ["source"],
          where: {
            resortId: ctx.resortId,
            createdAt: { gte: input.from, lte: input.to },
          },
          _count: true,
          orderBy: { _count: { source: "desc" } },
        }),
      ]);

      return {
        byStatus: byStatus.map((r) => ({ status: r.status, count: r._count })),
        bySource: bySource.map((r) => ({ source: r.source, count: r._count })),
      };
    }),

  // ─── Housekeeping productivity ─────────────────────────────────
  getHousekeepingStats: staffProcedure
    .input(z.object({ from: z.coerce.date(), to: z.coerce.date() }))
    .query(async ({ ctx, input }) => {
      const [byStatus, byType, byStaff] = await Promise.all([
        ctx.db.housekeepingTask.groupBy({
          by: ["status"],
          where: { resortId: ctx.resortId, scheduledDate: { gte: input.from, lte: input.to } },
          _count: true,
        }),
        ctx.db.housekeepingTask.groupBy({
          by: ["type"],
          where: { resortId: ctx.resortId, scheduledDate: { gte: input.from, lte: input.to } },
          _count: true,
        }),
        ctx.db.housekeepingTask.groupBy({
          by: ["assignedToId"],
          where: {
            resortId: ctx.resortId,
            scheduledDate: { gte: input.from, lte: input.to },
            assignedToId: { not: null },
          },
          _count: true,
          orderBy: { _count: { assignedToId: "desc" } },
          take: 10,
        }),
      ]);

      const staffIds = byStaff.map((s) => s.assignedToId).filter(Boolean) as string[];
      const staffMembers = staffIds.length
        ? await ctx.db.staff.findMany({
            where: { id: { in: staffIds } },
            include: { user: { select: { firstName: true, lastName: true } } },
          })
        : [];

      return {
        byStatus: byStatus.map((s) => ({ status: s.status, count: s._count })),
        byType: byType.map((t) => ({ type: t.type, count: t._count })),
        byStaff: byStaff.map((s) => {
          const member = staffMembers.find((m) => m.id === s.assignedToId);
          return {
            staffId: s.assignedToId,
            staffName: member
              ? `${member.user.firstName} ${member.user.lastName}`
              : "Unknown",
            count: s._count,
          };
        }),
      };
    }),

  // ─── Inventory consumption ─────────────────────────────────────
  getInventoryStats: staffProcedure
    .input(z.object({ from: z.coerce.date(), to: z.coerce.date() }))
    .query(async ({ ctx, input }) => {
      const [adjustments, lowStock, totalItems] = await Promise.all([
        ctx.db.stockAdjustment.findMany({
          where: {
            adjustedAt: { gte: input.from, lte: input.to },
            inventoryItem: { resortId: ctx.resortId },
          },
          include: { inventoryItem: { select: { name: true, unit: true } } },
          orderBy: { adjustedAt: "desc" },
          take: 100,
        }),
        ctx.db.inventoryItem.findMany({
          where: { resortId: ctx.resortId, isActive: true },
          select: { id: true, name: true, currentStock: true, reorderLevel: true, unit: true },
        }),
        ctx.db.inventoryItem.count({ where: { resortId: ctx.resortId, isActive: true } }),
      ]);

      const lowStockItems = lowStock.filter(
        (i) => Number(i.reorderLevel) > 0 && Number(i.currentStock) <= Number(i.reorderLevel)
      );

      const consumptionByItem = adjustments
        .filter((a) => Number(a.quantity) < 0)
        .reduce((acc, a) => {
          const key = a.inventoryItemId;
          if (!acc[key]) {
            acc[key] = { name: a.inventoryItem.name, unit: a.inventoryItem.unit, consumed: 0 };
          }
          acc[key].consumed += Math.abs(Number(a.quantity));
          return acc;
        }, {} as Record<string, { name: string; unit: string; consumed: number }>);

      return {
        totalItems,
        lowStockCount: lowStockItems.length,
        lowStockItems: lowStockItems.slice(0, 10).map((i) => ({
          id: i.id,
          name: i.name,
          currentStock: Number(i.currentStock),
          reorderLevel: Number(i.reorderLevel),
          unit: i.unit,
        })),
        topConsumption: Object.values(consumptionByItem)
          .sort((a, b) => b.consumed - a.consumed)
          .slice(0, 10),
      };
    }),

  // ─── Aging receivables ─────────────────────────────────────────
  getAgingReceivables: staffProcedure.query(async ({ ctx }) => {
    const folios = await ctx.db.folio.findMany({
      where: { resortId: ctx.resortId, status: "OPEN" },
      include: {
        reservation: {
          include: {
            guest: { select: { firstName: true, lastName: true } },
          },
        },
        items: { where: { isVoided: false } },
        payments: true,
      },
    });

    const now = new Date();

    const receivables = folios
      .map((f) => {
        const charged = f.items.reduce((s, i) => s + Number(i.total), 0);
        const paid = f.payments.reduce((s, p) => s + Number(p.amount), 0);
        const balance = charged - paid;
        if (balance <= 0) return null;

        const daysOpen = Math.floor(
          (now.getTime() - new Date(f.createdAt).getTime()) / 86_400_000
        );
        const guestName = f.reservation?.guest
          ? `${f.reservation.guest.firstName} ${f.reservation.guest.lastName}`
          : "—";

        return {
          folioId: f.id,
          reservationId: f.reservationId,
          guestName,
          balance: Math.round(balance * 100) / 100,
          daysOpen,
          bucket:
            daysOpen <= 30
              ? "0-30"
              : daysOpen <= 60
              ? "31-60"
              : daysOpen <= 90
              ? "61-90"
              : "90+",
        };
      })
      .filter(Boolean) as {
      folioId: string;
      reservationId: string | null;
      guestName: string;
      balance: number;
      daysOpen: number;
      bucket: string;
    }[];

    const buckets = ["0-30", "31-60", "61-90", "90+"];
    const summary = buckets.map((b) => ({
      bucket: b,
      count: receivables.filter((r) => r.bucket === b).length,
      total: receivables
        .filter((r) => r.bucket === b)
        .reduce((s, r) => s + r.balance, 0),
    }));

    return { receivables, summary, grandTotal: receivables.reduce((s, r) => s + r.balance, 0) };
  }),

  // ─── 60-day occupancy forecast ────────────────────────────────
  getForecast: staffProcedure.query(async ({ ctx }) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const end = new Date(today);
    end.setDate(end.getDate() + 60);

    const [totalRooms, reservationRooms] = await Promise.all([
      ctx.db.room.count({ where: { resortId: ctx.resortId, isActive: true } }),
      ctx.db.reservationRoom.findMany({
        where: {
          reservation: {
            resortId: ctx.resortId,
            status: { in: ["CONFIRMED", "CHECKED_IN"] },
          },
          checkInDate: { lte: end },
          checkOutDate: { gte: today },
        },
        select: { checkInDate: true, checkOutDate: true },
      }),
    ]);

    const days: { date: string; occupiedRooms: number; occupancyRate: number }[] = [];

    for (let i = 0; i < 60; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      const nextD = new Date(d);
      nextD.setDate(nextD.getDate() + 1);

      const occupied = reservationRooms.filter(
        (r) => new Date(r.checkInDate) < nextD && new Date(r.checkOutDate) > d
      ).length;

      days.push({
        date: d.toISOString().split("T")[0],
        occupiedRooms: occupied,
        occupancyRate: totalRooms > 0 ? Math.round((occupied / totalRooms) * 100) : 0,
      });
    }

    return { days, totalRooms };
  }),
});
