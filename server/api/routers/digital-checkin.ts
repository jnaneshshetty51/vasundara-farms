import { createTRPCRouter, staffProcedure } from "@/server/api/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";

export const digitalCheckinRouter = createTRPCRouter({

  // ─── Staff: create / manage check-in sessions ────────────────
  list: staffProcedure
    .input(z.object({
      status: z.string().optional(),
      date: z.coerce.date().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      const where: Record<string, unknown> = { resortId: ctx.resortId };
      if (input?.status) where.status = input.status;
      if (input?.date) {
        const start = new Date(input.date); start.setHours(0, 0, 0, 0);
        const end   = new Date(input.date); end.setHours(23, 59, 59, 999);
        where.sentAt = { gte: start, lte: end };
      }
      return ctx.db.digitalCheckin.findMany({
        where,
        orderBy: { sentAt: "desc" },
        include: {
          reservation: {
            include: {
              guest: { select: { id: true, firstName: true, lastName: true, email: true } },
              reservationRooms: { include: { roomType: { select: { name: true } } }, take: 1 },
            },
          },
        },
        take: 100,
      });
    }),

  create: staffProcedure
    .input(z.object({
      reservationId: z.string(),
      expiresHours: z.number().int().min(1).default(48),
    }))
    .mutation(async ({ ctx, input }) => {
      // Check reservation belongs to resort
      const res = await ctx.db.reservation.findFirst({
        where: { id: input.reservationId, resortId: ctx.resortId },
      });
      if (!res) throw new TRPCError({ code: "NOT_FOUND" });

      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + input.expiresHours);

      return ctx.db.digitalCheckin.upsert({
        where: { reservationId: input.reservationId },
        create: {
          resortId: ctx.resortId,
          reservationId: input.reservationId,
          expiresAt,
        },
        update: { expiresAt, status: "PENDING" },
      });
    }),

  verify: staffProcedure
    .input(z.object({
      id: z.string(),
      idVerified: z.boolean(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.digitalCheckin.update({
        where: { id: input.id },
        data: {
          idVerified: input.idVerified,
          status: input.idVerified ? "ID_UPLOADED" : "PENDING",
        },
      });
    }),

  complete: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.digitalCheckin.update({
        where: { id: input.id },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
    }),

  getStats: staffProcedure.query(async ({ ctx }) => {
    const [total, pending, completed, idUploaded] = await Promise.all([
      ctx.db.digitalCheckin.count({ where: { resortId: ctx.resortId } }),
      ctx.db.digitalCheckin.count({ where: { resortId: ctx.resortId, status: "PENDING" } }),
      ctx.db.digitalCheckin.count({ where: { resortId: ctx.resortId, status: "COMPLETED" } }),
      ctx.db.digitalCheckin.count({ where: { resortId: ctx.resortId, idVerified: true } }),
    ]);
    return { total, pending, completed, idUploaded };
  }),

  // ─── Public: guest-facing endpoints ──────────────────────────
  getByToken: staffProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ ctx, input }) => {
      const session = await ctx.db.digitalCheckin.findUnique({
        where: { token: input.token },
        include: {
          reservation: {
            include: {
              guest: { select: { firstName: true, lastName: true, email: true, phone: true } },
              reservationRooms: { include: { roomType: { select: { name: true } } } },
              resort: { select: { name: true, logoUrl: true, address: true, checkInTime: true } },
            },
          },
        },
      });
      if (!session) throw new TRPCError({ code: "NOT_FOUND" });
      return session;
    }),

  submitGuestData: staffProcedure
    .input(z.object({
      token: z.string(),
      idDocumentUrl: z.string().optional(),
      signatureUrl: z.string().optional(),
      guestIp: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const session = await ctx.db.digitalCheckin.findUnique({ where: { token: input.token } });
      if (!session) throw new TRPCError({ code: "NOT_FOUND" });
      if (session.expiresAt && session.expiresAt < new Date()) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Check-in link has expired" });
      }

      const newStatus = input.signatureUrl ? "SIGNED"
        : input.idDocumentUrl ? "ID_UPLOADED"
        : session.status;

      return ctx.db.digitalCheckin.update({
        where: { token: input.token },
        data: {
          idDocumentUrl: input.idDocumentUrl ?? session.idDocumentUrl,
          signatureUrl:  input.signatureUrl ?? session.signatureUrl,
          signedAt:      input.signatureUrl ? new Date() : session.signedAt,
          guestIp:       input.guestIp ?? session.guestIp,
          status:        newStatus,
        },
      });
    }),
});
