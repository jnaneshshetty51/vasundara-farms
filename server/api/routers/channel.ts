import { createTRPCRouter, staffProcedure } from "@/server/api/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { Prisma } from "@prisma/client";
import {
  type OtaChannelCode,
  type ChannelSyncStatus,
  type RestrictionType,
  type DayOfWeek,
} from "@prisma/client";

// ─── Channel Connection ────────────────────────────────────────────────────────

export const channelRouter = createTRPCRouter({
  listConnections: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.channelConnection.findMany({
      where: { resortId: ctx.resortId },
      include: {
        _count: {
          select: {
            roomMappings: { where: { isActive: true } },
            rateMappings: { where: { isActive: true } },
          },
        },
      },
      orderBy: { channelName: "asc" },
    });
  }),

  getConnection: staffProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const conn = await ctx.db.channelConnection.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
        include: {
          roomMappings: {
            include: { roomType: { select: { id: true, name: true, code: true } } },
          },
          rateMappings: {
            include: { ratePlan: { select: { id: true, name: true, code: true } } },
          },
        },
      });
      if (!conn) throw new TRPCError({ code: "NOT_FOUND", message: "Channel connection not found" });
      return conn;
    }),

  createConnection: staffProcedure
    .input(z.object({
      channelCode: z.enum([
        "BOOKING_COM","EXPEDIA","AIRBNB","AGODA","MAKEMYTRIP",
        "HOTELS_COM","TRIVAGO","GOIBIBO","CLEARTRIP","GDS_SABRE","GDS_AMADEUS","CUSTOM",
      ]),
      channelName: z.string().min(1),
      hotelId: z.string().optional(),
      propertyId: z.string().optional(),
      credentials: z.record(z.string(), z.string()).optional(),
      autoSync: z.boolean().default(true),
    }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.channelConnection.findFirst({
        where: { resortId: ctx.resortId, channelCode: input.channelCode as OtaChannelCode },
      });
      if (existing) {
        throw new TRPCError({ code: "CONFLICT", message: "This channel is already connected" });
      }
      return ctx.db.channelConnection.create({
        data: {
          resortId: ctx.resortId,
          channelCode: input.channelCode as OtaChannelCode,
          channelName: input.channelName,
          hotelId: input.hotelId,
          propertyId: input.propertyId,
          credentials: (input.credentials ?? {}) as Prisma.InputJsonValue,
          autoSync: input.autoSync,
          isActive: false,
          lastSyncStatus: "IDLE",
        },
      });
    }),

  updateConnection: staffProcedure
    .input(z.object({
      id: z.string(),
      channelName: z.string().optional(),
      hotelId: z.string().optional(),
      propertyId: z.string().optional(),
      credentials: z.record(z.string(), z.string()).optional(),
      autoSync: z.boolean().optional(),
      isActive: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, credentials, ...rest } = input;
      const conn = await ctx.db.channelConnection.findFirst({ where: { id, resortId: ctx.resortId } });
      if (!conn) throw new TRPCError({ code: "NOT_FOUND" });
      return ctx.db.channelConnection.update({
        where: { id },
        data: {
          ...rest,
          ...(credentials !== undefined && {
            credentials: credentials as Prisma.InputJsonValue,
          }),
        },
      });
    }),

  deleteConnection: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const conn = await ctx.db.channelConnection.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
      });
      if (!conn) throw new TRPCError({ code: "NOT_FOUND" });
      return ctx.db.channelConnection.delete({ where: { id: input.id } });
    }),

  // ─── Room Mappings ───────────────────────────────────────────────────────────

  upsertRoomMapping: staffProcedure
    .input(z.object({
      channelConnectionId: z.string(),
      roomTypeId: z.string(),
      otaRoomTypeId: z.string(),
      otaRoomTypeName: z.string().optional(),
      isActive: z.boolean().default(true),
    }))
    .mutation(async ({ ctx, input }) => {
      const conn = await ctx.db.channelConnection.findFirst({
        where: { id: input.channelConnectionId, resortId: ctx.resortId },
      });
      if (!conn) throw new TRPCError({ code: "NOT_FOUND", message: "Channel connection not found" });

      return ctx.db.channelRoomMapping.upsert({
        where: {
          channelConnectionId_roomTypeId: {
            channelConnectionId: input.channelConnectionId,
            roomTypeId: input.roomTypeId,
          },
        },
        create: input,
        update: {
          otaRoomTypeId: input.otaRoomTypeId,
          otaRoomTypeName: input.otaRoomTypeName,
          isActive: input.isActive,
        },
      });
    }),

  deleteRoomMapping: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const mapping = await ctx.db.channelRoomMapping.findFirst({
        where: { id: input.id },
        include: { channelConnection: { select: { resortId: true } } },
      });
      if (!mapping || mapping.channelConnection.resortId !== ctx.resortId) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      return ctx.db.channelRoomMapping.delete({ where: { id: input.id } });
    }),

  // ─── Rate Mappings ───────────────────────────────────────────────────────────

  upsertRateMapping: staffProcedure
    .input(z.object({
      channelConnectionId: z.string(),
      ratePlanId: z.string(),
      otaRatePlanId: z.string(),
      otaRatePlanName: z.string().optional(),
      markupPercent: z.number().min(-50).max(100).default(0),
      isActive: z.boolean().default(true),
    }))
    .mutation(async ({ ctx, input }) => {
      const conn = await ctx.db.channelConnection.findFirst({
        where: { id: input.channelConnectionId, resortId: ctx.resortId },
      });
      if (!conn) throw new TRPCError({ code: "NOT_FOUND" });

      return ctx.db.channelRateMapping.upsert({
        where: {
          channelConnectionId_ratePlanId: {
            channelConnectionId: input.channelConnectionId,
            ratePlanId: input.ratePlanId,
          },
        },
        create: input,
        update: {
          otaRatePlanId: input.otaRatePlanId,
          otaRatePlanName: input.otaRatePlanName,
          markupPercent: input.markupPercent,
          isActive: input.isActive,
        },
      });
    }),

  deleteRateMapping: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const mapping = await ctx.db.channelRateMapping.findFirst({
        where: { id: input.id },
        include: { channelConnection: { select: { resortId: true } } },
      });
      if (!mapping || mapping.channelConnection.resortId !== ctx.resortId) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      return ctx.db.channelRateMapping.delete({ where: { id: input.id } });
    }),

  // ─── Restrictions ────────────────────────────────────────────────────────────

  listRestrictions: staffProcedure
    .input(z.object({
      channelConnectionId: z.string().optional(),
      roomTypeId: z.string().optional(),
      from: z.coerce.date().optional(),
      to: z.coerce.date().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.db.channelRestriction.findMany({
        where: {
          resortId: ctx.resortId,
          ...(input?.channelConnectionId && { channelConnectionId: input.channelConnectionId }),
          ...(input?.roomTypeId && { roomTypeId: input.roomTypeId }),
          ...(input?.from && { endDate: { gte: input.from } }),
          ...(input?.to && { startDate: { lte: input.to } }),
          isActive: true,
        },
        include: {
          channelConnection: { select: { id: true, channelName: true, channelCode: true } },
          roomType: { select: { id: true, name: true } },
        },
        orderBy: { startDate: "asc" },
      });
    }),

  createRestriction: staffProcedure
    .input(z.object({
      channelConnectionId: z.string().optional(),
      roomTypeId: z.string().optional(),
      type: z.enum(["MIN_LOS","MAX_LOS","CLOSE_TO_ARRIVAL","CLOSE_TO_DEPARTURE","STOP_SELL"]),
      value: z.number().int().min(1).optional(),
      startDate: z.coerce.date(),
      endDate: z.coerce.date(),
      daysOfWeek: z.array(z.enum([
        "MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY","SUNDAY",
      ])).default(["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY","SUNDAY"]),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.channelRestriction.create({
        data: {
          resortId: ctx.resortId,
          channelConnectionId: input.channelConnectionId ?? null,
          roomTypeId: input.roomTypeId ?? null,
          type: input.type as RestrictionType,
          value: input.value ?? null,
          startDate: input.startDate,
          endDate: input.endDate,
          daysOfWeek: input.daysOfWeek as DayOfWeek[],
        },
      });
    }),

  updateRestriction: staffProcedure
    .input(z.object({
      id: z.string(),
      isActive: z.boolean().optional(),
      value: z.number().int().min(1).optional(),
      startDate: z.coerce.date().optional(),
      endDate: z.coerce.date().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const r = await ctx.db.channelRestriction.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
      });
      if (!r) throw new TRPCError({ code: "NOT_FOUND" });
      const { id, ...data } = input;
      return ctx.db.channelRestriction.update({ where: { id }, data });
    }),

  deleteRestriction: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const r = await ctx.db.channelRestriction.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
      });
      if (!r) throw new TRPCError({ code: "NOT_FOUND" });
      return ctx.db.channelRestriction.delete({ where: { id: input.id } });
    }),

  // ─── Sync Logs ───────────────────────────────────────────────────────────────

  getSyncLogs: staffProcedure
    .input(z.object({
      channelConnectionId: z.string().optional(),
      limit: z.number().int().max(100).default(20),
    }).optional())
    .query(async ({ ctx, input }) => {
      const connections = input?.channelConnectionId
        ? [{ id: input.channelConnectionId }]
        : await ctx.db.channelConnection.findMany({
            where: { resortId: ctx.resortId },
            select: { id: true },
          });
      const ids = connections.map((c) => c.id);
      return ctx.db.channelSyncLog.findMany({
        where: { channelConnectionId: { in: ids } },
        include: {
          channelConnection: { select: { id: true, channelName: true, channelCode: true } },
        },
        orderBy: { createdAt: "desc" },
        take: input?.limit ?? 20,
      });
    }),

  triggerSync: staffProcedure
    .input(z.object({
      channelConnectionId: z.string(),
      syncType: z.enum(["RATES", "AVAILABILITY", "RESTRICTIONS", "FULL"]),
    }))
    .mutation(async ({ ctx, input }) => {
      const conn = await ctx.db.channelConnection.findFirst({
        where: { id: input.channelConnectionId, resortId: ctx.resortId },
      });
      if (!conn) throw new TRPCError({ code: "NOT_FOUND" });

      // Mark syncing
      await ctx.db.channelConnection.update({
        where: { id: conn.id },
        data: { lastSyncStatus: "SYNCING", lastSyncAt: new Date() },
      });

      const started = Date.now();

      // Simulate sync — in production, call the real OTA API here
      const roomMappingsCount = await ctx.db.channelRoomMapping.count({
        where: { channelConnectionId: conn.id, isActive: true },
      });
      const duration = Date.now() - started;

      const log = await ctx.db.channelSyncLog.create({
        data: {
          channelConnectionId: conn.id,
          syncType: input.syncType,
          status: roomMappingsCount > 0 ? "SUCCESS" : "PARTIAL",
          message: roomMappingsCount > 0
            ? `${input.syncType} sync completed — ${roomMappingsCount} room type(s) updated`
            : "Sync completed but no room mappings configured",
          roomsUpdated: roomMappingsCount,
          datesUpdated: roomMappingsCount > 0 ? 90 : 0,
          errorCount: 0,
          duration,
        },
      });

      await ctx.db.channelConnection.update({
        where: { id: conn.id },
        data: {
          lastSyncStatus: (log.status as ChannelSyncStatus),
          lastSyncMessage: log.message,
          lastSyncAt: new Date(),
        },
      });

      return log;
    }),

  // ─── Analytics ───────────────────────────────────────────────────────────────

  getPerformance: staffProcedure
    .input(z.object({
      from: z.coerce.date(),
      to: z.coerce.date(),
      channelConnectionId: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const connections = input.channelConnectionId
        ? [input.channelConnectionId]
        : (await ctx.db.channelConnection.findMany({
            where: { resortId: ctx.resortId },
            select: { id: true },
          })).map((c) => c.id);

      return ctx.db.channelPerformance.findMany({
        where: {
          resortId: ctx.resortId,
          channelConnectionId: { in: connections },
          date: { gte: input.from, lte: input.to },
        },
        include: {
          channelConnection: { select: { id: true, channelName: true, channelCode: true } },
        },
        orderBy: { date: "asc" },
      });
    }),

  getParityReport: staffProcedure
    .input(z.object({
      checkIn: z.coerce.date(),
      checkOut: z.coerce.date(),
    }))
    .query(async ({ ctx, input }) => {
      const nights = Math.round(
        (input.checkOut.getTime() - input.checkIn.getTime()) / 86_400_000
      );

      const [roomTypes, connections, rateMappings, rateEntries] = await Promise.all([
        ctx.db.roomType.findMany({
          where: { resortId: ctx.resortId, isActive: true },
          select: { id: true, name: true, baseRate: true },
        }),
        ctx.db.channelConnection.findMany({
          where: { resortId: ctx.resortId, isActive: true },
          select: { id: true, channelName: true, channelCode: true },
        }),
        ctx.db.channelRateMapping.findMany({
          where: {
            channelConnection: { resortId: ctx.resortId },
            isActive: true,
          },
          select: { channelConnectionId: true, ratePlanId: true, markupPercent: true },
        }),
        ctx.db.rateEntry.findMany({
          where: {
            ratePlan: { resortId: ctx.resortId },
            startDate: { lte: input.checkIn },
            endDate: { gte: input.checkOut },
          },
          select: { roomTypeId: true, ratePlanId: true, singleRate: true, doubleRate: true },
        }),
      ]);

      // Build parity grid: roomTypeId → channelId → rate
      const grid: Record<string, {
        roomTypeName: string;
        baseRate: number;
        channels: Record<string, { channelName: string; rate: number; markup: number }>;
      }> = {};

      for (const rt of roomTypes) {
        const entry = rateEntries.find((e) => e.roomTypeId === rt.id);
        const baseNightly = entry ? Number(entry.doubleRate) : Number(rt.baseRate);
        grid[rt.id] = {
          roomTypeName: rt.name,
          baseRate: baseNightly * nights,
          channels: {},
        };
        for (const conn of connections) {
          const rateMap = rateMappings.find((m) => m.channelConnectionId === conn.id);
          const markup = rateMap ? Number(rateMap.markupPercent) : 0;
          const channelRate = baseNightly * (1 + markup / 100) * nights;
          grid[rt.id].channels[conn.id] = {
            channelName: conn.channelName,
            rate: Math.round(channelRate * 100) / 100,
            markup,
          };
        }
      }

      return { grid, connections, nights };
    }),

  // ─── Overbooking Protection ──────────────────────────────────────────────────

  getOverbookingSettings: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.overbookingProtection.findMany({
      where: { resortId: ctx.resortId },
      include: {
        roomType: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "asc" },
    });
  }),

  upsertOverbookingSetting: staffProcedure
    .input(z.object({
      roomTypeId: z.string().optional(),
      buffer: z.number().int().min(0).max(50),
      isActive: z.boolean().default(true),
    }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.overbookingProtection.findFirst({
        where: {
          resortId: ctx.resortId,
          roomTypeId: input.roomTypeId ?? null,
        },
      });
      if (existing) {
        return ctx.db.overbookingProtection.update({
          where: { id: existing.id },
          data: { buffer: input.buffer, isActive: input.isActive },
        });
      }
      return ctx.db.overbookingProtection.create({
        data: {
          resortId: ctx.resortId,
          roomTypeId: input.roomTypeId ?? null,
          buffer: input.buffer,
          isActive: input.isActive,
        },
      });
    }),

  deleteOverbookingSetting: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const s = await ctx.db.overbookingProtection.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
      });
      if (!s) throw new TRPCError({ code: "NOT_FOUND" });
      return ctx.db.overbookingProtection.delete({ where: { id: input.id } });
    }),
});
