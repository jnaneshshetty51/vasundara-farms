import { createTRPCRouter, staffProcedure } from "@/server/api/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";

export const ratePlanRouter = createTRPCRouter({
  list: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.ratePlan.findMany({
      where: { resortId: ctx.resortId },
      orderBy: { name: "asc" },
      include: {
        _count: { select: { rateEntries: true, reservationRooms: true } },
      },
    });
  }),

  getById: staffProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const plan = await ctx.db.ratePlan.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
        include: { rateEntries: { include: { roomType: { select: { id: true, name: true } } } } },
      });
      if (!plan) throw new TRPCError({ code: "NOT_FOUND", message: "Rate plan not found" });
      return plan;
    }),

  create: staffProcedure
    .input(z.object({
      name: z.string().min(1),
      code: z.string().optional(),
      type: z.enum(["ROOM_ONLY","BED_AND_BREAKFAST","HALF_BOARD","FULL_BOARD","ALL_INCLUSIVE"]),
      description: z.string().optional(),
      mealInclusions: z.array(z.string()).optional(),
      isActive: z.boolean().default(true),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.ratePlan.create({ data: { ...input, resortId: ctx.resortId } });
    }),

  update: staffProcedure
    .input(z.object({
      id: z.string(),
      name: z.string().optional(),
      description: z.string().optional(),
      mealInclusions: z.array(z.string()).optional(),
      isActive: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      return ctx.db.ratePlan.update({ where: { id }, data });
    }),

  // ─── Rate Entries (per room-type, per date range) ─────────────
  createRateEntry: staffProcedure
    .input(z.object({
      ratePlanId: z.string(),
      roomTypeId: z.string(),
      startDate: z.coerce.date(),
      endDate: z.coerce.date(),
      singleRate: z.number().min(0),
      doubleRate: z.number().min(0),
      daysOfWeek: z.array(z.enum([
        "MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY","SUNDAY",
      ])).default([
        "MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY","SUNDAY",
      ]),
    }))
    .mutation(async ({ ctx, input }) => {
      const plan = await ctx.db.ratePlan.findFirst({
        where: { id: input.ratePlanId, resortId: ctx.resortId },
      });
      if (!plan) throw new TRPCError({ code: "NOT_FOUND", message: "Rate plan not found" });
      return ctx.db.rateEntry.create({ data: input });
    }),

  updateRateEntry: staffProcedure
    .input(z.object({
      id: z.string(),
      startDate: z.coerce.date().optional(),
      endDate: z.coerce.date().optional(),
      singleRate: z.number().min(0).optional(),
      doubleRate: z.number().min(0).optional(),
      daysOfWeek: z.array(z.enum([
        "MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY","SUNDAY",
      ])).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      const entry = await ctx.db.rateEntry.findFirst({
        where: { id },
        include: { ratePlan: { select: { resortId: true } } },
      });
      if (!entry || entry.ratePlan.resortId !== ctx.resortId) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Rate entry not found" });
      }
      return ctx.db.rateEntry.update({ where: { id }, data });
    }),

  deleteRateEntry: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const entry = await ctx.db.rateEntry.findFirst({
        where: { id: input.id },
        include: { ratePlan: { select: { resortId: true } } },
      });
      if (!entry || entry.ratePlan.resortId !== ctx.resortId) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Rate entry not found" });
      }
      return ctx.db.rateEntry.delete({ where: { id: input.id } });
    }),
});
