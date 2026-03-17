import { z } from "zod";
import { createTRPCRouter, protectedProcedure, staffProcedure, createPermissionProcedure } from "@/server/api/trpc";
import { TRPCError } from "@trpc/server";

const createResortSchema = z.object({
  name: z.string().min(2),
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/, "Slug can only contain lowercase letters, numbers, and hyphens"),
  description: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  country: z.string().default("India"),
  postalCode: z.string().optional(),
  phone: z.string().optional(),
  email: z.email().optional(),
  timezone: z.string().default("Asia/Kolkata"),
  currency: z.string().default("INR"),
  currencySymbol: z.string().default("₹"),
  checkInTime: z.string().default("14:00"),
  checkOutTime: z.string().default("11:00"),
});

export const resortRouter = createTRPCRouter({
  create: protectedProcedure
    .input(createResortSchema)
    .mutation(async ({ ctx, input }) => {
      const clerkId = ctx.userId;
      if (!clerkId) throw new TRPCError({ code: "UNAUTHORIZED" });

      // Auto-create user if not yet synced by webhook (common in local dev)
      const clerkUser = await import("@clerk/nextjs/server").then((m) =>
        m.currentUser()
      );
      const user = await ctx.db.user.upsert({
        where: { clerkId },
        update: {},
        create: {
          clerkId,
          email: clerkUser?.emailAddresses[0]?.emailAddress ?? "",
          firstName: clerkUser?.firstName ?? undefined,
          lastName: clerkUser?.lastName ?? undefined,
          imageUrl: clerkUser?.imageUrl ?? undefined,
        },
      });

      const existing = await ctx.db.resort.findUnique({ where: { slug: input.slug } });
      if (existing) throw new TRPCError({ code: "CONFLICT", message: "Slug already taken" });

      const resort = await ctx.db.resort.create({
        data: {
          ...input,
          staff: {
            create: {
              userId: user.id,
              role: "RESORT_MANAGER",
              jobTitle: "Resort Manager",
            },
          },
        },
        include: { staff: true },
      });

      // Create default cancellation policy
      await ctx.db.cancellationPolicy.create({
        data: {
          resortId: resort.id,
          name: "Standard Policy",
          type: "MODERATE",
          description: "Default cancellation policy",
          refundSlabs: [
            { daysBeforeArrival: 7, refundPercent: 100 },
            { daysBeforeArrival: 3, refundPercent: 50 },
            { daysBeforeArrival: 0, refundPercent: 0 },
          ],
          isDefault: true,
        },
      });

      return resort;
    }),


  // Used by the mobile app: returns every resort the signed-in user is staff at
  getMyResorts: protectedProcedure.query(async ({ ctx }) => {
    const user = await ctx.db.user.findUnique({ where: { clerkId: ctx.userId } });
    if (!user) return [];
    return ctx.db.staff.findMany({
      where: { userId: user.id, isActive: true },
      include: {
        resort: { select: { id: true, name: true, slug: true, currency: true, checkInTime: true, checkOutTime: true } },
      },
      orderBy: { resort: { name: "asc" } },
    });
  }),

  getBySlug: staffProcedure
    .input(z.object({ slug: z.string() }))
    .query(async ({ ctx, input }) => {
      const resort = await ctx.db.resort.findUnique({
        where: { slug: input.slug },
        include: {
          _count: {
            select: {
              rooms: true,
              reservations: true,
              guests: true,
              staff: true,
            },
          },
        },
      });
      if (!resort) throw new TRPCError({ code: "NOT_FOUND" });
      return resort;
    }),

  update: createPermissionProcedure("settings", "edit")
    .input(z.object({
      name: z.string().min(2).optional(),
      description: z.string().optional(),
      address: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      country: z.string().optional(),
      postalCode: z.string().optional(),
      phone: z.string().optional(),
      email: z.email().optional(),
      website: z.url().optional(),
      timezone: z.string().optional(),
      currency: z.string().optional(),
      currencySymbol: z.string().optional(),
      checkInTime: z.string().optional(),
      checkOutTime: z.string().optional(),
      nightAuditTime: z.string().optional(),
      loyaltyEnabled: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.resort.update({
        where: { id: ctx.resortId! },
        data: input,
      });
    }),

  getDashboardStats: staffProcedure.query(async ({ ctx }) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [
      totalRooms,
      occupiedRooms,
      todayArrivals,
      todayDepartures,
      openWorkOrders,
      pendingHKTasks,
      lastAudit,
    ] = await Promise.all([
      ctx.db.room.count({ where: { resortId: ctx.resortId!, isActive: true, status: { not: "OUT_OF_ORDER" } } }),
      ctx.db.room.count({ where: { resortId: ctx.resortId!, status: "OCCUPIED" } }),
      ctx.db.reservation.count({
        where: { resortId: ctx.resortId!, checkInDate: { gte: today, lt: tomorrow }, status: "CONFIRMED" },
      }),
      ctx.db.reservation.count({
        where: { resortId: ctx.resortId!, checkOutDate: { gte: today, lt: tomorrow }, status: "CHECKED_IN" },
      }),
      ctx.db.workOrder.count({
        where: { resortId: ctx.resortId!, status: { in: ["REPORTED", "ASSIGNED", "IN_PROGRESS"] } },
      }),
      ctx.db.housekeepingTask.count({
        where: {
          resortId: ctx.resortId!,
          scheduledDate: { gte: today, lt: tomorrow },
          status: { in: ["PENDING", "ASSIGNED"] },
        },
      }),
      ctx.db.nightAuditLog.findFirst({
        where: { resortId: ctx.resortId!, status: "COMPLETED" },
        orderBy: { businessDate: "desc" },
      }),
    ]);

    const occupancyRate = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;

    return {
      totalRooms,
      occupiedRooms,
      occupancyRate,
      todayArrivals,
      todayDepartures,
      openWorkOrders,
      pendingHKTasks,
      lastAudit,
      adr: lastAudit?.adr ?? null,
      revPAR: lastAudit?.revPAR ?? null,
    };
  }),
});
