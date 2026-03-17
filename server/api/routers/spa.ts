import { createTRPCRouter, staffProcedure } from "@/server/api/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";

const APPT_STATUS = z.enum(["SCHEDULED","CONFIRMED","IN_PROGRESS","COMPLETED","CANCELLED","NO_SHOW"]);

export const spaRouter = createTRPCRouter({

  // ─── Services ────────────────────────────────────────────────
  getServices: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.spaService.findMany({
      where: { resortId: ctx.resortId, isActive: true },
      orderBy: [{ category: "asc" }, { name: "asc" }],
    });
  }),

  upsertService: staffProcedure
    .input(z.object({
      id: z.string().optional(),
      name: z.string().min(1),
      description: z.string().optional(),
      category: z.string().min(1),
      durationMin: z.number().int().min(15),
      price: z.number().positive(),
      imageUrl: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      if (id) {
        return ctx.db.spaService.update({
          where: { id },
          data: { ...data, price: data.price },
        });
      }
      return ctx.db.spaService.create({ data: { ...data, resortId: ctx.resortId } });
    }),

  deleteService: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.spaService.update({
        where: { id: input.id },
        data: { isActive: false },
      });
    }),

  // ─── Cabins ───────────────────────────────────────────────────
  getCabins: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.spaCabin.findMany({
      where: { resortId: ctx.resortId, isActive: true },
      orderBy: { name: "asc" },
    });
  }),

  upsertCabin: staffProcedure
    .input(z.object({
      id: z.string().optional(),
      name: z.string().min(1),
      capacity: z.number().int().min(1).default(1),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      if (id) return ctx.db.spaCabin.update({ where: { id }, data });
      return ctx.db.spaCabin.create({ data: { ...data, resortId: ctx.resortId } });
    }),

  deleteCabin: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.spaCabin.update({ where: { id: input.id }, data: { isActive: false } });
    }),

  // ─── Therapists ───────────────────────────────────────────────
  getTherapists: staffProcedure.query(async ({ ctx }) => {
    const therapists = await ctx.db.therapist.findMany({
      where: { staff: { resortId: ctx.resortId, isActive: true } },
      include: {
        staff: {
          include: { user: { select: { firstName: true, lastName: true, imageUrl: true } } },
        },
        _count: { select: { appointments: true } },
      },
      orderBy: { staff: { user: { firstName: "asc" } } },
    });
    return therapists;
  }),

  upsertTherapist: staffProcedure
    .input(z.object({
      staffId: z.string(),
      specialties: z.array(z.string()),
      bio: z.string().optional(),
      rating: z.number().min(0).max(5).optional(),
      isAvailable: z.boolean().default(true),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.therapist.upsert({
        where: { staffId: input.staffId },
        create: { ...input },
        update: { specialties: input.specialties, bio: input.bio, isAvailable: input.isAvailable, rating: input.rating },
      });
    }),

  getTherapistBlocks: staffProcedure
    .input(z.object({ therapistId: z.string(), date: z.coerce.date().optional() }))
    .query(async ({ ctx, input }) => {
      const where: Record<string, unknown> = { therapistId: input.therapistId };
      if (input.date) {
        const start = new Date(input.date); start.setHours(0, 0, 0, 0);
        const end = new Date(input.date); end.setHours(23, 59, 59, 999);
        where.startTime = { gte: start, lte: end };
      }
      return ctx.db.therapistBlock.findMany({ where, orderBy: { startTime: "asc" } });
    }),

  blockTherapistTime: staffProcedure
    .input(z.object({
      therapistId: z.string(),
      startTime: z.coerce.date(),
      endTime: z.coerce.date(),
      reason: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.therapistBlock.create({ data: input });
    }),

  removeTherapistBlock: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.therapistBlock.delete({ where: { id: input.id } });
    }),

  getAvailableSlots: staffProcedure
    .input(z.object({
      serviceId: z.string(),
      date: z.coerce.date(),
      therapistId: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const service = await ctx.db.spaService.findUnique({ where: { id: input.serviceId } });
      if (!service) throw new TRPCError({ code: "NOT_FOUND" });

      const dayStart = new Date(input.date); dayStart.setHours(8, 0, 0, 0);
      const dayEnd   = new Date(input.date); dayEnd.setHours(20, 0, 0, 0);

      // Build 30-min slot grid from 08:00 to 20:00
      const slots: { startTime: Date; endTime: Date; available: boolean }[] = [];
      const cursor = new Date(dayStart);
      while (cursor < dayEnd) {
        const slotEnd = new Date(cursor);
        slotEnd.setMinutes(slotEnd.getMinutes() + service.durationMin);
        if (slotEnd > dayEnd) break;
        slots.push({ startTime: new Date(cursor), endTime: new Date(slotEnd), available: true });
        cursor.setMinutes(cursor.getMinutes() + 30);
      }

      // Mark unavailable: conflicting appointments
      const apptWhere: Record<string, unknown> = {
        resortId: ctx.resortId,
        startTime: { lt: dayEnd },
        endTime:   { gt: dayStart },
        status:    { notIn: ["CANCELLED", "NO_SHOW"] },
      };
      if (input.therapistId) apptWhere.therapistId = input.therapistId;
      const existing = await ctx.db.spaAppointment.findMany({ where: apptWhere });
      const blocks   = input.therapistId
        ? await ctx.db.therapistBlock.findMany({ where: { therapistId: input.therapistId, startTime: { lt: dayEnd }, endTime: { gt: dayStart } } })
        : [];

      slots.forEach((s) => {
        const conflict =
          existing.some((a) => a.startTime < s.endTime && a.endTime > s.startTime) ||
          blocks.some((b) => b.startTime < s.endTime && b.endTime > s.startTime);
        if (conflict) s.available = false;
      });

      return slots;
    }),

  getRevenueByTherapist: staffProcedure
    .input(z.object({ from: z.coerce.date(), to: z.coerce.date() }))
    .query(async ({ ctx, input }) => {
      const appts = await ctx.db.spaAppointment.findMany({
        where: {
          resortId: ctx.resortId,
          status: "COMPLETED",
          startTime: { gte: input.from, lte: input.to },
          therapistId: { not: null },
        },
        include: {
          therapist: {
            include: { staff: { include: { user: { select: { firstName: true, lastName: true } } } } },
          },
          service: { select: { name: true, category: true } },
        },
      });

      const map = new Map<string, { name: string; count: number; revenue: number; categories: Record<string, number> }>();
      appts.forEach((a) => {
        if (!a.therapistId || !a.therapist) return;
        const id = a.therapistId;
        if (!map.has(id)) {
          const u = a.therapist.staff.user;
          map.set(id, { name: `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim(), count: 0, revenue: 0, categories: {} });
        }
        const entry = map.get(id)!;
        entry.count++;
        entry.revenue += Number(a.amount);
        const cat = a.service.category;
        entry.categories[cat] = (entry.categories[cat] ?? 0) + 1;
      });

      return Array.from(map.entries()).map(([id, v]) => ({ therapistId: id, ...v }))
        .sort((a, b) => b.revenue - a.revenue);
    }),

  // ─── Appointments ─────────────────────────────────────────────
  getAppointments: staffProcedure
    .input(z.object({
      date: z.coerce.date().optional(),
      status: APPT_STATUS.optional(),
      therapistId: z.string().optional(),
      limit: z.number().int().default(50),
    }).optional())
    .query(async ({ ctx, input }) => {
      const date = input?.date;
      const where: Record<string, unknown> = { resortId: ctx.resortId };
      if (input?.status) where.status = input.status;
      if (input?.therapistId) where.therapistId = input.therapistId;
      if (date) {
        const start = new Date(date); start.setHours(0, 0, 0, 0);
        const end   = new Date(date); end.setHours(23, 59, 59, 999);
        where.startTime = { gte: start, lte: end };
      }
      return ctx.db.spaAppointment.findMany({
        where,
        orderBy: { startTime: "asc" },
        take: input?.limit ?? 50,
        include: {
          service:   { select: { id: true, name: true, durationMin: true, category: true } },
          therapist: { include: { staff: { include: { user: { select: { firstName: true, lastName: true } } } } } },
          cabin:     { select: { id: true, name: true } },
          guest:     { select: { id: true, firstName: true, lastName: true } },
          voucher:   { select: { id: true, code: true, amount: true } },
        },
      });
    }),

  createAppointment: staffProcedure
    .input(z.object({
      guestId: z.string().optional(),
      guestName: z.string().min(1),
      guestPhone: z.string().optional(),
      serviceId: z.string(),
      therapistId: z.string().optional(),
      cabinId: z.string().optional(),
      reservationId: z.string().optional(),
      voucherId: z.string().optional(),
      startTime: z.coerce.date(),
      chargeToFolio: z.boolean().default(false),
      folioId: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const service = await ctx.db.spaService.findUnique({ where: { id: input.serviceId } });
      if (!service) throw new TRPCError({ code: "NOT_FOUND", message: "Service not found" });
      const endTime = new Date(input.startTime);
      endTime.setMinutes(endTime.getMinutes() + service.durationMin);
      return ctx.db.spaAppointment.create({
        data: {
          resortId:      ctx.resortId,
          guestId:       input.guestId ?? null,
          guestName:     input.guestName,
          guestPhone:    input.guestPhone ?? null,
          serviceId:     input.serviceId,
          therapistId:   input.therapistId ?? null,
          cabinId:       input.cabinId ?? null,
          reservationId: input.reservationId ?? null,
          voucherId:     input.voucherId ?? null,
          startTime:     input.startTime,
          endTime,
          amount:        service.price,
          chargeToFolio: input.chargeToFolio,
          folioId:       input.folioId ?? null,
          notes:         input.notes ?? null,
        },
        include: { service: true },
      });
    }),

  updateAppointmentStatus: staffProcedure
    .input(z.object({ id: z.string(), status: APPT_STATUS }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.spaAppointment.update({ where: { id: input.id }, data: { status: input.status } });
    }),

  sendPreArrivalPrompt: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.spaAppointment.update({
        where: { id: input.id },
        data: { preArrivalSent: true },
      });
    }),

  getPreArrivalPending: staffProcedure.query(async ({ ctx }) => {
    const twoDaysOut = new Date();
    twoDaysOut.setDate(twoDaysOut.getDate() + 2);
    const now = new Date();
    return ctx.db.spaAppointment.findMany({
      where: {
        resortId: ctx.resortId,
        preArrivalSent: false,
        status: { in: ["SCHEDULED", "CONFIRMED"] },
        startTime: { gte: now, lte: twoDaysOut },
        guestId: { not: null },
      },
      include: {
        service: { select: { name: true } },
        guest:   { select: { firstName: true, lastName: true, email: true } },
      },
      orderBy: { startTime: "asc" },
    });
  }),

  getDashboardStats: staffProcedure.query(async ({ ctx }) => {
    const today    = new Date(); today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);
    const [todayAppts, pending, services, totalRevenue] = await Promise.all([
      ctx.db.spaAppointment.count({ where: { resortId: ctx.resortId, startTime: { gte: today, lt: tomorrow } } }),
      ctx.db.spaAppointment.count({ where: { resortId: ctx.resortId, status: { in: ["SCHEDULED","CONFIRMED"] }, startTime: { gte: today } } }),
      ctx.db.spaService.count({ where: { resortId: ctx.resortId, isActive: true } }),
      ctx.db.spaAppointment.aggregate({
        where: { resortId: ctx.resortId, status: "COMPLETED" },
        _sum: { amount: true },
      }),
    ]);
    return { todayAppts, pending, services, totalRevenue: Number(totalRevenue._sum.amount ?? 0) };
  }),

  // ─── Activities ───────────────────────────────────────────────
  getActivities: staffProcedure
    .input(z.object({ includeInactive: z.boolean().default(false) }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.db.activity.findMany({
        where: { resortId: ctx.resortId, ...(input?.includeInactive ? {} : { isActive: true }) },
        orderBy: [{ category: "asc" }, { name: "asc" }],
        include: { _count: { select: { slots: true, guides: true } } },
      });
    }),

  upsertActivity: staffProcedure
    .input(z.object({
      id: z.string().optional(),
      name: z.string().min(1),
      description: z.string().optional(),
      category: z.string().min(1),
      location: z.string().optional(),
      durationMin: z.number().int().min(15),
      capacity: z.number().int().min(1),
      price: z.number().min(0),
      imageUrl: z.string().optional(),
      isActive: z.boolean().default(true),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      if (id) return ctx.db.activity.update({ where: { id }, data });
      return ctx.db.activity.create({ data: { ...data, resortId: ctx.resortId } });
    }),

  deleteActivity: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.activity.update({ where: { id: input.id }, data: { isActive: false } });
    }),

  getActivitySlots: staffProcedure
    .input(z.object({
      activityId: z.string().optional(),
      date: z.coerce.date().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const where: Record<string, unknown> = { resortId: ctx.resortId };
      if (input.activityId) where.activityId = input.activityId;
      if (input.date) {
        const start = new Date(input.date); start.setHours(0, 0, 0, 0);
        const end   = new Date(input.date); end.setHours(23, 59, 59, 999);
        where.startTime = { gte: start, lte: end };
      }
      return ctx.db.activitySlot.findMany({
        where,
        orderBy: { startTime: "asc" },
        include: {
          activity: { select: { name: true, capacity: true, category: true, price: true } },
          guide:    { include: { staff: { include: { user: { select: { firstName: true, lastName: true } } } } } },
          _count:   { select: { bookings: true } },
        },
      });
    }),

  createActivitySlot: staffProcedure
    .input(z.object({
      activityId: z.string(),
      guideId: z.string().optional(),
      startTime: z.coerce.date(),
      maxCapacity: z.number().int().min(1),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const activity = await ctx.db.activity.findUnique({ where: { id: input.activityId } });
      if (!activity) throw new TRPCError({ code: "NOT_FOUND" });
      const endTime = new Date(input.startTime);
      endTime.setMinutes(endTime.getMinutes() + activity.durationMin);
      return ctx.db.activitySlot.create({
        data: {
          resortId:    ctx.resortId,
          activityId:  input.activityId,
          guideId:     input.guideId ?? null,
          startTime:   input.startTime,
          endTime,
          maxCapacity: input.maxCapacity,
          notes:       input.notes ?? null,
        },
      });
    }),

  updateSlotStatus: staffProcedure
    .input(z.object({
      id: z.string(),
      status: z.enum(["OPEN","FULL","CANCELLED","COMPLETED"]),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.activitySlot.update({ where: { id: input.id }, data: { status: input.status } });
    }),

  bookActivitySlot: staffProcedure
    .input(z.object({
      slotId: z.string(),
      guestId: z.string().optional(),
      guestName: z.string().min(1),
      guestPhone: z.string().optional(),
      pax: z.number().int().min(1).default(1),
      chargeToFolio: z.boolean().default(false),
      folioId: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const slot = await ctx.db.activitySlot.findUnique({
        where: { id: input.slotId },
        include: { activity: true },
      });
      if (!slot) throw new TRPCError({ code: "NOT_FOUND" });
      if (slot.booked + input.pax > slot.maxCapacity) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Not enough capacity" });
      }

      const [booking] = await ctx.db.$transaction([
        ctx.db.activityBooking.create({
          data: {
            resortId:      ctx.resortId,
            slotId:        input.slotId,
            guestId:       input.guestId ?? null,
            guestName:     input.guestName,
            guestPhone:    input.guestPhone ?? null,
            pax:           input.pax,
            amount:        Number(slot.activity.price) * input.pax,
            chargeToFolio: input.chargeToFolio,
            folioId:       input.folioId ?? null,
            notes:         input.notes ?? null,
          },
        }),
        ctx.db.activitySlot.update({
          where: { id: input.slotId },
          data: {
            booked: slot.booked + input.pax,
            status: slot.booked + input.pax >= slot.maxCapacity ? "FULL" : "OPEN",
          },
        }),
      ]);
      return booking;
    }),

  cancelActivityBooking: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const booking = await ctx.db.activityBooking.findUnique({ where: { id: input.id } });
      if (!booking) throw new TRPCError({ code: "NOT_FOUND" });
      await ctx.db.$transaction([
        ctx.db.activityBooking.update({ where: { id: input.id }, data: { status: "CANCELLED" } }),
        ctx.db.activitySlot.update({
          where: { id: booking.slotId },
          data: { booked: { decrement: booking.pax }, status: "OPEN" },
        }),
      ]);
      return { success: true };
    }),

  getActivityBookings: staffProcedure
    .input(z.object({ slotId: z.string().optional(), activityId: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      const where: Record<string, unknown> = { resortId: ctx.resortId };
      if (input.slotId) where.slotId = input.slotId;
      return ctx.db.activityBooking.findMany({
        where,
        include: {
          slot: {
            include: {
              activity: { select: { name: true, category: true } },
            },
          },
          guest: { select: { firstName: true, lastName: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      });
    }),

  // ─── Packages ─────────────────────────────────────────────────
  getPackages: staffProcedure
    .input(z.object({ includeInactive: z.boolean().default(false) }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.db.spaPackage.findMany({
        where: { resortId: ctx.resortId, ...(input?.includeInactive ? {} : { isActive: true }) },
        include: {
          items: { include: { service: { select: { id: true, name: true, category: true, durationMin: true, price: true } } } },
          _count: { select: { vouchers: true } },
        },
        orderBy: { name: "asc" },
      });
    }),

  upsertPackage: staffProcedure
    .input(z.object({
      id: z.string().optional(),
      name: z.string().min(1),
      description: z.string().optional(),
      price: z.number().min(0),
      validityDays: z.number().int().min(1).default(365),
      imageUrl: z.string().optional(),
      isActive: z.boolean().default(true),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      if (id) return ctx.db.spaPackage.update({ where: { id }, data });
      return ctx.db.spaPackage.create({ data: { ...data, resortId: ctx.resortId } });
    }),

  deletePackage: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.spaPackage.update({ where: { id: input.id }, data: { isActive: false } });
    }),

  addPackageItem: staffProcedure
    .input(z.object({ packageId: z.string(), serviceId: z.string(), qty: z.number().int().min(1).default(1) }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.spaPackageItem.upsert({
        where: { packageId_serviceId: { packageId: input.packageId, serviceId: input.serviceId } },
        create: input,
        update: { qty: input.qty },
      });
    }),

  removePackageItem: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.spaPackageItem.delete({ where: { id: input.id } });
    }),

  // ─── Vouchers ─────────────────────────────────────────────────
  getVouchers: staffProcedure
    .input(z.object({
      isRedeemed: z.boolean().optional(),
      search: z.string().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      const where: Record<string, unknown> = { resortId: ctx.resortId };
      if (input?.isRedeemed !== undefined) where.isRedeemed = input.isRedeemed;
      if (input?.search) {
        where.OR = [
          { code: { contains: input.search, mode: "insensitive" } },
          { guestName: { contains: input.search, mode: "insensitive" } },
        ];
      }
      return ctx.db.spaVoucher.findMany({
        where,
        include: {
          package: { select: { name: true } },
          service: { select: { name: true } },
          guest:   { select: { firstName: true, lastName: true } },
        },
        orderBy: { issuedAt: "desc" },
        take: 100,
      });
    }),

  issueVoucher: staffProcedure
    .input(z.object({
      packageId: z.string().optional(),
      serviceId: z.string().optional(),
      guestId: z.string().optional(),
      guestName: z.string().min(1),
      amount: z.number().positive(),
      expiresAt: z.coerce.date().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const code = `SPA-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
      return ctx.db.spaVoucher.create({
        data: {
          resortId:  ctx.resortId,
          code,
          packageId: input.packageId ?? null,
          serviceId: input.serviceId ?? null,
          guestId:   input.guestId ?? null,
          guestName: input.guestName,
          amount:    input.amount,
          expiresAt: input.expiresAt ?? null,
          notes:     input.notes ?? null,
        },
      });
    }),

  redeemVoucher: staffProcedure
    .input(z.object({ code: z.string(), appointmentId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const voucher = await ctx.db.spaVoucher.findUnique({ where: { code: input.code } });
      if (!voucher) throw new TRPCError({ code: "NOT_FOUND", message: "Voucher not found" });
      if (voucher.isRedeemed) throw new TRPCError({ code: "BAD_REQUEST", message: "Voucher already redeemed" });
      if (voucher.expiresAt && voucher.expiresAt < new Date()) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Voucher expired" });
      }
      const appt = await ctx.db.spaAppointment.findUnique({ where: { id: input.appointmentId } });
      if (!appt) throw new TRPCError({ code: "NOT_FOUND" });

      await ctx.db.$transaction([
        ctx.db.spaVoucher.update({
          where: { code: input.code },
          data: { isRedeemed: true, usedAmount: voucher.amount, redeemedAt: new Date() },
        }),
        ctx.db.spaAppointment.update({
          where: { id: input.appointmentId },
          data: { voucherId: voucher.id },
        }),
      ]);
      return { success: true };
    }),

  // ─── Contraindications ────────────────────────────────────────
  getContraindications: staffProcedure
    .input(z.object({ guestId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.spaContraindication.findMany({
        where: { resortId: ctx.resortId, guestId: input.guestId },
        orderBy: { recordedAt: "desc" },
      });
    }),

  upsertContraindication: staffProcedure
    .input(z.object({
      id: z.string().optional(),
      guestId: z.string(),
      condition: z.string().min(1),
      severity: z.enum(["MILD","MODERATE","SEVERE"]).default("MILD"),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      if (id) {
        return ctx.db.spaContraindication.update({ where: { id }, data: { condition: data.condition, severity: data.severity, notes: data.notes } });
      }
      return ctx.db.spaContraindication.create({
        data: { ...data, resortId: ctx.resortId, recordedBy: ctx.staffId },
      });
    }),

  deleteContraindication: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.spaContraindication.delete({ where: { id: input.id } });
    }),
});
