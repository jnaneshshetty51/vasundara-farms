import { createTRPCRouter, staffProcedure } from "@/server/api/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";

export const reviewRouter = createTRPCRouter({

  // ─── Staff procedures ─────────────────────────────────────────
  list: staffProcedure
    .input(z.object({
      hasResponse: z.boolean().optional(),
      minNps: z.number().optional(),
      limit: z.number().default(50),
    }).optional())
    .query(async ({ ctx, input }) => {
      const where: Record<string, unknown> = {
        resortId: ctx.resortId,
        respondedAt: { not: null },
      };
      if (input?.hasResponse !== undefined) {
        where.response = input.hasResponse ? { not: null } : null;
      }
      if (input?.minNps !== undefined) where.nps = { gte: input.minNps };
      return ctx.db.reviewRequest.findMany({
        where,
        orderBy: { respondedAt: "desc" },
        take: input?.limit ?? 50,
        include: {
          guest: { select: { firstName: true, lastName: true } },
          reservation: {
            include: {
              reservationRooms: { include: { roomType: { select: { name: true } } }, take: 1 },
            },
          },
        },
      });
    }),

  createRequest: staffProcedure
    .input(z.object({ reservationId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const res = await ctx.db.reservation.findFirst({
        where: { id: input.reservationId, resortId: ctx.resortId },
      });
      if (!res) throw new TRPCError({ code: "NOT_FOUND" });

      return ctx.db.reviewRequest.upsert({
        where: { reservationId: input.reservationId },
        create: {
          resortId:      ctx.resortId,
          reservationId: input.reservationId,
          guestId:       res.guestId,
        },
        update: { sentAt: new Date(), reminderSentAt: null },
      });
    }),

  sendReminder: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.reviewRequest.update({
        where: { id: input.id },
        data: { reminderSentAt: new Date() },
      });
    }),

  respond: staffProcedure
    .input(z.object({
      id: z.string(),
      response: z.string().min(1),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.reviewRequest.update({
        where: { id: input.id },
        data: { response: input.response, respondedBy: ctx.staffId },
      });
    }),

  getNpsStats: staffProcedure
    .input(z.object({
      from: z.coerce.date().optional(),
      to: z.coerce.date().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      const where: Record<string, unknown> = {
        resortId: ctx.resortId,
        nps: { not: null },
      };
      if (input?.from) (where.respondedAt as Record<string, unknown>) = { gte: input.from };
      if (input?.to)   (where.respondedAt as Record<string, unknown>) = { ...(where.respondedAt as object), lte: input.to };

      const reviews = await ctx.db.reviewRequest.findMany({
        where,
        select: { nps: true, rating: true, respondedAt: true },
      });

      const total   = reviews.length;
      const withNps = reviews.filter((r) => r.nps !== null);
      const avgNps  = withNps.length ? withNps.reduce((s, r) => s + (r.nps ?? 0), 0) / withNps.length : 0;
      const promoters  = withNps.filter((r) => (r.nps ?? 0) >= 9).length;
      const detractors = withNps.filter((r) => (r.nps ?? 0) <= 6).length;
      const npsScore   = withNps.length ? Math.round(((promoters - detractors) / withNps.length) * 100) : 0;

      const withRating = reviews.filter((r) => r.rating !== null);
      const avgRating  = withRating.length
        ? withRating.reduce((s, r) => s + Number(r.rating ?? 0), 0) / withRating.length
        : 0;

      // Distribution 0-10
      const dist: Record<number, number> = {};
      for (let i = 0; i <= 10; i++) dist[i] = 0;
      withNps.forEach((r) => { if (r.nps !== null) dist[r.nps] = (dist[r.nps] ?? 0) + 1; });

      return {
        total, avgNps: Math.round(avgNps * 10) / 10, npsScore,
        promoters, detractors, passives: withNps.length - promoters - detractors,
        avgRating: Math.round(avgRating * 10) / 10,
        distribution: Object.entries(dist).map(([score, count]) => ({ score: Number(score), count })),
      };
    }),

  getPending: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.reviewRequest.findMany({
      where: {
        resortId: ctx.resortId,
        respondedAt: null,
        reservation: { status: "CHECKED_OUT" },
      },
      include: {
        guest: { select: { firstName: true, lastName: true, email: true } },
        reservation: { select: { confirmationNo: true, checkedOutAt: true } },
      },
      orderBy: { sentAt: "desc" },
      take: 50,
    });
  }),

  // ─── Public: guest-facing submit review ──────────────────────
  getByToken: staffProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ ctx, input }) => {
      const req = await ctx.db.reviewRequest.findUnique({
        where: { token: input.token },
        include: {
          reservation: {
            include: {
              resort: { select: { name: true, logoUrl: true } },
              reservationRooms: { include: { roomType: { select: { name: true } } }, take: 1 },
            },
          },
        },
      });
      if (!req) throw new TRPCError({ code: "NOT_FOUND" });
      return req;
    }),

  submitReview: staffProcedure
    .input(z.object({
      token: z.string(),
      nps: z.number().int().min(0).max(10),
      rating: z.number().min(0).max(5).optional(),
      reviewTitle: z.string().optional(),
      reviewText: z.string().optional(),
      isPublic: z.boolean().default(false),
    }))
    .mutation(async ({ ctx, input }) => {
      const req = await ctx.db.reviewRequest.findUnique({ where: { token: input.token } });
      if (!req) throw new TRPCError({ code: "NOT_FOUND" });
      if (req.respondedAt) throw new TRPCError({ code: "BAD_REQUEST", message: "Already reviewed" });

      return ctx.db.reviewRequest.update({
        where: { token: input.token },
        data: {
          nps:         input.nps,
          rating:      input.rating,
          reviewTitle: input.reviewTitle ?? null,
          reviewText:  input.reviewText ?? null,
          isPublic:    input.isPublic,
          respondedAt: new Date(),
        },
      });
    }),
});
