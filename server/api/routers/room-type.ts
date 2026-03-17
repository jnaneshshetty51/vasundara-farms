import { z } from "zod";
import { createTRPCRouter, staffProcedure, createPermissionProcedure } from "@/server/api/trpc";
import { TRPCError } from "@trpc/server";

const roomTypeSchema = z.object({
  name: z.string().min(2),
  code: z.string().optional(),
  description: z.string().optional(),
  maxOccupancy: z.number().int().min(1).default(2),
  maxAdults: z.number().int().min(1).default(2),
  maxChildren: z.number().int().min(0).default(2),
  bedType: z.enum(["SINGLE", "DOUBLE", "QUEEN", "KING", "TWIN", "BUNK", "SOFA_BED"]).default("DOUBLE"),
  sizeSqm: z.number().optional(),
  baseRate: z.number().min(0),
  extraAdultRate: z.number().min(0).default(0),
  extraChildRate: z.number().min(0).default(0),
  imageUrls: z.array(z.string()).default([]),
  amenityIds: z.array(z.string()).default([]),
});

export const roomTypeRouter = createTRPCRouter({
  list: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.roomType.findMany({
      where: { resortId: ctx.resortId! },
      include: {
        amenities: { include: { amenity: true } },
        _count: { select: { rooms: true } },
      },
      orderBy: { name: "asc" },
    });
  }),

  listWithAvailability: staffProcedure
    .input(z.object({
      checkInDate: z.date(),
      checkOutDate: z.date(),
      adults: z.number().int().min(1).default(1),
      children: z.number().int().min(0).default(0),
    }))
    .query(async ({ ctx, input }) => {
      const roomTypes = await ctx.db.roomType.findMany({
        where: { resortId: ctx.resortId!, isActive: true },
        include: {
          amenities: { include: { amenity: true } },
          rooms: {
            where: { isActive: true },
            include: {
              reservationRooms: {
                where: {
                  OR: [
                    {
                      checkInDate: { lt: input.checkOutDate },
                      checkOutDate: { gt: input.checkInDate },
                    },
                  ],
                  reservation: {
                    status: { in: ["CONFIRMED", "CHECKED_IN"] },
                  },
                },
              },
            },
          },
        },
      });

      return roomTypes.map((rt) => {
        const totalRooms = rt.rooms.length;
        const bookedRooms = rt.rooms.filter((r) => r.reservationRooms.length > 0).length;
        return {
          ...rt,
          totalRooms,
          availableRooms: totalRooms - bookedRooms,
        };
      });
    }),

  getById: staffProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const rt = await ctx.db.roomType.findFirst({
        where: { id: input.id, resortId: ctx.resortId! },
        include: {
          amenities: { include: { amenity: true } },
          rooms: { orderBy: { number: "asc" } },
          rateEntries: { include: { ratePlan: true } },
        },
      });
      if (!rt) throw new TRPCError({ code: "NOT_FOUND" });
      return rt;
    }),

  create: createPermissionProcedure("rooms", "create")
    .input(roomTypeSchema)
    .mutation(async ({ ctx, input }) => {
      const { amenityIds, ...data } = input;
      return ctx.db.roomType.create({
        data: {
          ...data,
          resortId: ctx.resortId!,
          amenities: {
            create: amenityIds.map((id) => ({ amenityId: id })),
          },
        },
        include: { amenities: { include: { amenity: true } } },
      });
    }),

  update: createPermissionProcedure("rooms", "edit")
    .input(z.object({ id: z.string() }).merge(roomTypeSchema.partial()))
    .mutation(async ({ ctx, input }) => {
      const { id, amenityIds, ...data } = input;
      const rt = await ctx.db.roomType.findFirst({ where: { id, resortId: ctx.resortId! } });
      if (!rt) throw new TRPCError({ code: "NOT_FOUND" });

      if (amenityIds !== undefined) {
        await ctx.db.roomTypeAmenity.deleteMany({ where: { roomTypeId: id } });
      }

      return ctx.db.roomType.update({
        where: { id },
        data: {
          ...data,
          ...(amenityIds !== undefined && {
            amenities: { create: amenityIds.map((aId) => ({ amenityId: aId })) },
          }),
        },
        include: { amenities: { include: { amenity: true } } },
      });
    }),

  delete: createPermissionProcedure("rooms", "delete")
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const rt = await ctx.db.roomType.findFirst({ where: { id: input.id, resortId: ctx.resortId! } });
      if (!rt) throw new TRPCError({ code: "NOT_FOUND" });
      return ctx.db.roomType.update({ where: { id: input.id }, data: { isActive: false } });
    }),
});
