import { createTRPCRouter, staffProcedure } from "@/server/api/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";

export const maintenanceRouter = createTRPCRouter({
  // ─── List work orders ─────────────────────────────────────────
  listWorkOrders: staffProcedure
    .input(
      z.object({
        status: z.enum(["REPORTED", "ASSIGNED", "IN_PROGRESS", "ON_HOLD", "COMPLETED", "CANCELLED"]).optional(),
        priority: z.enum(["EMERGENCY", "URGENT", "NORMAL", "SCHEDULED"]).optional(),
        roomId: z.string().optional(),
        limit: z.number().default(50),
      }).optional()
    )
    .query(async ({ ctx, input }) => {
      return ctx.db.workOrder.findMany({
        where: {
          resortId: ctx.resortId,
          ...(input?.status && { status: input.status }),
          ...(input?.priority && { priority: input.priority }),
          ...(input?.roomId && { roomId: input.roomId }),
        },
        include: {
          room: {
            include: { roomType: { select: { name: true } } },
          },
          assignedTo: {
            include: { user: { select: { firstName: true, lastName: true } } },
          },
          reportedBy: {
            include: { user: { select: { firstName: true, lastName: true } } },
          },
        },
        orderBy: [
          { priority: "asc" },
          { createdAt: "desc" },
        ],
        take: input?.limit ?? 50,
      });
    }),

  // ─── Get work order by ID ─────────────────────────────────────
  getWorkOrderById: staffProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const wo = await ctx.db.workOrder.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
        include: {
          room: {
            include: {
              roomType: { select: { name: true } },
              building: true,
              floorObj: true,
            },
          },
          assignedTo: {
            include: { user: { select: { firstName: true, lastName: true } } },
          },
          reportedBy: {
            include: { user: { select: { firstName: true, lastName: true } } },
          },
        },
      });
      if (!wo) throw new TRPCError({ code: "NOT_FOUND", message: "Work order not found" });
      return wo;
    }),

  // ─── Create work order ────────────────────────────────────────
  createWorkOrder: staffProcedure
    .input(
      z.object({
        title: z.string().min(1),
        description: z.string().optional(),
        roomId: z.string().optional(),
        priority: z.enum(["EMERGENCY", "URGENT", "NORMAL", "SCHEDULED"]).default("NORMAL"),
        category: z.string().default("GENERAL"),
        estimatedCost: z.number().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.staffId) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Staff ID required" });
      }
      const wo = await ctx.db.workOrder.create({
        data: {
          resortId: ctx.resortId,
          title: input.title,
          description: input.description ?? "",
          roomId: input.roomId,
          priority: input.priority,
          status: "REPORTED",
          category: input.category,
          reportedById: ctx.staffId,
          estimatedCost: input.estimatedCost,
        },
      });

      // If room and EMERGENCY/URGENT, mark room MAINTENANCE
      if (input.roomId && ["EMERGENCY", "URGENT"].includes(input.priority)) {
        await ctx.db.room.update({
          where: { id: input.roomId },
          data: { status: "MAINTENANCE" },
        });
      }

      return wo;
    }),

  // ─── Assign work order ────────────────────────────────────────
  assignWorkOrder: staffProcedure
    .input(
      z.object({
        workOrderId: z.string(),
        staffId: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const wo = await ctx.db.workOrder.findFirst({
        where: { id: input.workOrderId, resortId: ctx.resortId },
      });
      if (!wo) throw new TRPCError({ code: "NOT_FOUND", message: "Work order not found" });

      return ctx.db.workOrder.update({
        where: { id: input.workOrderId },
        data: {
          assignedToId: input.staffId,
          status: "ASSIGNED",
        },
      });
    }),

  // ─── Update status ────────────────────────────────────────────
  updateStatus: staffProcedure
    .input(
      z.object({
        workOrderId: z.string(),
        status: z.enum(["REPORTED", "ASSIGNED", "IN_PROGRESS", "ON_HOLD", "COMPLETED", "CANCELLED"]),
        notes: z.string().optional(),
        actualCost: z.number().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const wo = await ctx.db.workOrder.findFirst({
        where: { id: input.workOrderId, resortId: ctx.resortId },
        include: { room: true },
      });
      if (!wo) throw new TRPCError({ code: "NOT_FOUND", message: "Work order not found" });

      return ctx.db.$transaction(async (tx) => {
        const updated = await tx.workOrder.update({
          where: { id: input.workOrderId },
          data: {
            status: input.status,
            notes: input.notes,
            actualCost: input.actualCost,
            ...(input.status === "COMPLETED" && { completedAt: new Date() }),
          },
        });

        // If completed and room was in maintenance, set back to available
        if (input.status === "COMPLETED" && wo.roomId) {
          await tx.room.update({
            where: { id: wo.roomId },
            data: { status: "AVAILABLE" },
          });
        }

        return updated;
      });
    }),

  // ─── Get dashboard stats ──────────────────────────────────────
  getDashboardStats: staffProcedure.query(async ({ ctx }) => {
    const [emergency, urgent, open, completed] = await Promise.all([
      ctx.db.workOrder.count({
        where: { resortId: ctx.resortId, priority: "EMERGENCY", status: { notIn: ["COMPLETED", "CANCELLED"] } },
      }),
      ctx.db.workOrder.count({
        where: { resortId: ctx.resortId, priority: "URGENT", status: { notIn: ["COMPLETED", "CANCELLED"] } },
      }),
      ctx.db.workOrder.count({
        where: { resortId: ctx.resortId, status: { notIn: ["COMPLETED", "CANCELLED"] } },
      }),
      ctx.db.workOrder.count({
        where: { resortId: ctx.resortId, status: "COMPLETED" },
      }),
    ]);

    return { emergency, urgent, open, completed };
  }),

  // ─── Get maintenance staff ────────────────────────────────────
  getStaff: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.staff.findMany({
      where: {
        resortId: ctx.resortId,
        isActive: true,
        role: { in: ["MAINTENANCE_MANAGER", "MAINTENANCE_STAFF"] },
      },
      include: { user: { select: { firstName: true, lastName: true } } },
    });
  }),
});
