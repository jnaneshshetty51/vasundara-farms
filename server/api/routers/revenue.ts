import { z } from "zod";
import { createTRPCRouter, staffProcedure } from "@/server/api/trpc";

// ─── Indian resort seasonality weights (higher = more demand) ─────────────────
const SEASON_WEIGHT: Record<number, number> = {
  1: 1.25, 2: 1.20, 3: 1.10,  // Jan-Mar: peak
  4: 0.85, 5: 0.70, 6: 0.60,  // Apr-Jun: shoulder/offpeak
  7: 0.60, 8: 0.60, 9: 0.75,  // Jul-Sep: monsoon
  10: 0.90, 11: 1.15, 12: 1.30, // Oct-Dec: rising peak
};

function addDays(d: Date, n: number) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

function startOfDay(d: Date) {
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}

function dateRange(from: Date, to: Date): Date[] {
  const dates: Date[] = [];
  let cur = startOfDay(from);
  const end = startOfDay(to);
  while (cur <= end) {
    dates.push(new Date(cur));
    cur = addDays(cur, 1);
  }
  return dates;
}

export const revenueRouter = createTRPCRouter({

  // ─── Dashboard ──────────────────────────────────────────────────────────────
  getDashboard: staffProcedure
    .input(z.object({ from: z.coerce.date(), to: z.coerce.date() }))
    .query(async ({ ctx, input }) => {
      const { from, to } = input;
      const msInYear = 365.25 * 24 * 3600 * 1000;
      const lyFrom = new Date(from.getTime() - msInYear);
      const lyTo   = new Date(to.getTime()   - msInYear);

      const [current, lastYear] = await Promise.all([
        ctx.db.nightAuditLog.findMany({
          where: { resortId: ctx.resortId!, businessDate: { gte: from, lte: to }, status: "COMPLETED" },
          select: { businessDate: true, occupancyRate: true, adr: true, revPAR: true, roomRevenue: true, totalRevenue: true, occupiedRooms: true, totalRooms: true },
          orderBy: { businessDate: "asc" },
        }),
        ctx.db.nightAuditLog.findMany({
          where: { resortId: ctx.resortId!, businessDate: { gte: lyFrom, lte: lyTo }, status: "COMPLETED" },
          select: { occupancyRate: true, adr: true, revPAR: true, roomRevenue: true, totalRevenue: true },
        }),
      ]);

      const avg = (arr: number[]) => arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 0;
      const sum = (arr: number[]) => arr.reduce((s, v) => s + v, 0);

      const curOcc  = avg(current.map(r => Number(r.occupancyRate)));
      const curADR  = avg(current.map(r => Number(r.adr)));
      const curRevP = avg(current.map(r => Number(r.revPAR)));
      const curRev  = sum(current.map(r => Number(r.roomRevenue)));

      const lyOcc   = avg(lastYear.map(r => Number(r.occupancyRate)));
      const lyADR   = avg(lastYear.map(r => Number(r.adr)));
      const lyRevP  = avg(lastYear.map(r => Number(r.revPAR)));
      const lyRev   = sum(lastYear.map(r => Number(r.roomRevenue)));

      const pct = (cur: number, prev: number) =>
        prev > 0 ? ((cur - prev) / prev) * 100 : null;

      // Live upcoming pickup
      const now = new Date();
      const [pickup7, pickup30] = await Promise.all([
        ctx.db.reservation.count({ where: { resortId: ctx.resortId!, checkInDate: { gte: now, lte: addDays(now, 7) }, status: { in: ["CONFIRMED", "CHECKED_IN"] } } }),
        ctx.db.reservation.count({ where: { resortId: ctx.resortId!, checkInDate: { gte: now, lte: addDays(now, 30) }, status: { in: ["CONFIRMED", "CHECKED_IN"] } } }),
      ]);

      return {
        current:  { occupancy: curOcc, adr: curADR, revPAR: curRevP, revenue: curRev },
        lastYear: { occupancy: lyOcc,  adr: lyADR,  revPAR: lyRevP,  revenue: lyRev },
        yoy: {
          occupancy: pct(curOcc, lyOcc),
          adr:       pct(curADR,  lyADR),
          revPAR:    pct(curRevP, lyRevP),
          revenue:   pct(curRev,  lyRev),
        },
        trend:    current.map(r => ({
          date:      r.businessDate.toISOString().slice(0, 10),
          occupancy: Number(r.occupancyRate),
          revPAR:    Number(r.revPAR),
          adr:       Number(r.adr),
          revenue:   Number(r.roomRevenue),
        })),
        pickup: { next7Days: pickup7, next30Days: pickup30 },
      };
    }),

  getRevParTrend: staffProcedure
    .input(z.object({ days: z.union([z.literal(30), z.literal(60), z.literal(90)]) }))
    .query(async ({ ctx, input }) => {
      const to   = new Date();
      const from = addDays(to, -input.days);
      const rows = await ctx.db.nightAuditLog.findMany({
        where: { resortId: ctx.resortId!, businessDate: { gte: from, lte: to }, status: "COMPLETED" },
        select: { businessDate: true, revPAR: true, occupancyRate: true, adr: true },
        orderBy: { businessDate: "asc" },
      });
      return rows.map(r => ({
        date:      r.businessDate.toISOString().slice(0, 10),
        revPAR:    Number(r.revPAR),
        occupancy: Number(r.occupancyRate),
        adr:       Number(r.adr),
      }));
    }),

  // ─── Competitor Rates ────────────────────────────────────────────────────────
  getCompetitorRates: staffProcedure
    .input(z.object({ from: z.coerce.date(), to: z.coerce.date(), competitorName: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.competitorRate.findMany({
        where: {
          resortId:       ctx.resortId!,
          date:           { gte: input.from, lte: input.to },
          competitorName: input.competitorName ? { contains: input.competitorName, mode: "insensitive" } : undefined,
        },
        orderBy: [{ date: "asc" }, { competitorName: "asc" }],
      });
    }),

  upsertCompetitorRate: staffProcedure
    .input(z.object({
      id:             z.string().optional(),
      competitorName: z.string().min(1),
      competitorUrl:  z.string().url().optional().or(z.literal("")),
      roomCategory:   z.string().optional(),
      date:           z.coerce.date(),
      rate:           z.number().positive(),
      mealPlan:       z.string().optional(),
      notes:          z.string().optional(),
      source:         z.enum(["MANUAL", "SCRAPER"]).default("MANUAL"),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      if (id) {
        return ctx.db.competitorRate.update({
          where: { id },
          data:  { ...data, competitorUrl: data.competitorUrl || null },
        });
      }
      return ctx.db.competitorRate.create({
        data: { ...data, competitorUrl: data.competitorUrl || null, resortId: ctx.resortId! },
      });
    }),

  deleteCompetitorRate: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(({ ctx, input }) =>
      ctx.db.competitorRate.delete({ where: { id: input.id, resortId: ctx.resortId! } })
    ),

  getCompetitorSummary: staffProcedure
    .input(z.object({ from: z.coerce.date(), to: z.coerce.date() }))
    .query(async ({ ctx, input }) => {
      const [competitors, rateEntries, roomTypes] = await Promise.all([
        ctx.db.competitorRate.findMany({
          where: { resortId: ctx.resortId!, date: { gte: input.from, lte: input.to } },
          orderBy: { date: "asc" },
        }),
        ctx.db.rateEntry.findMany({
          where: { ratePlan: { resortId: ctx.resortId!, isDefault: true }, startDate: { lte: input.to }, endDate: { gte: input.from } },
          include: { roomType: { select: { name: true, baseRate: true } } },
          orderBy: { startDate: "asc" },
        }),
        ctx.db.roomType.findMany({ where: { resortId: ctx.resortId!, isActive: true }, select: { id: true, name: true, baseRate: true } }),
      ]);

      const defaultRate = roomTypes[0]
        ? Number(roomTypes[0].baseRate)
        : 0;

      // Group competitors by date
      const byDate = new Map<string, number[]>();
      for (const c of competitors) {
        const k = c.date.toISOString().slice(0, 10);
        if (!byDate.has(k)) byDate.set(k, []);
        byDate.get(k)!.push(Number(c.rate));
      }

      return Array.from(byDate.entries()).map(([date, rates]) => {
        const compMin = Math.min(...rates);
        const compMax = Math.max(...rates);
        const compAvg = rates.reduce((s, v) => s + v, 0) / rates.length;
        // Find our rate for this date from RateEntry
        const d = new Date(date);
        const entry = rateEntries.find(e => e.startDate <= d && e.endDate >= d);
        const ourRate = entry ? Number(entry.singleRate) : defaultRate;
        const diff = ourRate - compAvg;
        const status = diff < -50 ? "UNDERCUT" : diff > 50 ? "PREMIUM" : "PARITY";
        return { date, ourRate, compMin, compMax, compAvg, status };
      });
    }),

  // ─── Dynamic Pricing ─────────────────────────────────────────────────────────
  getPricingSuggestions: staffProcedure
    .input(z.object({
      status: z.enum(["PENDING", "APPLIED", "DISMISSED"]).optional(),
      from:   z.coerce.date().optional(),
      to:     z.coerce.date().optional(),
    }))
    .query(({ ctx, input }) =>
      ctx.db.dynamicPricingSuggestion.findMany({
        where: {
          resortId: ctx.resortId!,
          status:   input.status,
          date:     { gte: input.from, lte: input.to },
        },
        include: { roomType: { select: { name: true } } },
        orderBy: [{ date: "asc" }, { roomTypeId: "asc" }],
      })
    ),

  generatePricingSuggestions: staffProcedure
    .input(z.object({ from: z.coerce.date(), to: z.coerce.date() }))
    .mutation(async ({ ctx, input }) => {
      const dates     = dateRange(input.from, input.to);
      const roomTypes = await ctx.db.roomType.findMany({
        where: { resortId: ctx.resortId!, isActive: true },
        select: { id: true, name: true, baseRate: true, _count: { select: { rooms: true } } },
      });

      // Get on-books reservations for window
      const reservations = await ctx.db.reservationRoom.findMany({
        where: {
          reservation: { resortId: ctx.resortId!, status: { in: ["CONFIRMED", "CHECKED_IN"] } },
          checkInDate: { lt: input.to },
          checkOutDate: { gt: input.from },
        },
        select: { checkInDate: true, checkOutDate: true, roomTypeId: true, ratePerNight: true },
      });

      // Competitor rates for window
      const competitors = await ctx.db.competitorRate.findMany({
        where: { resortId: ctx.resortId!, date: { gte: input.from, lte: input.to } },
        select: { date: true, rate: true },
      });
      const compByDate = new Map<string, number[]>();
      for (const c of competitors) {
        const k = c.date.toISOString().slice(0, 10);
        if (!compByDate.has(k)) compByDate.set(k, []);
        compByDate.get(k)!.push(Number(c.rate));
      }

      let generated = 0;
      for (const rt of roomTypes) {
        const totalRooms = rt._count.rooms;
        if (!totalRooms) continue;
        const baseRate = Number(rt.baseRate);

        for (const date of dates) {
          const dk = date.toISOString().slice(0, 10);
          // Count occupied rooms that day
          const occ = reservations.filter(r =>
            r.roomTypeId === rt.id && r.checkInDate <= date && r.checkOutDate > date
          ).length;
          const occPct = (occ / totalRooms) * 100;
          const isWeekend = [5, 6].includes(date.getDay()); // Fri=5, Sat=6

          let suggestedRate = baseRate;
          let reason = "";
          let confidence = 70;

          if (occPct > 80) {
            suggestedRate = baseRate * 1.15;
            reason = "HIGH_DEMAND";
            confidence = 88;
          } else if (occPct < 40) {
            suggestedRate = baseRate * 0.90;
            reason = "LOW_OCCUPANCY";
            confidence = 82;
          } else if (isWeekend) {
            suggestedRate = baseRate * 1.10;
            reason = "WEEKEND_BOOST";
            confidence = 75;
          }

          // Competitor undercut check
          const compRates = compByDate.get(dk);
          if (compRates?.length) {
            const compMin = Math.min(...compRates);
            if (compMin < baseRate * 0.85 && reason === "") {
              suggestedRate = baseRate * 0.92;
              reason = "COMPETITOR_UNDERCUT";
              confidence = 78;
            }
          }

          if (!reason) continue; // No suggestion needed

          const changePercent = ((suggestedRate - baseRate) / baseRate) * 100;

          await ctx.db.dynamicPricingSuggestion.upsert({
            where:  { resortId_roomTypeId_date: { resortId: ctx.resortId!, roomTypeId: rt.id, date } },
            update: { currentRate: baseRate, suggestedRate, changePercent, reason, confidence, status: "PENDING", generatedAt: new Date() },
            create: { resortId: ctx.resortId!, roomTypeId: rt.id, date, currentRate: baseRate, suggestedRate, changePercent, reason, confidence },
          });
          generated++;
        }
      }
      return { generated };
    }),

  applyPricingSuggestion: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const suggestion = await ctx.db.dynamicPricingSuggestion.findFirst({
        where: { id: input.id, resortId: ctx.resortId! },
      });
      if (!suggestion) throw new Error("Suggestion not found");

      // Find the default rate plan
      const defaultPlan = await ctx.db.ratePlan.findFirst({
        where: { resortId: ctx.resortId!, isDefault: true },
      });
      if (!defaultPlan) throw new Error("No default rate plan configured");

      // Upsert a RateEntry covering just that single date
      await ctx.db.rateEntry.upsert({
        where:  { ratePlanId_roomTypeId_startDate: { ratePlanId: defaultPlan.id, roomTypeId: suggestion.roomTypeId, startDate: suggestion.date } },
        update: { singleRate: suggestion.suggestedRate, doubleRate: suggestion.suggestedRate },
        create: {
          ratePlanId: defaultPlan.id,
          roomTypeId: suggestion.roomTypeId,
          startDate:  suggestion.date,
          endDate:    suggestion.date,
          singleRate: suggestion.suggestedRate,
          doubleRate: suggestion.suggestedRate,
        },
      });

      return ctx.db.dynamicPricingSuggestion.update({
        where: { id: input.id },
        data:  { status: "APPLIED", appliedAt: new Date(), appliedBy: ctx.staffId },
      });
    }),

  dismissPricingSuggestion: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(({ ctx, input }) =>
      ctx.db.dynamicPricingSuggestion.update({
        where: { id: input.id, resortId: ctx.resortId! },
        data:  { status: "DISMISSED" },
      })
    ),

  // ─── Demand Forecast ─────────────────────────────────────────────────────────
  getDemandForecast: staffProcedure
    .input(z.object({ from: z.coerce.date(), to: z.coerce.date() }))
    .query(({ ctx, input }) =>
      ctx.db.demandForecast.findMany({
        where:   { resortId: ctx.resortId!, date: { gte: input.from, lte: input.to } },
        orderBy: { date: "asc" },
      })
    ),

  generateForecast: staffProcedure
    .input(z.object({ days: z.union([z.literal(30), z.literal(60), z.literal(90)]) }))
    .mutation(async ({ ctx, input }) => {
      const now     = new Date();
      const to      = addDays(now, input.days);
      const dates   = dateRange(addDays(now, 1), to);
      const totalRooms = await ctx.db.room.count({ where: { resortId: ctx.resortId!, isActive: true } });
      if (!totalRooms) return { generated: 0 };

      // Historical: same dates LY from NightAuditLog
      const msInYear = 365.25 * 24 * 3600 * 1000;
      const lyFrom = new Date(dates[0]!.getTime() - msInYear);
      const lyTo   = new Date(dates[dates.length - 1]!.getTime() - msInYear);
      const historical = await ctx.db.nightAuditLog.findMany({
        where:  { resortId: ctx.resortId!, businessDate: { gte: lyFrom, lte: lyTo }, status: "COMPLETED" },
        select: { businessDate: true, occupancyRate: true, adr: true, revPAR: true },
      });
      const histMap = new Map(historical.map(h => [h.businessDate.toISOString().slice(0, 10), h]));

      // On-books: confirmed reservations overlapping future window
      const onBooks = await ctx.db.reservationRoom.findMany({
        where: {
          reservation: { resortId: ctx.resortId!, status: { in: ["CONFIRMED", "CHECKED_IN", "INQUIRY"] } },
          checkInDate:  { lt: to },
          checkOutDate: { gt: now },
        },
        select: { checkInDate: true, checkOutDate: true, ratePerNight: true },
      });

      let generated = 0;
      for (const date of dates) {
        // Skip manual overrides
        const existing = await ctx.db.demandForecast.findUnique({
          where: { resortId_date: { resortId: ctx.resortId!, date } },
        });
        if (existing?.isManualOverride) continue;

        const dk = date.toISOString().slice(0, 10);
        const lyDk = new Date(date.getTime() - msInYear).toISOString().slice(0, 10);
        const hist = histMap.get(lyDk);

        // On-books occupancy for this date
        const onBooksCount = onBooks.filter(r => r.checkInDate <= date && r.checkOutDate > date).length;
        const onBooksPct = (onBooksCount / totalRooms) * 100;

        // Blend historical (40%) + on-books (60%)
        const histOcc = hist ? Number(hist.occupancyRate) : 60;
        const month = date.getMonth() + 1;
        const seasonWeight = SEASON_WEIGHT[month] ?? 1.0;
        const blended = Math.min(100, (histOcc * 0.4 + onBooksPct * 0.6) * seasonWeight);

        const histADR   = hist ? Number(hist.adr)    : null;
        const histRevP  = hist ? Number(hist.revPAR)  : null;
        const forecastedADR    = histADR   ? histADR   * seasonWeight : null;
        const forecastedRevPAR = histRevP  ? histRevP  * seasonWeight : null;
        const confidence = hist ? 75 : 55;

        await ctx.db.demandForecast.upsert({
          where:  { resortId_date: { resortId: ctx.resortId!, date } },
          update: { forecastedOccupancy: blended, forecastedADR, forecastedRevPAR, forecastedRoomNights: Math.round(totalRooms * blended / 100), confidence, generatedAt: new Date() },
          create: { resortId: ctx.resortId!, date, forecastedOccupancy: blended, forecastedADR, forecastedRevPAR, forecastedRoomNights: Math.round(totalRooms * blended / 100), confidence },
        });
        generated++;
      }
      return { generated };
    }),

  updateForecastEntry: staffProcedure
    .input(z.object({
      date:                z.coerce.date(),
      forecastedOccupancy: z.number().min(0).max(100),
      forecastedADR:       z.number().positive().optional(),
      forecastedRevPAR:    z.number().positive().optional(),
    }))
    .mutation(({ ctx, input }) =>
      ctx.db.demandForecast.upsert({
        where:  { resortId_date: { resortId: ctx.resortId!, date: input.date } },
        update: { forecastedOccupancy: input.forecastedOccupancy, forecastedADR: input.forecastedADR ?? null, forecastedRevPAR: input.forecastedRevPAR ?? null, isManualOverride: true },
        create: { resortId: ctx.resortId!, date: input.date, forecastedOccupancy: input.forecastedOccupancy, forecastedADR: input.forecastedADR ?? null, forecastedRevPAR: input.forecastedRevPAR ?? null, isManualOverride: true },
      })
    ),

  // ─── Rate Strategy Calendar ───────────────────────────────────────────────────
  getRateStrategyCalendar: staffProcedure
    .input(z.object({ from: z.coerce.date(), to: z.coerce.date(), roomTypeId: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      const [roomTypes, rateEntries] = await Promise.all([
        ctx.db.roomType.findMany({
          where:   { resortId: ctx.resortId!, isActive: true, ...(input.roomTypeId ? { id: input.roomTypeId } : {}) },
          select:  { id: true, name: true, baseRate: true },
          orderBy: { name: "asc" },
        }),
        ctx.db.rateEntry.findMany({
          where: {
            ratePlan: { resortId: ctx.resortId! },
            startDate: { lte: input.to },
            endDate:   { gte: input.from },
            ...(input.roomTypeId ? { roomTypeId: input.roomTypeId } : {}),
          },
          include: { ratePlan: { select: { name: true, isDefault: true } } },
          orderBy: { startDate: "asc" },
        }),
      ]);
      return { roomTypes, rateEntries };
    }),

  bulkUpdateRates: staffProcedure
    .input(z.object({
      roomTypeId:  z.string(),
      ratePlanId:  z.string(),
      from:        z.coerce.date(),
      to:          z.coerce.date(),
      singleRate:  z.number().positive(),
      doubleRate:  z.number().positive(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Validate ratePlan belongs to this resort
      const plan = await ctx.db.ratePlan.findFirst({ where: { id: input.ratePlanId, resortId: ctx.resortId! } });
      if (!plan) throw new Error("Rate plan not found");

      return ctx.db.rateEntry.upsert({
        where:  { ratePlanId_roomTypeId_startDate: { ratePlanId: input.ratePlanId, roomTypeId: input.roomTypeId, startDate: input.from } },
        update: { endDate: input.to, singleRate: input.singleRate, doubleRate: input.doubleRate },
        create: { ratePlanId: input.ratePlanId, roomTypeId: input.roomTypeId, startDate: input.from, endDate: input.to, singleRate: input.singleRate, doubleRate: input.doubleRate },
      });
    }),

  // ─── Pickup Report ────────────────────────────────────────────────────────────
  getPickupReport: staffProcedure
    .input(z.object({
      windowDays:  z.union([z.literal(7), z.literal(14), z.literal(30)]),
      targetFrom:  z.coerce.date(),
      targetTo:    z.coerce.date(),
    }))
    .query(async ({ ctx, input }) => {
      const { windowDays, targetFrom, targetTo } = input;
      const now        = new Date();
      const windowFrom = addDays(now, -windowDays);
      const msInYear   = 365.25 * 24 * 3600 * 1000;
      const lyTargetFrom = new Date(targetFrom.getTime() - msInYear);
      const lyTargetTo   = new Date(targetTo.getTime()   - msInYear);
      const lyWindowFrom = new Date(windowFrom.getTime()  - msInYear);
      const lyWindowTo   = new Date(now.getTime()          - msInYear);

      const [thisYear, lastYear] = await Promise.all([
        ctx.db.reservation.findMany({
          where: {
            resortId:    ctx.resortId!,
            createdAt:   { gte: windowFrom, lte: now },
            checkInDate: { gte: targetFrom, lte: targetTo },
            status:      { in: ["CONFIRMED", "CHECKED_IN", "CHECKED_OUT"] },
          },
          select: { createdAt: true, totalAmount: true, nights: true },
        }),
        ctx.db.reservation.findMany({
          where: {
            resortId:    ctx.resortId!,
            createdAt:   { gte: lyWindowFrom, lte: lyWindowTo },
            checkInDate: { gte: lyTargetFrom, lte: lyTargetTo },
            status:      { in: ["CONFIRMED", "CHECKED_IN", "CHECKED_OUT"] },
          },
          select: { createdAt: true, totalAmount: true, nights: true },
        }),
      ]);

      const summarize = (arr: { totalAmount: unknown; nights: number }[]) => ({
        bookings:   arr.length,
        revenue:    arr.reduce((s, r) => s + Number(r.totalAmount), 0),
        roomNights: arr.reduce((s, r) => s + (r.nights ?? 0), 0),
      });

      const ty = summarize(thisYear);
      const ly = summarize(lastYear);
      const pct = (a: number, b: number) => b > 0 ? ((a - b) / b) * 100 : null;

      // Daily breakdown for chart (grouped by createdAt date)
      const daily = dateRange(windowFrom, now).map(date => {
        const dk = date.toISOString().slice(0, 10);
        const tyDay = thisYear.filter(r => r.createdAt.toISOString().slice(0, 10) === dk);
        const lyDate = new Date(date.getTime() - msInYear);
        const lyDk = lyDate.toISOString().slice(0, 10);
        const lyDay = lastYear.filter(r => r.createdAt.toISOString().slice(0, 10) === lyDk);
        return {
          date: dk,
          thisYear: tyDay.length,
          lastYear: lyDay.length,
          revenueThisYear: tyDay.reduce((s, r) => s + Number(r.totalAmount), 0),
        };
      });

      return {
        thisYear: ty,
        lastYear: ly,
        variance: { bookings: pct(ty.bookings, ly.bookings), revenue: pct(ty.revenue, ly.revenue), roomNights: pct(ty.roomNights, ly.roomNights) },
        daily,
      };
    }),

  // ─── Pace Report ─────────────────────────────────────────────────────────────
  getPaceReport: staffProcedure
    .input(z.object({ targetFrom: z.coerce.date(), targetTo: z.coerce.date() }))
    .query(async ({ ctx, input }) => {
      const msInYear = 365.25 * 24 * 3600 * 1000;
      const lyFrom   = new Date(input.targetFrom.getTime() - msInYear);
      const lyTo     = new Date(input.targetTo.getTime()   - msInYear);

      const [thisYear, lastYear] = await Promise.all([
        ctx.db.reservation.findMany({
          where: { resortId: ctx.resortId!, checkInDate: { gte: input.targetFrom, lte: input.targetTo }, status: { in: ["CONFIRMED", "CHECKED_IN", "CHECKED_OUT"] } },
          select: { createdAt: true, checkInDate: true, totalAmount: true },
        }),
        ctx.db.reservation.findMany({
          where: { resortId: ctx.resortId!, checkInDate: { gte: lyFrom, lte: lyTo }, status: { in: ["CONFIRMED", "CHECKED_IN", "CHECKED_OUT"] } },
          select: { createdAt: true, checkInDate: true, totalAmount: true },
        }),
      ]);

      const toBucket = (days: number) => {
        if (days <= 7)  return "0-7d";
        if (days <= 14) return "8-14d";
        if (days <= 30) return "15-30d";
        if (days <= 60) return "31-60d";
        if (days <= 90) return "61-90d";
        return "90d+";
      };
      const BUCKETS = ["0-7d", "8-14d", "15-30d", "31-60d", "61-90d", "90d+"];

      const bucketsThis: Record<string, { count: number; revenue: number }> = {};
      const bucketsLast: Record<string, { count: number; revenue: number }> = {};
      for (const b of BUCKETS) { bucketsThis[b] = { count: 0, revenue: 0 }; bucketsLast[b] = { count: 0, revenue: 0 }; }

      for (const r of thisYear) {
        const days = Math.max(0, Math.round((r.checkInDate.getTime() - r.createdAt.getTime()) / 86_400_000));
        const b = toBucket(days);
        bucketsThis[b]!.count++;
        bucketsThis[b]!.revenue += Number(r.totalAmount);
      }
      for (const r of lastYear) {
        const days = Math.max(0, Math.round((r.checkInDate.getTime() - r.createdAt.getTime()) / 86_400_000));
        const b = toBucket(days);
        bucketsLast[b]!.count++;
        bucketsLast[b]!.revenue += Number(r.totalAmount);
      }

      const total = thisYear.length || 1;
      return BUCKETS.map(b => ({
        bucket:    b,
        thisYear:  bucketsThis[b]!.count,
        lastYear:  bucketsLast[b]!.count,
        revenue:   bucketsThis[b]!.revenue,
        sharePercent: (bucketsThis[b]!.count / total) * 100,
      }));
    }),

  // ─── Channel Contribution ──────────────────────────────────────────────────
  getChannelContribution: staffProcedure
    .input(z.object({ from: z.coerce.date(), to: z.coerce.date() }))
    .query(async ({ ctx, input }) => {
      const reservations = await ctx.db.reservation.findMany({
        where: {
          resortId:    ctx.resortId!,
          checkInDate: { gte: input.from, lte: input.to },
          status:      { in: ["CONFIRMED", "CHECKED_IN", "CHECKED_OUT"] },
        },
        select: {
          source:              true,
          totalAmount:         true,
          nights:              true,
          otaCommissionPercent: true,
          reservationRooms:    { select: { ratePerNight: true } },
        },
      });

      const bySource = new Map<string, { bookings: number; revenue: number; roomNights: number; commission: number; rates: number[] }>();
      for (const r of reservations) {
        const src = r.source ?? "OTHER";
        if (!bySource.has(src)) bySource.set(src, { bookings: 0, revenue: 0, roomNights: 0, commission: 0, rates: [] });
        const entry = bySource.get(src)!;
        entry.bookings++;
        entry.revenue    += Number(r.totalAmount);
        entry.roomNights += r.nights ?? 0;
        entry.commission += Number(r.totalAmount) * (Number(r.otaCommissionPercent ?? 0) / 100);
        entry.rates.push(...r.reservationRooms.map(rr => Number(rr.ratePerNight)));
      }

      const totalRevenue = Array.from(bySource.values()).reduce((s, v) => s + v.revenue, 0) || 1;
      return Array.from(bySource.entries()).map(([source, data]) => ({
        source,
        bookings:     data.bookings,
        roomNights:   data.roomNights,
        revenue:      data.revenue,
        avgADR:       data.rates.length ? data.rates.reduce((s, v) => s + v, 0) / data.rates.length : 0,
        sharePercent: (data.revenue / totalRevenue) * 100,
        otaCommission: data.commission,
      })).sort((a, b) => b.revenue - a.revenue);
    }),

  // ─── LOS Analysis ────────────────────────────────────────────────────────────
  getLosAnalysis: staffProcedure
    .input(z.object({ from: z.coerce.date(), to: z.coerce.date() }))
    .query(async ({ ctx, input }) => {
      const reservations = await ctx.db.reservation.findMany({
        where: {
          resortId:    ctx.resortId!,
          checkInDate: { gte: input.from, lte: input.to },
          status:      { in: ["CONFIRMED", "CHECKED_IN", "CHECKED_OUT"] },
        },
        select: { nights: true, totalAmount: true },
      });

      const BUCKETS = [
        { label: "1 night",   min: 1, max: 1 },
        { label: "2 nights",  min: 2, max: 2 },
        { label: "3-4 nights", min: 3, max: 4 },
        { label: "5-7 nights", min: 5, max: 7 },
        { label: "8+ nights",  min: 8, max: Infinity },
      ];

      const avgLos = reservations.length
        ? reservations.reduce((s, r) => s + (r.nights ?? 1), 0) / reservations.length
        : 0;

      const totalRevenue = reservations.reduce((s, r) => s + Number(r.totalAmount), 0) || 1;

      const distribution = BUCKETS.map(b => {
        const matching = reservations.filter(r => {
          const n = r.nights ?? 1;
          return n >= b.min && n <= b.max;
        });
        const rev = matching.reduce((s, r) => s + Number(r.totalAmount), 0);
        return {
          label:        b.label,
          count:        matching.length,
          revenue:      rev,
          avgRevenue:   matching.length ? rev / matching.length : 0,
          sharePercent: (matching.length / (reservations.length || 1)) * 100,
        };
      });

      // Generate text-based optimization suggestions
      const singleNight = distribution.find(d => d.label === "1 night");
      const longStay    = distribution.find(d => d.label === "8+ nights");
      const suggestions: string[] = [];
      if (singleNight && singleNight.sharePercent > 30 && singleNight.avgRevenue < totalRevenue / reservations.length * 0.8) {
        suggestions.push(`1-night stays represent ${singleNight.sharePercent.toFixed(0)}% of bookings but generate below-average revenue — consider MinLOS=2 on weekends and peak dates.`);
      }
      if (longStay && longStay.sharePercent < 5) {
        suggestions.push(`Long-stay bookings (8+ nights) are only ${longStay.sharePercent.toFixed(1)}% — consider weekly discount packages to attract extended stays.`);
      }
      if (avgLos < 2.5) {
        suggestions.push(`Average LOS of ${avgLos.toFixed(1)} nights is low. Review MinLOS restrictions on high-demand dates and promote multi-night packages.`);
      }

      return { avgLos, distribution, suggestions };
    }),
});
