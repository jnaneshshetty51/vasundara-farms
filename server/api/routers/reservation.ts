import { createTRPCRouter, staffProcedure } from "@/server/api/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { type BookingSource } from "@prisma/client";

const reservationRoomInput = z.object({
  roomTypeId: z.string(),
  roomId: z.string().optional(),
  ratePlanId: z.string().optional(),
  checkInDate: z.coerce.date(),
  checkOutDate: z.coerce.date(),
  adults: z.number().int().min(1).default(1),
  children: z.number().int().min(0).default(0),
  ratePerNight: z.number().min(0),
});

export const reservationRouter = createTRPCRouter({
  // ─── List ────────────────────────────────────────────────────
  list: staffProcedure
    .input(
      z.object({
        status: z.enum(["INQUIRY", "CONFIRMED", "CHECKED_IN", "CHECKED_OUT", "CANCELLED", "NO_SHOW", "WAITLISTED"]).optional(),
        search: z.string().optional(),
        checkInFrom: z.coerce.date().optional(),
        checkInTo: z.coerce.date().optional(),
        source: z.enum([
          "DIRECT_WALK_IN", "DIRECT_PHONE", "DIRECT_EMAIL", "WEBSITE",
          "OTA_BOOKING", "OTA_EXPEDIA", "OTA_AGODA", "OTA_AIRBNB",
          "TRAVEL_AGENT", "CORPORATE", "GDS", "OTHER",
        ]).optional(),
        cursor: z.string().optional(),
        limit: z.number().min(1).max(100).default(50),
      }).optional()
    )
    .query(async ({ ctx, input }) => {
      const { status, search, checkInFrom, checkInTo, source, cursor, limit = 50 } = input ?? {};

      const where = {
        resortId: ctx.resortId,
        ...(status && { status }),
        ...(source && { source: source as BookingSource }),
        ...(checkInFrom || checkInTo
          ? {
              reservationRooms: {
                some: {
                  checkInDate: {
                    ...(checkInFrom && { gte: checkInFrom }),
                    ...(checkInTo && { lte: checkInTo }),
                  },
                },
              },
            }
          : {}),
        ...(search && {
          OR: [
            { confirmationNo: { contains: search, mode: "insensitive" as const } },
            { guest: { firstName: { contains: search, mode: "insensitive" as const } } },
            { guest: { lastName: { contains: search, mode: "insensitive" as const } } },
            { guest: { phone: { contains: search, mode: "insensitive" as const } } },
          ],
        }),
      };

      const reservations = await ctx.db.reservation.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: limit + 1,
        ...(cursor && { cursor: { id: cursor }, skip: 1 }),
        include: {
          guest: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
              isVIP: true,
              loyaltyTier: true,
            },
          },
          reservationRooms: {
            include: {
              roomType: { select: { name: true } },
              room: { select: { number: true } },
            },
          },
        },
      });

      const hasMore = reservations.length > limit;
      if (hasMore) reservations.pop();

      return {
        reservations,
        nextCursor: hasMore ? reservations[reservations.length - 1]?.id : undefined,
      };
    }),

  // ─── Get by ID ───────────────────────────────────────────────
  getById: staffProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const reservation = await ctx.db.reservation.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
        include: {
          guest: {
            include: {
              preferences: true,
              corporateAccount: { select: { id: true, companyName: true } },
            },
          },
          reservationRooms: {
            include: {
              roomType: true,
              room: { include: { building: true, floorObj: true } },
              ratePlan: true,
            },
          },
          folios: {
            include: {
              items: { orderBy: { postedAt: "desc" } },
              payments: { orderBy: { paidAt: "desc" } },
            },
          },
          advanceDeposits: true,
          guestRequests: { orderBy: { createdAt: "desc" } },
          groupReservation: { select: { id: true, groupName: true } },
        },
      });

      if (!reservation) throw new TRPCError({ code: "NOT_FOUND", message: "Reservation not found" });
      return reservation;
    }),

  // ─── Create ──────────────────────────────────────────────────
  create: staffProcedure
    .input(
      z.object({
        guestId: z.string(),
        source: z.enum([
          "DIRECT_WALK_IN", "DIRECT_PHONE", "DIRECT_EMAIL", "WEBSITE",
          "OTA_BOOKING", "OTA_EXPEDIA", "OTA_AGODA", "OTA_AIRBNB",
          "TRAVEL_AGENT", "CORPORATE", "GDS", "OTHER",
        ]).default("DIRECT_PHONE"),
        status: z.enum(["INQUIRY", "CONFIRMED"]).default("CONFIRMED"),
        specialRequests: z.string().optional(),
        cancellationPolicyId: z.string().optional(),
        groupReservationId: z.string().optional(),
        corporateAccountId: z.string().optional(),
        rooms: z.array(reservationRoomInput).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { rooms, ...reservationData } = input;

      // Verify guest belongs to this resort
      const guest = await ctx.db.guest.findFirst({
        where: { id: input.guestId, resortId: ctx.resortId },
      });
      if (!guest) throw new TRPCError({ code: "NOT_FOUND", message: "Guest not found" });

      // Check blacklist
      if (guest.isBlacklisted) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Guest is blacklisted" });
      }

      // Validate room availability for each requested room type
      for (const room of rooms) {
        const nights = Math.ceil(
          (room.checkOutDate.getTime() - room.checkInDate.getTime()) / (1000 * 60 * 60 * 24)
        );
        if (nights < 1) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Check-out must be after check-in" });
        }

        if (room.roomId) {
          // Verify room is not already booked for these dates
          const conflict = await ctx.db.reservationRoom.findFirst({
            where: {
              roomId: room.roomId,
              reservation: {
                resortId: ctx.resortId,
                status: { in: ["CONFIRMED", "CHECKED_IN"] },
              },
              AND: [
                { checkInDate: { lt: room.checkOutDate } },
                { checkOutDate: { gt: room.checkInDate } },
              ],
            },
          });
          if (conflict) {
            throw new TRPCError({
              code: "CONFLICT",
              message: "Room is already booked for the selected dates",
            });
          }
        }
      }

      // Generate confirmation number
      const confirmationNo = generateConfirmationNo();

      // Calculate totals from first room dates (primary stay)
      const firstRoom = rooms[0]!;
      const primaryNights = Math.ceil(
        (firstRoom.checkOutDate.getTime() - firstRoom.checkInDate.getTime()) / (1000 * 60 * 60 * 24)
      );

      const totalAmount = rooms.reduce((sum, r) => {
        const n = Math.ceil(
          (r.checkOutDate.getTime() - r.checkInDate.getTime()) / (1000 * 60 * 60 * 24)
        );
        return sum + r.ratePerNight * n;
      }, 0);

      const reservation = await ctx.db.$transaction(async (tx) => {
        const res = await tx.reservation.create({
          data: {
            resortId: ctx.resortId,
            guestId: reservationData.guestId,
            source: reservationData.source,
            status: reservationData.status,
            specialRequests: reservationData.specialRequests,
            cancellationPolicyId: reservationData.cancellationPolicyId,
            groupReservationId: reservationData.groupReservationId,
            confirmationNo,
            totalAmount,
            checkInDate: firstRoom.checkInDate,
            checkOutDate: firstRoom.checkOutDate,
            nights: primaryNights,
            adults: firstRoom.adults,
            children: firstRoom.children,
            reservationRooms: {
              create: rooms.map((r) => {
                const roomNights = Math.ceil(
                  (r.checkOutDate.getTime() - r.checkInDate.getTime()) / (1000 * 60 * 60 * 24)
                );
                return {
                  roomTypeId: r.roomTypeId,
                  roomId: r.roomId,
                  ratePlanId: r.ratePlanId ?? "DEFAULT",
                  checkInDate: r.checkInDate,
                  checkOutDate: r.checkOutDate,
                  adults: r.adults,
                  children: r.children,
                  ratePerNight: r.ratePerNight,
                  nights: roomNights,
                  totalRoomCharge: r.ratePerNight * roomNights,
                };
              }),
            },
          },
          include: {
            guest: true,
            reservationRooms: {
              include: {
                roomType: { select: { name: true } },
                room: { select: { number: true } },
              },
            },
          },
        });

        // Create primary folio (Folio has no guestId field)
        await tx.folio.create({
          data: {
            resortId: ctx.resortId,
            reservationId: res.id,
            type: "PRIMARY",
            status: "OPEN",
          },
        });

        return res;
      });

      return reservation;
    }),

  // ─── Check Availability ───────────────────────────────────────
  checkAvailability: staffProcedure
    .input(
      z.object({
        roomTypeId: z.string(),
        checkInDate: z.coerce.date(),
        checkOutDate: z.coerce.date(),
        excludeReservationId: z.string().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const bookedRoomIds = await ctx.db.reservationRoom.findMany({
        where: {
          roomTypeId: input.roomTypeId,
          reservation: {
            resortId: ctx.resortId,
            status: { in: ["CONFIRMED", "CHECKED_IN"] },
            ...(input.excludeReservationId && { id: { not: input.excludeReservationId } }),
          },
          AND: [
            { checkInDate: { lt: input.checkOutDate } },
            { checkOutDate: { gt: input.checkInDate } },
          ],
          roomId: { not: null },
        },
        select: { roomId: true },
      });

      const bookedIds = bookedRoomIds.map((r) => r.roomId).filter(Boolean) as string[];

      const availableRooms = await ctx.db.room.findMany({
        where: {
          resortId: ctx.resortId,
          roomTypeId: input.roomTypeId,
          status: { in: ["AVAILABLE", "DIRTY"] },
          id: { notIn: bookedIds },
        },
        include: {
          building: true,
          floorObj: true,
        },
        orderBy: { number: "asc" },
      });

      return availableRooms;
    }),

  // ─── Assign Room ──────────────────────────────────────────────
  assignRoom: staffProcedure
    .input(
      z.object({
        reservationRoomId: z.string(),
        roomId: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const resRoom = await ctx.db.reservationRoom.findFirst({
        where: {
          id: input.reservationRoomId,
          reservation: { resortId: ctx.resortId },
        },
        include: { reservation: true },
      });
      if (!resRoom) throw new TRPCError({ code: "NOT_FOUND", message: "Reservation room not found" });

      // Verify room is available
      const conflict = await ctx.db.reservationRoom.findFirst({
        where: {
          roomId: input.roomId,
          id: { not: input.reservationRoomId },
          reservation: {
            resortId: ctx.resortId,
            status: { in: ["CONFIRMED", "CHECKED_IN"] },
          },
          AND: [
            { checkInDate: { lt: resRoom.checkOutDate } },
            { checkOutDate: { gt: resRoom.checkInDate } },
          ],
        },
      });
      if (conflict) {
        throw new TRPCError({ code: "CONFLICT", message: "Room is not available for these dates" });
      }

      return ctx.db.reservationRoom.update({
        where: { id: input.reservationRoomId },
        data: { roomId: input.roomId },
      });
    }),

  // ─── Check In ────────────────────────────────────────────────
  checkIn: staffProcedure
    .input(
      z.object({
        reservationId: z.string(),
        checkedInAt: z.coerce.date().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const reservation = await ctx.db.reservation.findFirst({
        where: { id: input.reservationId, resortId: ctx.resortId },
        include: { reservationRooms: true },
      });
      if (!reservation) throw new TRPCError({ code: "NOT_FOUND", message: "Reservation not found" });
      if (reservation.status !== "CONFIRMED") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Cannot check in a reservation with status ${reservation.status}`,
        });
      }

      // Verify all rooms are assigned
      const unassigned = reservation.reservationRooms.filter((r) => !r.roomId);
      if (unassigned.length > 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "All rooms must be assigned before check-in" });
      }

      return ctx.db.$transaction(async (tx) => {
        // Update reservation status
        const updated = await tx.reservation.update({
          where: { id: input.reservationId },
          data: {
            status: "CHECKED_IN",
            checkedInAt: input.checkedInAt ?? new Date(),
          },
        });

        // Update all assigned rooms to OCCUPIED
        for (const rr of reservation.reservationRooms) {
          if (rr.roomId) {
            await tx.room.update({
              where: { id: rr.roomId },
              data: { status: "OCCUPIED" },
            });
          }
        }

        return updated;
      });
    }),

  // ─── Check Out ───────────────────────────────────────────────
  checkOut: staffProcedure
    .input(
      z.object({
        reservationId: z.string(),
        checkedOutAt: z.coerce.date().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const reservation = await ctx.db.reservation.findFirst({
        where: { id: input.reservationId, resortId: ctx.resortId },
        include: {
          reservationRooms: true,
          folios: { where: { status: "OPEN" } },
        },
      });
      if (!reservation) throw new TRPCError({ code: "NOT_FOUND", message: "Reservation not found" });
      if (reservation.status !== "CHECKED_IN") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Reservation is not checked in",
        });
      }

      return ctx.db.$transaction(async (tx) => {
        const updated = await tx.reservation.update({
          where: { id: input.reservationId },
          data: {
            status: "CHECKED_OUT",
            checkedOutAt: input.checkedOutAt ?? new Date(),
          },
        });

        // Update rooms to DIRTY (needs housekeeping)
        for (const rr of reservation.reservationRooms) {
          if (rr.roomId) {
            await tx.room.update({
              where: { id: rr.roomId },
              data: { status: "DIRTY" },
            });

            // Auto-create checkout housekeeping task
            await tx.housekeepingTask.create({
              data: {
                resortId: ctx.resortId,
                roomId: rr.roomId,
                type: "CHECKOUT_CLEAN",
                status: "PENDING",
                scheduledDate: new Date(),
                notes: `Checkout clean for reservation ${reservation.confirmationNo}`,
              },
            });
          }
        }

        // Close all open folios
        for (const folio of reservation.folios) {
          await tx.folio.update({
            where: { id: folio.id },
            data: { status: "CLOSED" },
          });
        }

        return updated;
      });
    }),

  // ─── Cancel ──────────────────────────────────────────────────
  cancel: staffProcedure
    .input(
      z.object({
        reservationId: z.string(),
        reason: z.string().optional(),
        cancellationCharge: z.number().min(0).default(0),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const reservation = await ctx.db.reservation.findFirst({
        where: { id: input.reservationId, resortId: ctx.resortId },
        include: { reservationRooms: true },
      });
      if (!reservation) throw new TRPCError({ code: "NOT_FOUND", message: "Reservation not found" });
      if (["CHECKED_OUT", "CANCELLED"].includes(reservation.status)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot cancel this reservation" });
      }

      return ctx.db.$transaction(async (tx) => {
        const updated = await tx.reservation.update({
          where: { id: input.reservationId },
          data: {
            status: "CANCELLED",
            cancellationReason: input.reason,
            cancelledAt: new Date(),
          },
        });

        // Free up rooms if they were occupied
        if (reservation.status === "CHECKED_IN") {
          for (const rr of reservation.reservationRooms) {
            if (rr.roomId) {
              await tx.room.update({
                where: { id: rr.roomId },
                data: { status: "DIRTY" },
              });
            }
          }
        }

        return updated;
      });
    }),

  // ─── Mark No Show ────────────────────────────────────────────
  markNoShow: staffProcedure
    .input(z.object({ reservationId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const reservation = await ctx.db.reservation.findFirst({
        where: { id: input.reservationId, resortId: ctx.resortId },
      });
      if (!reservation) throw new TRPCError({ code: "NOT_FOUND", message: "Reservation not found" });
      if (reservation.status !== "CONFIRMED") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Only confirmed reservations can be marked as no-show" });
      }

      return ctx.db.reservation.update({
        where: { id: input.reservationId },
        data: { status: "NO_SHOW" },
      });
    }),

  // ─── Update ──────────────────────────────────────────────────
  update: staffProcedure
    .input(
      z.object({
        id: z.string(),
        source: z.enum([
          "DIRECT_WALK_IN", "DIRECT_PHONE", "DIRECT_EMAIL", "WEBSITE",
          "OTA_BOOKING", "OTA_EXPEDIA", "OTA_AGODA", "OTA_AIRBNB",
          "TRAVEL_AGENT", "CORPORATE", "GDS", "OTHER",
        ]).optional(),
        specialRequests: z.string().optional(),
        status: z.enum(["INQUIRY", "CONFIRMED", "WAITLISTED"]).optional(),
        cancellationPolicyId: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      const reservation = await ctx.db.reservation.findFirst({
        where: { id, resortId: ctx.resortId },
      });
      if (!reservation) throw new TRPCError({ code: "NOT_FOUND", message: "Reservation not found" });

      return ctx.db.reservation.update({ where: { id }, data });
    }),

  // ─── Add Deposit ─────────────────────────────────────────────
  addDeposit: staffProcedure
    .input(
      z.object({
        reservationId: z.string(),
        amount: z.number().min(0.01),
        method: z.enum(["CASH", "CREDIT_CARD", "DEBIT_CARD", "UPI", "BANK_TRANSFER", "STRIPE"]),
        transactionRef: z.string().optional(),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const reservation = await ctx.db.reservation.findFirst({
        where: { id: input.reservationId, resortId: ctx.resortId },
        include: { folios: { where: { type: "PRIMARY" } } },
      });
      if (!reservation) throw new TRPCError({ code: "NOT_FOUND", message: "Reservation not found" });

      const primaryFolio = reservation.folios[0];
      if (!primaryFolio) throw new TRPCError({ code: "NOT_FOUND", message: "Primary folio not found" });

      return ctx.db.$transaction(async (tx) => {
        const deposit = await tx.advanceDeposit.create({
          data: {
            reservationId: input.reservationId,
            amount: input.amount,
            method: input.method,
            transactionRef: input.transactionRef,
            notes: input.notes,
          },
        });

        // Post to folio as advance deposit
        await tx.folioItem.create({
          data: {
            folioId: primaryFolio.id,
            type: "ADVANCE_DEPOSIT",
            description: `Advance deposit (${input.method})`,
            qty: 1,
            unitPrice: -input.amount, // negative = credit
            subtotal: -input.amount,
            total: -input.amount,
          },
        });

        // Update reservation deposit amount
        await tx.reservation.update({
          where: { id: input.reservationId },
          data: { depositPaid: { increment: input.amount } },
        });

        return deposit;
      });
    }),

  // ─── Get Today's Arrivals ────────────────────────────────────
  getArrivals: staffProcedure
    .input(z.object({ date: z.coerce.date().optional() }))
    .query(async ({ ctx, input }) => {
      const date = input.date ?? new Date();
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);

      return ctx.db.reservation.findMany({
        where: {
          resortId: ctx.resortId,
          status: { in: ["CONFIRMED", "CHECKED_IN"] },
          reservationRooms: {
            some: { checkInDate: { gte: start, lte: end } },
          },
        },
        include: {
          guest: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phone: true,
              isVIP: true,
              loyaltyTier: true,
            },
          },
          reservationRooms: {
            include: {
              roomType: { select: { name: true } },
              room: { select: { number: true } },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      });
    }),

  // ─── Get Today's Departures ──────────────────────────────────
  getDepartures: staffProcedure
    .input(z.object({ date: z.coerce.date().optional() }))
    .query(async ({ ctx, input }) => {
      const date = input.date ?? new Date();
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);

      return ctx.db.reservation.findMany({
        where: {
          resortId: ctx.resortId,
          status: { in: ["CHECKED_IN"] },
          reservationRooms: {
            some: { checkOutDate: { gte: start, lte: end } },
          },
        },
        include: {
          guest: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phone: true,
              isVIP: true,
            },
          },
          reservationRooms: {
            include: {
              roomType: { select: { name: true } },
              room: { select: { number: true } },
            },
          },
          folios: {
            where: { status: "OPEN" },
            select: { id: true },
          },
        },
        orderBy: { createdAt: "asc" },
      });
    }),

  // ─── Get In-House Guests ──────────────────────────────────────
  getInHouse: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.reservation.findMany({
      where: { resortId: ctx.resortId, status: "CHECKED_IN" },
      include: {
        guest: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
            isVIP: true,
            loyaltyTier: true,
          },
        },
        reservationRooms: {
          include: {
            roomType: { select: { name: true } },
            room: { select: { number: true } },
          },
        },
      },
      orderBy: { checkedInAt: "asc" },
    });
  }),

  // ─── Group Reservations ───────────────────────────────────────
  listGroups: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.groupReservation.findMany({
      where: { resortId: ctx.resortId },
      include: {
        reservations: {
          select: {
            id: true,
            confirmationNo: true,
            status: true,
            totalAmount: true,
            reservationRooms: { select: { id: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }),

  createGroup: staffProcedure
    .input(z.object({
      groupName: z.string().min(1),
      contactName: z.string().optional(),
      phone: z.string().optional(),
      email: z.string().optional(),
      totalRooms: z.number().int().min(1),
      checkInDate: z.coerce.date(),
      checkOutDate: z.coerce.date(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.groupReservation.create({
        data: { ...input, resortId: ctx.resortId },
      });
    }),

  linkToGroup: staffProcedure
    .input(z.object({
      reservationId: z.string(),
      groupReservationId: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      const group = await ctx.db.groupReservation.findFirst({
        where: { id: input.groupReservationId, resortId: ctx.resortId },
      });
      if (!group) throw new TRPCError({ code: "NOT_FOUND", message: "Group not found" });
      return ctx.db.reservation.update({
        where: { id: input.reservationId, resortId: ctx.resortId },
        data: { groupReservationId: input.groupReservationId },
      });
    }),

  // ─── Get Calendar ─────────────────────────────────────────────
  getCalendar: staffProcedure
    .input(
      z.object({
        from: z.coerce.date(),
        to: z.coerce.date(),
        roomTypeId: z.string().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      return ctx.db.reservationRoom.findMany({
        where: {
          reservation: {
            resortId: ctx.resortId,
            status: { in: ["CONFIRMED", "CHECKED_IN", "INQUIRY"] },
          },
          ...(input.roomTypeId && { roomTypeId: input.roomTypeId }),
          AND: [
            { checkInDate: { lt: input.to } },
            { checkOutDate: { gt: input.from } },
          ],
        },
        include: {
          reservation: {
            include: {
              guest: {
                select: { id: true, firstName: true, lastName: true },
              },
            },
          },
          roomType: { select: { id: true, name: true } },
          room: { select: { id: true, number: true } },
        },
        orderBy: { checkInDate: "asc" },
      });
    }),
});

// Generates a confirmation number like "RES-2024-ABCD"
function generateConfirmationNo(): string {
  const year = new Date().getFullYear();
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `RES-${year}-${rand}`;
}
