import { z } from "zod";
import { createTRPCRouter, staffProcedure, createPermissionProcedure } from "@/server/api/trpc";
import { TRPCError } from "@trpc/server";
import { type RoomStatus } from "@prisma/client";

export const roomRouter = createTRPCRouter({
  list: staffProcedure
    .input(z.object({
      status: z.enum(["AVAILABLE", "OCCUPIED", "DIRTY", "CLEANING", "INSPECTING", "MAINTENANCE", "OUT_OF_ORDER"]).optional(),
      roomTypeId: z.string().optional(),
      buildingId: z.string().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.db.room.findMany({
        where: {
          resortId: ctx.resortId!,
          isActive: true,
          ...(input?.status && { status: input.status }),
          ...(input?.roomTypeId && { roomTypeId: input.roomTypeId }),
          ...(input?.buildingId && { buildingId: input.buildingId }),
        },
        include: {
          roomType: true,
          building: true,
          reservationRooms: {
            where: { reservation: { status: { in: ["CONFIRMED", "CHECKED_IN"] } } },
            include: {
              reservation: { include: { guest: true } },
            },
            orderBy: { checkInDate: "asc" },
            take: 1,
          },
          housekeepingTasks: {
            where: {
              status: { in: ["PENDING", "ASSIGNED", "IN_PROGRESS"] },
              scheduledDate: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
            },
            take: 1,
          },
        },
        orderBy: { number: "asc" },
      });
    }),

  getRoomRack: staffProcedure.query(async ({ ctx }) => {
    const rooms = await ctx.db.room.findMany({
      where: { resortId: ctx.resortId!, isActive: true },
      include: {
        roomType: true,
        building: true,
        floorObj: true,
        reservationRooms: {
          where: { reservation: { status: { in: ["CONFIRMED", "CHECKED_IN"] } } },
          include: { reservation: { include: { guest: true } } },
          orderBy: { checkInDate: "asc" },
          take: 1,
        },
        housekeepingTasks: {
          where: {
            status: { in: ["PENDING", "ASSIGNED", "IN_PROGRESS", "INSPECTING"] },
            scheduledDate: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
          },
          take: 1,
        },
      },
      orderBy: [{ buildingId: "asc" }, { floor: "asc" }, { number: "asc" }],
    });

    // Group by building → floor
    const grouped: Record<string, Record<number, typeof rooms>> = {};
    for (const room of rooms) {
      const building = room.building?.name ?? "Main";
      const floor = room.floor ?? 1;
      if (!grouped[building]) grouped[building] = {};
      if (!grouped[building][floor]) grouped[building][floor] = [];
      grouped[building][floor].push(room);
    }

    return { rooms, grouped };
  }),

  getById: staffProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const room = await ctx.db.room.findFirst({
        where: { id: input.id, resortId: ctx.resortId! },
        include: {
          roomType: { include: { amenities: { include: { amenity: true } } } },
          building: true,
          floorObj: true,
          reservationRooms: {
            include: { reservation: { include: { guest: true } } },
            orderBy: { checkInDate: "desc" },
            take: 10,
          },
          housekeepingTasks: {
            orderBy: { scheduledDate: "desc" },
            take: 10,
          },
          workOrders: {
            where: { status: { not: "CANCELLED" } },
            orderBy: { createdAt: "desc" },
            take: 10,
          },
        },
      });
      if (!room) throw new TRPCError({ code: "NOT_FOUND" });
      return room;
    }),

  create: createPermissionProcedure("rooms", "create")
    .input(z.object({
      number: z.string(),
      roomTypeId: z.string(),
      buildingId: z.string().optional(),
      floorId: z.string().optional(),
      floor: z.number().int().optional(),
      view: z.enum(["GARDEN", "POOL", "SEA", "MOUNTAIN", "CITY", "COURTYARD", "NONE"]).default("NONE"),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.room.findUnique({
        where: { resortId_number: { resortId: ctx.resortId!, number: input.number } },
      });
      if (existing) throw new TRPCError({ code: "CONFLICT", message: `Room ${input.number} already exists` });

      return ctx.db.room.create({ data: { ...input, resortId: ctx.resortId! } });
    }),

  update: createPermissionProcedure("rooms", "edit")
    .input(z.object({
      id: z.string(),
      roomTypeId: z.string().optional(),
      buildingId: z.string().optional(),
      floorId: z.string().optional(),
      floor: z.number().int().optional(),
      view: z.enum(["GARDEN", "POOL", "SEA", "MOUNTAIN", "CITY", "COURTYARD", "NONE"]).optional(),
      notes: z.string().optional(),
      isActive: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      return ctx.db.room.update({ where: { id }, data });
    }),

  updateStatus: staffProcedure
    .input(z.object({
      id: z.string(),
      status: z.enum(["AVAILABLE", "OCCUPIED", "DIRTY", "CLEANING", "INSPECTING", "MAINTENANCE", "OUT_OF_ORDER"]),
      isDND: z.boolean().optional(),
      isMUR: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      const room = await ctx.db.room.findFirst({ where: { id, resortId: ctx.resortId! } });
      if (!room) throw new TRPCError({ code: "NOT_FOUND" });
      return ctx.db.room.update({ where: { id }, data });
    }),

  bulkUpdateStatus: createPermissionProcedure("rooms", "edit")
    .input(z.object({
      roomIds: z.array(z.string()),
      status: z.enum(["AVAILABLE", "OCCUPIED", "DIRTY", "CLEANING", "INSPECTING", "MAINTENANCE", "OUT_OF_ORDER"]),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.room.updateMany({
        where: { id: { in: input.roomIds }, resortId: ctx.resortId! },
        data: { status: input.status as RoomStatus },
      });
    }),

  checkAvailability: staffProcedure
    .input(z.object({
      roomTypeId: z.string(),
      checkInDate: z.date(),
      checkOutDate: z.date(),
    }))
    .query(async ({ ctx, input }) => {
      const rooms = await ctx.db.room.findMany({
        where: {
          resortId: ctx.resortId!,
          roomTypeId: input.roomTypeId,
          isActive: true,
          status: { notIn: ["OUT_OF_ORDER", "MAINTENANCE"] },
        },
        include: {
          reservationRooms: {
            where: {
              checkInDate: { lt: input.checkOutDate },
              checkOutDate: { gt: input.checkInDate },
              reservation: { status: { in: ["CONFIRMED", "CHECKED_IN"] } },
            },
          },
        },
      });

      return rooms.filter((r) => r.reservationRooms.length === 0);
    }),

  // Buildings
  listBuildings: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.building.findMany({
      where: { resortId: ctx.resortId! },
      include: { floors: { orderBy: { number: "asc" } }, _count: { select: { rooms: true } } },
      orderBy: { name: "asc" },
    });
  }),

  createBuilding: createPermissionProcedure("rooms", "create")
    .input(z.object({ name: z.string().min(1), code: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.building.create({ data: { ...input, resortId: ctx.resortId! } });
    }),

  createFloor: createPermissionProcedure("rooms", "create")
    .input(z.object({ buildingId: z.string(), number: z.number().int(), name: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.floor.create({ data: input });
    }),

  // Amenities
  listAmenities: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.roomAmenity.findMany({ where: { resortId: ctx.resortId! }, orderBy: { name: "asc" } });
  }),

  createAmenity: createPermissionProcedure("rooms", "create")
    .input(z.object({ name: z.string(), icon: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.roomAmenity.create({ data: { ...input, resortId: ctx.resortId! } });
    }),
});
