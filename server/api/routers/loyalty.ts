import { createTRPCRouter, staffProcedure } from "@/server/api/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";

const TIER_THRESHOLDS = { STANDARD: 0, SILVER: 5000, GOLD: 10000, PLATINUM: 25000, DIAMOND: 50000 } as const;

function getTier(points: number) {
  if (points >= 50000) return "DIAMOND";
  if (points >= 25000) return "PLATINUM";
  if (points >= 10000) return "GOLD";
  if (points >= 5000)  return "SILVER";
  return "STANDARD";
}

export const loyaltyRouter = createTRPCRouter({

  // ─── Rewards Catalog ──────────────────────────────────────────
  getRewards: staffProcedure
    .input(z.object({ includeInactive: z.boolean().default(false) }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.db.loyaltyReward.findMany({
        where: { resortId: ctx.resortId, ...(input?.includeInactive ? {} : { isActive: true }) },
        orderBy: [{ category: "asc" }, { pointsCost: "asc" }],
        include: { _count: { select: { redemptions: true } } },
      });
    }),

  upsertReward: staffProcedure
    .input(z.object({
      id: z.string().optional(),
      name: z.string().min(1),
      description: z.string().optional(),
      category: z.string().min(1),
      pointsCost: z.number().int().positive(),
      limitPerGuest: z.number().int().positive().optional(),
      validityDays: z.number().int().min(1).default(365),
      imageUrl: z.string().optional(),
      isActive: z.boolean().default(true),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      if (id) return ctx.db.loyaltyReward.update({ where: { id }, data });
      return ctx.db.loyaltyReward.create({ data: { ...data, resortId: ctx.resortId } });
    }),

  deleteReward: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.loyaltyReward.update({ where: { id: input.id }, data: { isActive: false } });
    }),

  // ─── Redemptions ─────────────────────────────────────────────
  getRedemptions: staffProcedure
    .input(z.object({
      guestId: z.string().optional(),
      status: z.string().optional(),
      limit: z.number().default(50),
    }).optional())
    .query(async ({ ctx, input }) => {
      const where: Record<string, unknown> = { resortId: ctx.resortId };
      if (input?.guestId) where.guestId = input.guestId;
      if (input?.status)  where.status  = input.status;
      return ctx.db.loyaltyRedemption.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: input?.limit ?? 50,
        include: {
          guest:  { select: { firstName: true, lastName: true, loyaltyTier: true, loyaltyPoints: true } },
          reward: { select: { name: true, category: true, pointsCost: true } },
        },
      });
    }),

  redeemReward: staffProcedure
    .input(z.object({
      guestId: z.string(),
      rewardId: z.string(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const [guest, reward] = await Promise.all([
        ctx.db.guest.findFirst({ where: { id: input.guestId, resortId: ctx.resortId } }),
        ctx.db.loyaltyReward.findFirst({ where: { id: input.rewardId, resortId: ctx.resortId, isActive: true } }),
      ]);
      if (!guest)  throw new TRPCError({ code: "NOT_FOUND", message: "Guest not found" });
      if (!reward) throw new TRPCError({ code: "NOT_FOUND", message: "Reward not found" });
      if (guest.loyaltyPoints < reward.pointsCost) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Insufficient points" });
      }

      // Check per-guest limit
      if (reward.limitPerGuest) {
        const count = await ctx.db.loyaltyRedemption.count({
          where: { guestId: input.guestId, rewardId: input.rewardId, status: { notIn: ["CANCELLED"] } },
        });
        if (count >= reward.limitPerGuest) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Redemption limit reached for this reward" });
        }
      }

      const newPoints = guest.loyaltyPoints - reward.pointsCost;
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + reward.validityDays);

      const [redemption] = await ctx.db.$transaction([
        ctx.db.loyaltyRedemption.create({
          data: {
            resortId:   ctx.resortId,
            guestId:    input.guestId,
            rewardId:   input.rewardId,
            pointsUsed: reward.pointsCost,
            expiresAt,
            notes:      input.notes ?? null,
          },
        }),
        ctx.db.guest.update({
          where: { id: input.guestId },
          data: { loyaltyPoints: newPoints, loyaltyTier: getTier(newPoints) },
        }),
        ctx.db.loyaltyTransaction.create({
          data: {
            guestId:     input.guestId,
            type:        "REDEEM",
            points:      -reward.pointsCost,
            description: `Redeemed: ${reward.name}`,
            referenceType: "REWARD",
            referenceId: reward.id,
          },
        }),
        ctx.db.loyaltyReward.update({
          where: { id: input.rewardId },
          data: { totalRedeemed: { increment: 1 } },
        }),
      ]);
      return redemption;
    }),

  markRedemptionUsed: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.loyaltyRedemption.update({
        where: { id: input.id },
        data: { status: "USED", usedAt: new Date() },
      });
    }),

  // ─── Tier Dashboard ───────────────────────────────────────────
  getDashboard: staffProcedure.query(async ({ ctx }) => {
    const guests = await ctx.db.guest.groupBy({
      by: ["loyaltyTier"],
      where: { resortId: ctx.resortId },
      _count: { id: true },
      _sum: { loyaltyPoints: true },
    });

    const recentRedemptions = await ctx.db.loyaltyRedemption.findMany({
      where: { resortId: ctx.resortId },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: {
        guest:  { select: { firstName: true, lastName: true, loyaltyTier: true } },
        reward: { select: { name: true, category: true } },
      },
    });

    const topGuests = await ctx.db.guest.findMany({
      where: { resortId: ctx.resortId, loyaltyPoints: { gt: 0 } },
      orderBy: { loyaltyPoints: "desc" },
      take: 5,
      select: { id: true, firstName: true, lastName: true, loyaltyTier: true, loyaltyPoints: true },
    });

    return { tierDistribution: guests, recentRedemptions, topGuests, tierThresholds: TIER_THRESHOLDS };
  }),

  // ─── Communications ───────────────────────────────────────────
  getCommunications: staffProcedure
    .input(z.object({
      guestId: z.string().optional(),
      reservationId: z.string().optional(),
      channel: z.string().optional(),
      type: z.string().optional(),
      limit: z.number().default(50),
    }).optional())
    .query(async ({ ctx, input }) => {
      const where: Record<string, unknown> = { resortId: ctx.resortId };
      if (input?.guestId)       where.guestId       = input.guestId;
      if (input?.reservationId) where.reservationId = input.reservationId;
      if (input?.channel)       where.channel       = input.channel;
      if (input?.type)          where.type          = input.type;
      return ctx.db.guestCommunication.findMany({
        where,
        orderBy: { sentAt: "desc" },
        take: input?.limit ?? 50,
        include: {
          guest:       { select: { firstName: true, lastName: true } },
          reservation: { select: { confirmationNo: true } },
        },
      });
    }),

  logCommunication: staffProcedure
    .input(z.object({
      guestId: z.string().optional(),
      reservationId: z.string().optional(),
      channel: z.enum(["EMAIL", "SMS", "WHATSAPP", "APP_PUSH"]),
      direction: z.enum(["OUTBOUND", "INBOUND"]).default("OUTBOUND"),
      type: z.enum(["PRE_ARRIVAL", "IN_STAY", "POST_STAY", "MARKETING", "NPS"]),
      subject: z.string().optional(),
      body: z.string().min(1),
      status: z.enum(["SENT", "DELIVERED", "FAILED", "READ"]).default("SENT"),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.guestCommunication.create({
        data: { ...input, resortId: ctx.resortId },
      });
    }),

  // ─── In-stay Messages ─────────────────────────────────────────
  getMessages: staffProcedure
    .input(z.object({
      reservationId: z.string(),
      limit: z.number().default(100),
    }))
    .query(async ({ ctx, input }) => {
      return ctx.db.guestMessage.findMany({
        where: { resortId: ctx.resortId, reservationId: input.reservationId },
        orderBy: { createdAt: "asc" },
        take: input.limit,
      });
    }),

  sendMessage: staffProcedure
    .input(z.object({
      reservationId: z.string(),
      content: z.string().min(1),
      channel: z.enum(["APP", "SMS", "WHATSAPP"]).default("APP"),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.guestMessage.create({
        data: {
          resortId:      ctx.resortId,
          reservationId: input.reservationId,
          staffId:       ctx.staffId,
          direction:     "OUTBOUND",
          channel:       input.channel,
          content:       input.content,
        },
      });
    }),

  markMessagesRead: staffProcedure
    .input(z.object({ reservationId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.guestMessage.updateMany({
        where: { resortId: ctx.resortId, reservationId: input.reservationId, direction: "INBOUND", isRead: false },
        data:  { isRead: true, readAt: new Date() },
      });
      return { success: true };
    }),

  // ─── Concierge Recommendations ────────────────────────────────
  getRecommendations: staffProcedure
    .input(z.object({
      category: z.string().optional(),
      includeInactive: z.boolean().default(false),
    }).optional())
    .query(async ({ ctx, input }) => {
      const where: Record<string, unknown> = { resortId: ctx.resortId };
      if (!input?.includeInactive) where.isActive = true;
      if (input?.category) where.category = input.category;
      return ctx.db.conciergeRecommendation.findMany({
        where,
        orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
      });
    }),

  upsertRecommendation: staffProcedure
    .input(z.object({
      id: z.string().optional(),
      category: z.string().min(1),
      name: z.string().min(1),
      description: z.string().optional(),
      address: z.string().optional(),
      distance: z.string().optional(),
      website: z.string().optional(),
      phone: z.string().optional(),
      imageUrl: z.string().optional(),
      rating: z.number().min(0).max(5).optional(),
      priceRange: z.string().optional(),
      tags: z.array(z.string()).default([]),
      isActive: z.boolean().default(true),
      sortOrder: z.number().int().default(0),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      if (id) return ctx.db.conciergeRecommendation.update({ where: { id }, data });
      return ctx.db.conciergeRecommendation.create({ data: { ...data, resortId: ctx.resortId } });
    }),

  deleteRecommendation: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.conciergeRecommendation.update({ where: { id: input.id }, data: { isActive: false } });
    }),

  // ─── Room Keys ────────────────────────────────────────────────
  getKeys: staffProcedure
    .input(z.object({ reservationId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.roomKey.findMany({
        where: { resortId: ctx.resortId, reservationId: input.reservationId },
        orderBy: { createdAt: "desc" },
      });
    }),

  issueKey: staffProcedure
    .input(z.object({
      reservationId: z.string(),
      roomNumber: z.string().min(1),
      validFrom: z.coerce.date(),
      validUntil: z.coerce.date(),
    }))
    .mutation(async ({ ctx, input }) => {
      const res = await ctx.db.reservation.findFirst({
        where: { id: input.reservationId, resortId: ctx.resortId },
      });
      if (!res) throw new TRPCError({ code: "NOT_FOUND" });
      return ctx.db.roomKey.create({
        data: { ...input, resortId: ctx.resortId },
      });
    }),

  revokeKey: staffProcedure
    .input(z.object({ id: z.string(), reason: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.roomKey.update({
        where: { id: input.id },
        data: { isActive: false, revokedAt: new Date(), revokedReason: input.reason ?? null },
      });
    }),
});
