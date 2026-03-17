import { createTRPCRouter, staffProcedure } from "@/server/api/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { Prisma } from "@prisma/client";

export const housekeepingRouter = createTRPCRouter({
  // ─── Get tasks for a date ─────────────────────────────────────
  getTasks: staffProcedure
    .input(
      z.object({
        date: z.coerce.date().optional(),
        status: z.enum(["PENDING", "ASSIGNED", "IN_PROGRESS", "INSPECTING", "COMPLETED", "REJECTED", "SKIPPED"]).optional(),
        assignedToId: z.string().optional(),
        roomId: z.string().optional(),
        zone: z.string().optional(),
        priority: z.enum(["LOW", "NORMAL", "HIGH"]).optional(),
      }).optional()
    )
    .query(async ({ ctx, input }) => {
      const date = input?.date ?? new Date();
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);

      return ctx.db.housekeepingTask.findMany({
        where: {
          resortId: ctx.resortId,
          scheduledDate: { gte: start, lte: end },
          ...(input?.status && { status: input.status }),
          ...(input?.assignedToId && { assignedToId: input.assignedToId }),
          ...(input?.roomId && { roomId: input.roomId }),
          ...(input?.priority && { priority: input.priority }),
          ...(input?.zone && { room: { zone: input.zone } }),
        },
        include: {
          room: {
            include: {
              roomType: { select: { name: true } },
              building: { select: { name: true } },
              floorObj: true,
            },
          },
          assignedTo: {
            include: {
              user: { select: { firstName: true, lastName: true } },
            },
          },
          inspectedBy: {
            include: {
              user: { select: { firstName: true, lastName: true } },
            },
          },
        },
        orderBy: [
          { priority: "desc" },
          { status: "asc" },
          { room: { number: "asc" } },
        ],
      });
    }),

  // ─── Room Status Board ────────────────────────────────────────
  getRoomStatusBoard: staffProcedure
    .input(z.object({ zone: z.string().optional(), buildingId: z.string().optional() }).optional())
    .query(async ({ ctx, input }) => {
      const rooms = await ctx.db.room.findMany({
        where: {
          resortId: ctx.resortId,
          isActive: true,
          ...(input?.zone && { zone: input.zone }),
          ...(input?.buildingId && { buildingId: input.buildingId }),
        },
        include: {
          roomType: { select: { name: true, code: true } },
          building: { select: { name: true } },
          housekeepingTasks: {
            where: {
              scheduledDate: {
                gte: new Date(new Date().setHours(0, 0, 0, 0)),
                lte: new Date(new Date().setHours(23, 59, 59, 999)),
              },
            },
            orderBy: { createdAt: "desc" },
            take: 1,
            include: {
              assignedTo: {
                include: { user: { select: { firstName: true, lastName: true } } },
              },
            },
          },
        },
        orderBy: [{ building: { name: "asc" } }, { floor: "asc" }, { number: "asc" }],
      });

      return rooms.map((r) => ({
        id: r.id,
        number: r.number,
        floor: r.floor,
        zone: r.zone,
        building: r.building?.name ?? null,
        roomTypeName: r.roomType.name,
        status: r.status,
        isDND: r.isDND,
        isMUR: r.isMUR,
        currentTask: r.housekeepingTasks[0] ?? null,
      }));
    }),

  // ─── Assign task to staff ─────────────────────────────────────
  assignTask: staffProcedure
    .input(z.object({ taskId: z.string(), staffId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const task = await ctx.db.housekeepingTask.findFirst({
        where: { id: input.taskId, resortId: ctx.resortId },
      });
      if (!task) throw new TRPCError({ code: "NOT_FOUND", message: "Task not found" });
      return ctx.db.housekeepingTask.update({
        where: { id: input.taskId },
        data: { assignedToId: input.staffId, status: "ASSIGNED" },
      });
    }),

  // ─── Auto-assign tasks by zone ────────────────────────────────
  autoAssignByZone: staffProcedure
    .input(z.object({
      date: z.coerce.date().optional(),
      zone: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const date = input.date ?? new Date();
      const start = new Date(date); start.setHours(0, 0, 0, 0);
      const end = new Date(date);   end.setHours(23, 59, 59, 999);

      // Get unassigned tasks
      const tasks = await ctx.db.housekeepingTask.findMany({
        where: {
          resortId: ctx.resortId,
          status: "PENDING",
          assignedToId: null,
          scheduledDate: { gte: start, lte: end },
          ...(input.zone && { room: { zone: input.zone } }),
        },
        include: { room: { select: { zone: true } } },
        orderBy: { room: { number: "asc" } },
      });

      if (tasks.length === 0) return { assigned: 0 };

      // Get HK staff, optionally filtered by zone
      const staff = await ctx.db.staff.findMany({
        where: {
          resortId: ctx.resortId,
          isActive: true,
          role: { in: ["HOUSEKEEPING_STAFF", "HOUSEKEEPING_SUPERVISOR"] },
        },
        include: {
          _count: {
            select: {
              assignedHousekeepingTasks: {
                where: { scheduledDate: { gte: start, lte: end }, status: { not: "COMPLETED" } },
              },
            },
          },
        },
      });

      if (staff.length === 0) return { assigned: 0 };

      // Round-robin by load (least tasks first)
      const sorted = [...staff].sort(
        (a, b) => a._count.assignedHousekeepingTasks - b._count.assignedHousekeepingTasks
      );

      let assigned = 0;
      for (let i = 0; i < tasks.length; i++) {
        const s = sorted[i % sorted.length]!;
        await ctx.db.housekeepingTask.update({
          where: { id: tasks[i]!.id },
          data: { assignedToId: s.id, status: "ASSIGNED" },
        });
        s._count.assignedHousekeepingTasks++;
        assigned++;
      }

      return { assigned };
    }),

  // ─── Bulk assign tasks ────────────────────────────────────────
  bulkAssign: staffProcedure
    .input(z.object({ taskIds: z.array(z.string()), staffId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.housekeepingTask.updateMany({
        where: { id: { in: input.taskIds }, resortId: ctx.resortId },
        data: { assignedToId: input.staffId, status: "ASSIGNED" },
      });
    }),

  // ─── Update task status ───────────────────────────────────────
  updateStatus: staffProcedure
    .input(z.object({
      taskId: z.string(),
      status: z.enum(["PENDING", "ASSIGNED", "IN_PROGRESS", "INSPECTING", "COMPLETED", "REJECTED", "SKIPPED"]),
      notes: z.string().optional(),
      startedAt: z.coerce.date().optional(),
      completedAt: z.coerce.date().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const task = await ctx.db.housekeepingTask.findFirst({
        where: { id: input.taskId, resortId: ctx.resortId },
        include: { room: true },
      });
      if (!task) throw new TRPCError({ code: "NOT_FOUND", message: "Task not found" });

      return ctx.db.$transaction(async (tx) => {
        const updated = await tx.housekeepingTask.update({
          where: { id: input.taskId },
          data: {
            status: input.status,
            ...(input.notes && { notes: input.notes }),
            ...(input.startedAt && { startedAt: input.startedAt }),
            ...(input.completedAt && { completedAt: input.completedAt }),
          },
        });

        if (task.roomId) {
          if (input.status === "IN_PROGRESS") {
            await tx.room.update({ where: { id: task.roomId }, data: { status: "CLEANING" } });
          } else if (input.status === "INSPECTING") {
            await tx.room.update({ where: { id: task.roomId }, data: { status: "INSPECTING" } });
          } else if (input.status === "COMPLETED") {
            await tx.room.update({ where: { id: task.roomId }, data: { status: "AVAILABLE" } });
          }
        }

        return updated;
      });
    }),

  // ─── Update task photos ───────────────────────────────────────
  updateTaskPhotos: staffProcedure
    .input(z.object({
      taskId: z.string(),
      photoUrls: z.array(z.string().url()),
    }))
    .mutation(async ({ ctx, input }) => {
      const task = await ctx.db.housekeepingTask.findFirst({
        where: { id: input.taskId, resortId: ctx.resortId },
      });
      if (!task) throw new TRPCError({ code: "NOT_FOUND" });
      return ctx.db.housekeepingTask.update({
        where: { id: input.taskId },
        data: { photoUrls: { push: input.photoUrls } },
      });
    }),

  // ─── Update minibar from task ─────────────────────────────────
  updateMinibar: staffProcedure
    .input(z.object({
      taskId: z.string(),
      items: z.array(z.object({
        name: z.string(),
        qty: z.number().int().min(0),
        unitPrice: z.number().min(0),
      })),
    }))
    .mutation(async ({ ctx, input }) => {
      const task = await ctx.db.housekeepingTask.findFirst({
        where: { id: input.taskId, resortId: ctx.resortId },
        select: { roomId: true },
      });
      if (!task) throw new TRPCError({ code: "NOT_FOUND" });
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return ctx.db.minibarRecord.upsert({
        where: { roomId_date: { roomId: task.roomId, date: today } },
        create: {
          roomId: task.roomId,
          date: today,
          items: input.items as Prisma.InputJsonValue,
          checkedBy: ctx.staffId,
          checkedAt: new Date(),
        },
        update: {
          items: input.items as Prisma.InputJsonValue,
          checkedBy: ctx.staffId,
          checkedAt: new Date(),
        },
      });
    }),

  // ─── Complete inspection ──────────────────────────────────────
  completeInspection: staffProcedure
    .input(z.object({
      taskId: z.string(),
      passed: z.boolean(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const task = await ctx.db.housekeepingTask.findFirst({
        where: { id: input.taskId, resortId: ctx.resortId },
      });
      if (!task) throw new TRPCError({ code: "NOT_FOUND", message: "Task not found" });

      return ctx.db.$transaction(async (tx) => {
        const newStatus = input.passed ? "COMPLETED" : "REJECTED";
        const updated = await tx.housekeepingTask.update({
          where: { id: input.taskId },
          data: {
            status: newStatus,
            inspectedById: ctx.staffId,
            inspectedAt: new Date(),
            notes: input.notes,
            completedAt: new Date(),
          },
        });

        if (task.roomId) {
          await tx.room.update({
            where: { id: task.roomId },
            data: { status: input.passed ? "AVAILABLE" : "DIRTY" },
          });
        }

        if (!input.passed && task.roomId) {
          await tx.housekeepingTask.create({
            data: {
              resortId: ctx.resortId,
              roomId: task.roomId,
              type: task.type,
              status: "PENDING",
              scheduledDate: task.scheduledDate,
              notes: `Re-clean required: ${input.notes ?? "Failed inspection"}`,
            },
          });
        }

        return updated;
      });
    }),

  // ─── Create task manually ─────────────────────────────────────
  createTask: staffProcedure
    .input(z.object({
      roomId: z.string(),
      type: z.enum(["CHECKOUT_CLEAN", "STAYOVER_CLEAN", "DEEP_CLEAN", "INSPECTION", "TURNDOWN", "SPECIAL_REQUEST", "MAINTENANCE_CLEAN"]),
      scheduledDate: z.coerce.date(),
      assignedToId: z.string().optional(),
      notes: z.string().optional(),
      priority: z.enum(["LOW", "NORMAL", "HIGH"]).default("NORMAL"),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.housekeepingTask.create({
        data: {
          resortId: ctx.resortId,
          roomId: input.roomId,
          type: input.type,
          scheduledDate: input.scheduledDate,
          assignedToId: input.assignedToId,
          status: input.assignedToId ? "ASSIGNED" : "PENDING",
          notes: input.notes,
          priority: input.priority,
        },
      });
    }),

  // ─── Create maintenance request from HK ───────────────────────
  createMaintenanceRequest: staffProcedure
    .input(z.object({
      taskId: z.string(),
      title: z.string().min(1),
      description: z.string().optional(),
      priority: z.enum(["EMERGENCY", "URGENT", "NORMAL", "SCHEDULED"]).default("NORMAL"),
    }))
    .mutation(async ({ ctx, input }) => {
      const task = await ctx.db.housekeepingTask.findFirst({
        where: { id: input.taskId, resortId: ctx.resortId },
        select: { roomId: true },
      });
      if (!task) throw new TRPCError({ code: "NOT_FOUND" });

      return ctx.db.workOrder.create({
        data: {
          resortId: ctx.resortId,
          roomId: task.roomId,
          title: input.title,
          description: input.description ?? "",
          category: "HOUSEKEEPING",
          priority: input.priority,
          status: "REPORTED",
          reportedById: ctx.staffId,
        },
      });
    }),

  // ─── Get staff list for assignment ───────────────────────────
  getStaff: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.staff.findMany({
      where: {
        resortId: ctx.resortId,
        isActive: true,
        role: { in: ["HOUSEKEEPING_STAFF", "HOUSEKEEPING_SUPERVISOR"] },
      },
      include: {
        user: { select: { firstName: true, lastName: true } },
      },
    });
  }),

  // ─── Get today's summary stats ────────────────────────────────
  getDailySummary: staffProcedure
    .input(z.object({ date: z.coerce.date().optional() }))
    .query(async ({ ctx, input }) => {
      const date = input?.date ?? new Date();
      const start = new Date(date); start.setHours(0, 0, 0, 0);
      const end = new Date(date);   end.setHours(23, 59, 59, 999);

      const [tasks, rooms] = await Promise.all([
        ctx.db.housekeepingTask.findMany({
          where: { resortId: ctx.resortId, scheduledDate: { gte: start, lte: end } },
          select: { status: true, priority: true },
        }),
        ctx.db.room.groupBy({
          by: ["status"],
          where: { resortId: ctx.resortId, isActive: true },
          _count: true,
        }),
      ]);

      const roomStatusMap = rooms.reduce((acc, r) => {
        acc[r.status] = r._count;
        return acc;
      }, {} as Record<string, number>);

      return {
        total: tasks.length,
        pending: tasks.filter((t) => t.status === "PENDING").length,
        assigned: tasks.filter((t) => t.status === "ASSIGNED").length,
        inProgress: tasks.filter((t) => t.status === "IN_PROGRESS").length,
        inspecting: tasks.filter((t) => t.status === "INSPECTING").length,
        completed: tasks.filter((t) => t.status === "COMPLETED").length,
        rejected: tasks.filter((t) => t.status === "REJECTED").length,
        highPriority: tasks.filter((t) => t.priority === "HIGH").length,
        roomStatus: {
          available: roomStatusMap["AVAILABLE"] ?? 0,
          dirty: roomStatusMap["DIRTY"] ?? 0,
          cleaning: roomStatusMap["CLEANING"] ?? 0,
          inspecting: roomStatusMap["INSPECTING"] ?? 0,
          outOfOrder: (roomStatusMap["MAINTENANCE"] ?? 0) + (roomStatusMap["OUT_OF_ORDER"] ?? 0),
        },
      };
    }),

  // ─── Lost & Found ─────────────────────────────────────────────
  getLostFound: staffProcedure
    .input(z.object({
      claimed: z.boolean().optional(),
      search: z.string().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.db.lostAndFound.findMany({
        where: {
          resortId: ctx.resortId,
          ...(input?.claimed !== undefined && { isClaimed: input.claimed }),
          ...(input?.search && {
            OR: [
              { itemName: { contains: input.search, mode: "insensitive" } },
              { guestName: { contains: input.search, mode: "insensitive" } },
              { foundLocation: { contains: input.search, mode: "insensitive" } },
            ],
          }),
        },
        orderBy: { foundAt: "desc" },
      });
    }),

  createLostFound: staffProcedure
    .input(z.object({
      itemName: z.string().min(1),
      description: z.string().optional(),
      foundLocation: z.string().optional(),
      foundBy: z.string().optional(),
      foundAt: z.coerce.date(),
      imageUrls: z.array(z.string()).default([]),
      guestName: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.lostAndFound.create({
        data: { resortId: ctx.resortId, ...input },
      });
    }),

  claimLostFound: staffProcedure
    .input(z.object({
      id: z.string(),
      claimedBy: z.string(),
      claimNotes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const item = await ctx.db.lostAndFound.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
      });
      if (!item) throw new TRPCError({ code: "NOT_FOUND" });
      return ctx.db.lostAndFound.update({
        where: { id: input.id },
        data: {
          isClaimed: true,
          claimedAt: new Date(),
          claimedBy: input.claimedBy,
          claimNotes: input.claimNotes,
        },
      });
    }),

  disposeLostFound: staffProcedure
    .input(z.object({ id: z.string(), notes: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const item = await ctx.db.lostAndFound.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
      });
      if (!item) throw new TRPCError({ code: "NOT_FOUND" });
      return ctx.db.lostAndFound.update({
        where: { id: input.id },
        data: { disposedAt: new Date(), claimNotes: input.notes },
      });
    }),

  // ─── Laundry Tracking ────────────────────────────────────────
  getLaundryRecords: staffProcedure
    .input(z.object({
      status: z.string().optional(),
      date: z.coerce.date().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      const date = input?.date;
      return ctx.db.laundryRecord.findMany({
        where: {
          resortId: ctx.resortId,
          ...(input?.status && { status: input.status }),
          ...(date && {
            collectedAt: {
              gte: new Date(new Date(date).setHours(0, 0, 0, 0)),
              lte: new Date(new Date(date).setHours(23, 59, 59, 999)),
            },
          }),
        },
        include: { room: { select: { number: true } } },
        orderBy: { collectedAt: "desc" },
      });
    }),

  createLaundryRecord: staffProcedure
    .input(z.object({
      roomId: z.string().optional(),
      guestName: z.string().optional(),
      guestRoomNumber: z.string().optional(),
      items: z.array(z.object({
        name: z.string(),
        qty: z.number().int().min(1),
        unitPrice: z.number().min(0),
      })),
      specialInstructions: z.string().optional(),
      totalAmount: z.number().min(0).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.laundryRecord.create({
        data: {
          resortId: ctx.resortId,
          roomId: input.roomId ?? null,
          guestName: input.guestName,
          guestRoomNumber: input.guestRoomNumber,
          items: input.items as Prisma.InputJsonValue,
          specialInstructions: input.specialInstructions,
          totalAmount: input.totalAmount ?? null,
          collectedById: ctx.staffId,
          status: "COLLECTED",
        },
      });
    }),

  updateLaundryStatus: staffProcedure
    .input(z.object({
      id: z.string(),
      status: z.enum(["COLLECTED", "IN_WASH", "IN_PRESS", "READY", "DELIVERED"]),
      readyAt: z.coerce.date().optional(),
      deliveredAt: z.coerce.date().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const r = await ctx.db.laundryRecord.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
      });
      if (!r) throw new TRPCError({ code: "NOT_FOUND" });
      return ctx.db.laundryRecord.update({
        where: { id: input.id },
        data: {
          status: input.status,
          ...(input.readyAt && { readyAt: input.readyAt }),
          ...(input.deliveredAt && { deliveredAt: input.deliveredAt }),
          ...(input.status === "READY" && !r.readyAt && { readyAt: new Date() }),
          ...(input.status === "DELIVERED" && !r.deliveredAt && { deliveredAt: new Date() }),
        },
      });
    }),

  // ─── Eco Stats ────────────────────────────────────────────────
  getEcoStats: staffProcedure
    .input(z.object({
      from: z.coerce.date(),
      to: z.coerce.date(),
    }))
    .query(async ({ ctx, input }) => {
      const stats = await ctx.db.ecoStat.findMany({
        where: {
          resortId: ctx.resortId,
          date: { gte: input.from, lte: input.to },
        },
        include: { room: { select: { number: true } } },
        orderBy: { date: "asc" },
      });

      const totalRooms = stats.length;
      const towelReused = stats.filter((s) => s.towelReused).length;
      const linenReused = stats.filter((s) => s.linenReused).length;
      const totalWaterSaved = stats.reduce((s, r) => s + r.waterSavedL, 0);
      const totalAmenitiesLeft = stats.reduce((s, r) => s + r.amenitiesLeft, 0);

      return {
        stats,
        summary: {
          totalRooms,
          towelReuseRate: totalRooms > 0 ? Math.round((towelReused / totalRooms) * 100) : 0,
          linenReuseRate: totalRooms > 0 ? Math.round((linenReused / totalRooms) * 100) : 0,
          totalWaterSavedL: totalWaterSaved,
          totalAmenitiesLeft,
        },
      };
    }),

  recordEcoStat: staffProcedure
    .input(z.object({
      roomId: z.string(),
      date: z.coerce.date(),
      towelReused: z.boolean().default(false),
      linenReused: z.boolean().default(false),
      amenitiesUsed: z.number().int().min(0).default(0),
      amenitiesLeft: z.number().int().min(0).default(0),
      waterSavedL: z.number().int().min(0).default(0),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const day = new Date(input.date);
      day.setHours(0, 0, 0, 0);

      const existing = await ctx.db.ecoStat.findFirst({
        where: { roomId: input.roomId, date: day },
      });

      if (existing) {
        return ctx.db.ecoStat.update({
          where: { id: existing.id },
          data: {
            towelReused: input.towelReused,
            linenReused: input.linenReused,
            amenitiesUsed: input.amenitiesUsed,
            amenitiesLeft: input.amenitiesLeft,
            waterSavedL: input.waterSavedL,
            notes: input.notes,
            recordedById: ctx.staffId,
          },
        });
      }

      return ctx.db.ecoStat.create({
        data: {
          resortId: ctx.resortId,
          roomId: input.roomId,
          date: day,
          towelReused: input.towelReused,
          linenReused: input.linenReused,
          amenitiesUsed: input.amenitiesUsed,
          amenitiesLeft: input.amenitiesLeft,
          waterSavedL: input.waterSavedL,
          notes: input.notes,
          recordedById: ctx.staffId,
        },
      });
    }),

  // ─── Get distinct zones ───────────────────────────────────────
  getZones: staffProcedure.query(async ({ ctx }) => {
    const rooms = await ctx.db.room.findMany({
      where: { resortId: ctx.resortId, isActive: true, zone: { not: null } },
      select: { zone: true },
      distinct: ["zone"],
    });
    return rooms.map((r) => r.zone).filter(Boolean) as string[];
  }),
});
