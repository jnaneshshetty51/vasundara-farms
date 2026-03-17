import { createTRPCRouter, staffProcedure } from "@/server/api/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";

export const frontDeskRouter = createTRPCRouter({
  // ─── Concierge Requests ────────────────────────────────────────

  getConciergeRequests: staffProcedure
    .input(z.object({ status: z.string().optional() }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.db.conciergeRequest.findMany({
        where: {
          resortId: ctx.resortId,
          ...(input?.status ? { status: input.status } : {}),
        },
        orderBy: { createdAt: "desc" },
      });
    }),

  createConciergeRequest: staffProcedure
    .input(
      z.object({
        roomNumber: z.string().optional(),
        guestId: z.string().optional(),
        category: z.string().min(1),
        description: z.string().min(1),
        scheduledAt: z.coerce.date().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.conciergeRequest.create({
        data: {
          resortId: ctx.resortId!,
          roomNumber: input.roomNumber,
          guestId: input.guestId,
          category: input.category,
          description: input.description,
          scheduledAt: input.scheduledAt,
          status: "PENDING",
        },
      });
    }),

  updateConciergeRequest: staffProcedure
    .input(
      z.object({
        id: z.string(),
        status: z.string(),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const req = await ctx.db.conciergeRequest.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
      });
      if (!req) throw new TRPCError({ code: "NOT_FOUND", message: "Request not found" });
      return ctx.db.conciergeRequest.update({
        where: { id: input.id },
        data: {
          status: input.status,
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
          ...(input.status === "COMPLETED" ? { completedAt: new Date() } : {}),
        },
      });
    }),

  // ─── Wake-Up Calls ─────────────────────────────────────────────

  getWakeUpCalls: staffProcedure
    .input(z.object({ date: z.coerce.date().optional() }).optional())
    .query(async ({ ctx, input }) => {
      const date = input?.date ?? new Date();
      const start = new Date(date); start.setHours(0, 0, 0, 0);
      const end = new Date(date); end.setHours(23, 59, 59, 999);
      return ctx.db.wakeUpCall.findMany({
        where: { resortId: ctx.resortId, scheduledAt: { gte: start, lte: end } },
        include: {
          reservation: {
            include: { guest: { select: { firstName: true, lastName: true } } },
          },
        },
        orderBy: { scheduledAt: "asc" },
      });
    }),

  createWakeUpCall: staffProcedure
    .input(
      z.object({
        reservationId: z.string(),
        roomNumber: z.string(),
        scheduledAt: z.coerce.date(),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const reservation = await ctx.db.reservation.findFirst({
        where: { id: input.reservationId, resortId: ctx.resortId },
      });
      if (!reservation) throw new TRPCError({ code: "NOT_FOUND", message: "Reservation not found" });
      return ctx.db.wakeUpCall.create({
        data: {
          resortId: ctx.resortId!,
          reservationId: input.reservationId,
          roomNumber: input.roomNumber,
          scheduledAt: input.scheduledAt,
          notes: input.notes,
        },
      });
    }),

  completeWakeUpCall: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const call = await ctx.db.wakeUpCall.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
      });
      if (!call) throw new TRPCError({ code: "NOT_FOUND", message: "Wake-up call not found" });
      return ctx.db.wakeUpCall.update({
        where: { id: input.id },
        data: { isCompleted: true, completedAt: new Date() },
      });
    }),

  // ─── Lost & Found ──────────────────────────────────────────────

  getLostAndFound: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.lostAndFound.findMany({
      where: { resortId: ctx.resortId },
      orderBy: { createdAt: "desc" },
    });
  }),

  createLostFound: staffProcedure
    .input(
      z.object({
        itemName: z.string().min(1),
        description: z.string().optional(),
        foundLocation: z.string().optional(),
        foundBy: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.lostAndFound.create({
        data: {
          resortId: ctx.resortId!,
          itemName: input.itemName,
          description: input.description,
          foundLocation: input.foundLocation,
          foundBy: input.foundBy,
          foundAt: new Date(),
        },
      });
    }),

  claimLostFound: staffProcedure
    .input(
      z.object({
        id: z.string(),
        guestName: z.string().min(1),
        claimNotes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const item = await ctx.db.lostAndFound.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
      });
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Item not found" });
      if (item.isClaimed) throw new TRPCError({ code: "BAD_REQUEST", message: "Already claimed" });
      return ctx.db.lostAndFound.update({
        where: { id: input.id },
        data: { isClaimed: true, claimedAt: new Date(), guestName: input.guestName, claimNotes: input.claimNotes },
      });
    }),

  // ─── Shift Handover ────────────────────────────────────────────

  createShiftHandover: staffProcedure
    .input(
      z.object({
        shift: z.string().min(1),
        notes: z.string().optional(),
        pendingItems: z.array(z.string()).optional(),
        cashFloat: z.number().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.staffId) throw new TRPCError({ code: "UNAUTHORIZED" });
      return ctx.db.shiftHandover.create({
        data: {
          resortId: ctx.resortId!,
          staffId: ctx.staffId,
          shift: input.shift,
          date: new Date(),
          notes: input.notes,
          pendingItems: input.pendingItems ?? [],
          cashFloat: input.cashFloat ?? 0,
        },
      });
    }),

  getShiftHandovers: staffProcedure
    .input(z.object({ limit: z.number().default(20) }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.db.shiftHandover.findMany({
        where: { resortId: ctx.resortId },
        include: {
          staff: { include: { user: { select: { firstName: true, lastName: true } } } },
        },
        orderBy: { createdAt: "desc" },
        take: input?.limit ?? 20,
      });
    }),
});
