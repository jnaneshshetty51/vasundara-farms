import { createTRPCRouter, staffProcedure } from "@/server/api/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { type LoyaltyTier } from "@prisma/client";

const guestCreateSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.email().optional().or(z.literal("")),
  phone: z.string().optional(),
  nationality: z.string().optional(),
  documentType: z.enum(["PASSPORT", "NATIONAL_ID", "DRIVERS_LICENSE", "VISA", "OTHER"]).optional(),
  documentNo: z.string().optional(),
  documentExpiry: z.coerce.date().optional(),
  dateOfBirth: z.coerce.date().optional(),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  country: z.string().optional(),
  postalCode: z.string().optional(),
  notes: z.string().optional(),
  corporateAccountId: z.string().optional(),
});

export const guestRouter = createTRPCRouter({
  list: staffProcedure
    .input(
      z.object({
        search: z.string().optional(),
        isVIP: z.boolean().optional(),
        isBlacklisted: z.boolean().optional(),
        loyaltyTier: z.enum(["STANDARD", "SILVER", "GOLD", "PLATINUM", "DIAMOND"]).optional(),
        cursor: z.string().optional(),
        limit: z.number().min(1).max(100).default(50),
      }).optional()
    )
    .query(async ({ ctx, input }) => {
      const { search, isVIP, isBlacklisted, loyaltyTier, cursor, limit = 50 } = input ?? {};

      const where = {
        resortId: ctx.resortId,
        ...(isVIP !== undefined && { isVIP }),
        ...(isBlacklisted !== undefined && { isBlacklisted }),
        ...(loyaltyTier && { loyaltyTier }),
        ...(search && {
          OR: [
            { firstName: { contains: search, mode: "insensitive" as const } },
            { lastName: { contains: search, mode: "insensitive" as const } },
            { email: { contains: search, mode: "insensitive" as const } },
            { phone: { contains: search, mode: "insensitive" as const } },
            { documentNo: { contains: search, mode: "insensitive" as const } },
          ],
        }),
      };

      const guests = await ctx.db.guest.findMany({
        where,
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        take: limit + 1,
        ...(cursor && { cursor: { id: cursor }, skip: 1 }),
        include: {
          _count: { select: { reservations: true } },
          corporateAccount: { select: { id: true, companyName: true } },
        },
      });

      const hasMore = guests.length > limit;
      if (hasMore) guests.pop();

      return {
        guests,
        nextCursor: hasMore ? guests[guests.length - 1]?.id : undefined,
      };
    }),

  getById: staffProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const guest = await ctx.db.guest.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
        include: {
          preferences: true,
          documents: true,
          loyaltyTransactions: {
            orderBy: { createdAt: "desc" },
            take: 20,
          },
          corporateAccount: true,
          reservations: {
            orderBy: { createdAt: "desc" },
            take: 10,
            include: {
              reservationRooms: {
                include: { roomType: { select: { name: true } } },
              },
            },
          },
          _count: { select: { reservations: true } },
        },
      });

      if (!guest) throw new TRPCError({ code: "NOT_FOUND", message: "Guest not found" });
      return guest;
    }),

  create: staffProcedure
    .input(guestCreateSchema)
    .mutation(async ({ ctx, input }) => {
      const { email, ...rest } = input;

      // Check for duplicate email within resort
      if (email) {
        const existing = await ctx.db.guest.findFirst({
          where: { resortId: ctx.resortId, email },
        });
        if (existing) {
          throw new TRPCError({
            code: "CONFLICT",
            message: `A guest with email ${email} already exists`,
          });
        }
      }

      return ctx.db.guest.create({
        data: {
          ...rest,
          email: email || null,
          resortId: ctx.resortId,
        },
      });
    }),

  update: staffProcedure
    .input(z.object({ id: z.string() }).merge(guestCreateSchema.partial()))
    .mutation(async ({ ctx, input }) => {
      const { id, email, ...rest } = input;

      // Verify ownership
      const guest = await ctx.db.guest.findFirst({
        where: { id, resortId: ctx.resortId },
      });
      if (!guest) throw new TRPCError({ code: "NOT_FOUND", message: "Guest not found" });

      // Check duplicate email
      if (email && email !== guest.email) {
        const existing = await ctx.db.guest.findFirst({
          where: { resortId: ctx.resortId, email, NOT: { id } },
        });
        if (existing) {
          throw new TRPCError({ code: "CONFLICT", message: `Email ${email} already in use` });
        }
      }

      return ctx.db.guest.update({
        where: { id },
        data: { ...rest, email: email || null },
      });
    }),

  toggleVIP: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const guest = await ctx.db.guest.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
      });
      if (!guest) throw new TRPCError({ code: "NOT_FOUND", message: "Guest not found" });

      return ctx.db.guest.update({
        where: { id: input.id },
        data: { isVIP: !guest.isVIP },
      });
    }),

  toggleBlacklist: staffProcedure
    .input(z.object({ id: z.string(), reason: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const guest = await ctx.db.guest.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
      });
      if (!guest) throw new TRPCError({ code: "NOT_FOUND", message: "Guest not found" });

      return ctx.db.guest.update({
        where: { id: input.id },
        data: {
          isBlacklisted: !guest.isBlacklisted,
          blacklistReason: !guest.isBlacklisted ? (input.reason ?? null) : null,
        },
      });
    }),

  addPreference: staffProcedure
    .input(
      z.object({
        guestId: z.string(),
        category: z.string(),
        preference: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Ensure guest belongs to this resort
      const guest = await ctx.db.guest.findFirst({
        where: { id: input.guestId, resortId: ctx.resortId },
      });
      if (!guest) throw new TRPCError({ code: "NOT_FOUND", message: "Guest not found" });

      return ctx.db.guestPreference.create({
        data: {
          guestId: input.guestId,
          category: input.category,
          preference: input.preference,
        },
      });
    }),

  removePreference: staffProcedure
    .input(z.object({ preferenceId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.guestPreference.delete({ where: { id: input.preferenceId } });
    }),

  getLoyaltyTransactions: staffProcedure
    .input(z.object({ guestId: z.string(), limit: z.number().default(50) }))
    .query(async ({ ctx, input }) => {
      return ctx.db.loyaltyTransaction.findMany({
        where: { guestId: input.guestId },
        orderBy: { createdAt: "desc" },
        take: input.limit,
      });
    }),

  adjustLoyaltyPoints: staffProcedure
    .input(
      z.object({
        guestId: z.string(),
        points: z.number().int(),
        type: z.enum(["EARN_STAY", "EARN_FB", "EARN_SPA", "EARN_EVENT", "REDEEM", "EXPIRE", "ADJUST", "BONUS"]),
        description: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const guest = await ctx.db.guest.findFirst({
        where: { id: input.guestId, resortId: ctx.resortId },
      });
      if (!guest) throw new TRPCError({ code: "NOT_FOUND", message: "Guest not found" });

      const newPoints = guest.loyaltyPoints + input.points;
      if (newPoints < 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Insufficient loyalty points" });
      }

      // Determine tier from new balance
      const tier = getLoyaltyTier(newPoints);

      return ctx.db.$transaction([
        ctx.db.loyaltyTransaction.create({
          data: {
            guestId: input.guestId,
            type: input.type,
            points: input.points,
            description: input.description,
          },
        }),
        ctx.db.guest.update({
          where: { id: input.guestId },
          data: { loyaltyPoints: newPoints, loyaltyTier: tier },
        }),
      ]);
    }),

  search: staffProcedure
    .input(z.object({ q: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      return ctx.db.guest.findMany({
        where: {
          resortId: ctx.resortId,
          OR: [
            { firstName: { contains: input.q, mode: "insensitive" } },
            { lastName: { contains: input.q, mode: "insensitive" } },
            { email: { contains: input.q, mode: "insensitive" } },
            { phone: { contains: input.q, mode: "insensitive" } },
          ],
        },
        take: 10,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          isVIP: true,
          isBlacklisted: true,
          loyaltyTier: true,
        },
      });
    }),
});

function getLoyaltyTier(points: number): LoyaltyTier {
  if (points >= 50000) return "DIAMOND";
  if (points >= 25000) return "PLATINUM";
  if (points >= 10000) return "GOLD";
  if (points >= 5000) return "SILVER";
  return "STANDARD";
}
