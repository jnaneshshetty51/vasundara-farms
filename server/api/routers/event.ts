import { createTRPCRouter, staffProcedure } from "@/server/api/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";

export const eventRouter = createTRPCRouter({
  getVenues: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.eventVenue.findMany({
      where: { resortId: ctx.resortId, isActive: true },
      orderBy: { name: "asc" },
      include: { _count: { select: { bookings: true } } },
    });
  }),

  createVenue: staffProcedure
    .input(z.object({
      name: z.string().min(1),
      description: z.string().optional(),
      capacity: z.number().int().min(1),
      dailyRate: z.number().positive(),
      setupOptions: z.array(z.string()).default([]),
      amenities: z.array(z.string()).default([]),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.eventVenue.create({ data: { ...input, resortId: ctx.resortId } });
    }),

  getBookings: staffProcedure
    .input(z.object({
      status: z.enum(["INQUIRY","QUOTED","CONFIRMED","IN_PROGRESS","COMPLETED","CANCELLED"]).optional(),
      limit: z.number().int().default(50),
    }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.db.eventBooking.findMany({
        where: { resortId: ctx.resortId, ...(input?.status && { status: input.status }) },
        orderBy: { startDate: "asc" },
        take: input?.limit ?? 50,
        include: { venue: { select: { id: true, name: true, capacity: true } }, _count: { select: { billing: true } } },
      });
    }),

  getBookingById: staffProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const booking = await ctx.db.eventBooking.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
        include: { venue: true, billing: true },
      });
      if (!booking) throw new TRPCError({ code: "NOT_FOUND", message: "Booking not found" });
      return booking;
    }),

  createBooking: staffProcedure
    .input(z.object({
      venueId: z.string(),
      title: z.string().min(1),
      clientName: z.string().min(1),
      clientEmail: z.email().optional(),
      clientPhone: z.string().optional(),
      guestId: z.string().optional(),
      startDate: z.coerce.date(),
      endDate: z.coerce.date(),
      guestCount: z.number().int().min(1),
      setupType: z.string().optional(),
      fbPackage: z.string().optional(),
      avRequirements: z.string().optional(),
      specialReqs: z.string().optional(),
      quotedAmount: z.number().default(0),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.eventBooking.create({ data: { ...input, resortId: ctx.resortId }, include: { venue: true } });
    }),

  updateBookingStatus: staffProcedure
    .input(z.object({
      id: z.string(),
      status: z.enum(["INQUIRY","QUOTED","CONFIRMED","IN_PROGRESS","COMPLETED","CANCELLED"]),
      totalAmount: z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      return ctx.db.eventBooking.update({ where: { id }, data });
    }),

  addBillingItem: staffProcedure
    .input(z.object({
      eventBookingId: z.string(),
      description: z.string().min(1),
      category: z.string().min(1).default("GENERAL"),
      qty: z.number().int().min(1).default(1),
      unitPrice: z.number().positive(),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.eventBillingItem.create({
        data: { ...input, total: input.qty * input.unitPrice },
      });
    }),

  getDashboardStats: staffProcedure.query(async ({ ctx }) => {
    const [total, active, inquiry, confirmed] = await Promise.all([
      ctx.db.eventBooking.count({ where: { resortId: ctx.resortId } }),
      ctx.db.eventBooking.count({ where: { resortId: ctx.resortId, status: { in: ["CONFIRMED","IN_PROGRESS"] } } }),
      ctx.db.eventBooking.count({ where: { resortId: ctx.resortId, status: "INQUIRY" } }),
      ctx.db.eventBooking.count({ where: { resortId: ctx.resortId, status: "CONFIRMED" } }),
    ]);
    return { total, active, inquiry, confirmed };
  }),
});
