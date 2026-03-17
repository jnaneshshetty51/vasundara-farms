import { createTRPCRouter, staffProcedure } from "@/server/api/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";

export const settingsRouter = createTRPCRouter({
  // ─── Tax Rules ────────────────────────────────────────────────
  getTaxRules: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.taxRule.findMany({
      where: { resortId: ctx.resortId },
      orderBy: [{ priority: "asc" }, { name: "asc" }],
    });
  }),

  upsertTaxRule: staffProcedure
    .input(
      z.object({
        id: z.string().optional(),
        name: z.string().min(1),
        type: z.string().min(1),
        rate: z.number().min(0).max(100),
        applicableTo: z.array(z.string()),
        isActive: z.boolean().default(true),
        priority: z.number().int().default(0),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      if (id) {
        return ctx.db.taxRule.update({ where: { id }, data: { ...data, rate: data.rate / 100 } });
      }
      return ctx.db.taxRule.create({ data: { ...data, rate: data.rate / 100, resortId: ctx.resortId } });
    }),

  deleteTaxRule: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.taxRule.delete({ where: { id: input.id } });
    }),

  // ─── Resort Profile ───────────────────────────────────────────
  getResortProfile: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.resort.findUnique({
      where: { id: ctx.resortId },
      select: {
        id: true, name: true, slug: true, timezone: true, currency: true,
        checkInTime: true, checkOutTime: true, nightAuditTime: true,
        phone: true, email: true, website: true, address: true,
        city: true, state: true, country: true, postalCode: true,
        loyaltyEnabled: true,
      },
    });
  }),

  updateResortProfile: staffProcedure
    .input(
      z.object({
        name: z.string().min(1).optional(),
        timezone: z.string().optional(),
        currency: z.string().optional(),
        checkInTime: z.string().optional(),
        checkOutTime: z.string().optional(),
        nightAuditTime: z.string().optional(),
        phone: z.string().optional(),
        email: z.email().optional(),
        website: z.url().optional(),
        address: z.string().optional(),
        city: z.string().optional(),
        state: z.string().optional(),
        country: z.string().optional(),
        postalCode: z.string().optional(),
        loyaltyEnabled: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.resort.update({ where: { id: ctx.resortId }, data: input });
    }),

  // ─── Staff Management ─────────────────────────────────────────
  getStaff: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.staff.findMany({
      where: { resortId: ctx.resortId },
      orderBy: [{ user: { lastName: "asc" } }, { user: { firstName: "asc" } }],
      include: {
        user: { select: { id: true, email: true, imageUrl: true, firstName: true, lastName: true } },
      },
    });
  }),

  updateStaffRole: staffProcedure
    .input(
      z.object({
        staffId: z.string(),
        role: z.enum([
          "SUPER_ADMIN","RESORT_MANAGER","FRONT_DESK","HOUSEKEEPING_SUPERVISOR",
          "HOUSEKEEPING_STAFF","FB_MANAGER","FB_STAFF","MAINTENANCE_MANAGER",
          "MAINTENANCE_STAFF","ACCOUNTANT","GUEST",
        ]),
        departmentId: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const staff = await ctx.db.staff.findFirst({ where: { id: input.staffId, resortId: ctx.resortId } });
      if (!staff) throw new TRPCError({ code: "NOT_FOUND", message: "Staff not found" });
      return ctx.db.staff.update({
        where: { id: input.staffId },
        data: { role: input.role, departmentId: input.departmentId ?? staff.departmentId },
      });
    }),

  deactivateStaff: staffProcedure
    .input(z.object({ staffId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const staff = await ctx.db.staff.findFirst({ where: { id: input.staffId, resortId: ctx.resortId } });
      if (!staff) throw new TRPCError({ code: "NOT_FOUND", message: "Staff not found" });
      return ctx.db.staff.update({ where: { id: input.staffId }, data: { isActive: false } });
    }),

  // ─── Outlet Management ────────────────────────────────────────
  getOutlets: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.outlet.findMany({
      where: { resortId: ctx.resortId },
      orderBy: { name: "asc" },
    });
  }),

  createOutlet: staffProcedure
    .input(
      z.object({
        name: z.string().min(1),
        slug: z.string().min(1),
        type: z.enum(["RESTAURANT","BAR","POOL_BAR","ROOM_SERVICE","BANQUET","CAFE","SPA_CAFE"]),
        description: z.string().optional(),
        openTime: z.string().optional(),
        closeTime: z.string().optional(),
        capacity: z.number().int().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.outlet.create({ data: { ...input, resortId: ctx.resortId } });
    }),

  toggleOutlet: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const outlet = await ctx.db.outlet.findFirst({ where: { id: input.id, resortId: ctx.resortId } });
      if (!outlet) throw new TRPCError({ code: "NOT_FOUND", message: "Outlet not found" });
      return ctx.db.outlet.update({ where: { id: input.id }, data: { isActive: !outlet.isActive } });
    }),

  // ─── Buildings ────────────────────────────────────────────────
  getBuildings: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.building.findMany({
      where: { resortId: ctx.resortId },
      include: {
        floors: { orderBy: { number: "asc" } },
        _count: { select: { rooms: true } },
      },
      orderBy: { name: "asc" },
    });
  }),

  createBuilding: staffProcedure
    .input(z.object({ name: z.string().min(1), code: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.building.create({ data: { ...input, resortId: ctx.resortId } });
    }),

  updateBuilding: staffProcedure
    .input(z.object({ id: z.string(), name: z.string().min(1), code: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      const building = await ctx.db.building.findFirst({ where: { id, resortId: ctx.resortId } });
      if (!building) throw new TRPCError({ code: "NOT_FOUND" });
      return ctx.db.building.update({ where: { id }, data });
    }),

  deleteBuilding: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const roomCount = await ctx.db.room.count({ where: { buildingId: input.id, resortId: ctx.resortId } });
      if (roomCount > 0) throw new TRPCError({ code: "PRECONDITION_FAILED", message: `Cannot delete: ${roomCount} rooms are assigned to this building` });
      return ctx.db.building.delete({ where: { id: input.id } });
    }),

  addFloor: staffProcedure
    .input(z.object({ buildingId: z.string(), number: z.number().int().min(0), name: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const building = await ctx.db.building.findFirst({ where: { id: input.buildingId, resortId: ctx.resortId } });
      if (!building) throw new TRPCError({ code: "NOT_FOUND" });
      return ctx.db.floor.create({ data: input });
    }),

  deleteFloor: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const roomCount = await ctx.db.room.count({ where: { floorId: input.id } });
      if (roomCount > 0) throw new TRPCError({ code: "PRECONDITION_FAILED", message: `Cannot delete: ${roomCount} rooms are on this floor` });
      return ctx.db.floor.delete({ where: { id: input.id } });
    }),

  // ─── Amenities ────────────────────────────────────────────────
  getAmenities: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.roomAmenity.findMany({
      where: { resortId: ctx.resortId },
      include: { _count: { select: { roomTypeLinks: true } } },
      orderBy: { name: "asc" },
    });
  }),

  createAmenity: staffProcedure
    .input(z.object({ name: z.string().min(1), icon: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.roomAmenity.create({ data: { ...input, resortId: ctx.resortId } });
    }),

  deleteAmenity: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.roomAmenity.delete({ where: { id: input.id } });
    }),

  // ─── Departments ─────────────────────────────────────────────
  getDepartments: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.department.findMany({
      where: { resortId: ctx.resortId },
      include: {
        parent: { select: { id: true, name: true } },
        _count: { select: { staff: true } },
      },
      orderBy: { name: "asc" },
    });
  }),

  createDepartment: staffProcedure
    .input(z.object({ name: z.string().min(1), parentId: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.department.create({ data: { ...input, resortId: ctx.resortId } });
    }),

  updateDepartment: staffProcedure
    .input(z.object({ id: z.string(), name: z.string().min(1), parentId: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      const dept = await ctx.db.department.findFirst({ where: { id, resortId: ctx.resortId } });
      if (!dept) throw new TRPCError({ code: "NOT_FOUND" });
      return ctx.db.department.update({ where: { id }, data });
    }),

  deleteDepartment: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const staffCount = await ctx.db.staff.count({ where: { departmentId: input.id } });
      if (staffCount > 0) throw new TRPCError({ code: "PRECONDITION_FAILED", message: `Cannot delete: ${staffCount} staff members are in this department` });
      const childCount = await ctx.db.department.count({ where: { parentId: input.id } });
      if (childCount > 0) throw new TRPCError({ code: "PRECONDITION_FAILED", message: `Cannot delete: department has sub-departments` });
      return ctx.db.department.delete({ where: { id: input.id } });
    }),

  // ─── Cancellation Policies ────────────────────────────────────
  getCancellationPolicies: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.cancellationPolicy.findMany({
      where: { resortId: ctx.resortId },
      include: { _count: { select: { reservations: true } } },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    });
  }),

  upsertCancellationPolicy: staffProcedure
    .input(
      z.object({
        id: z.string().optional(),
        name: z.string().min(1),
        type: z.enum(["FLEXIBLE", "MODERATE", "STRICT", "NON_REFUNDABLE"]),
        description: z.string().optional(),
        refundSlabs: z.array(
          z.object({
            daysBeforeArrival: z.number().int().min(0),
            refundPercent: z.number().min(0).max(100),
          })
        ),
        isDefault: z.boolean().default(false),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      if (input.isDefault) {
        await ctx.db.cancellationPolicy.updateMany({
          where: { resortId: ctx.resortId, isDefault: true },
          data: { isDefault: false },
        });
      }
      if (id) {
        return ctx.db.cancellationPolicy.update({ where: { id }, data });
      }
      return ctx.db.cancellationPolicy.create({ data: { ...data, resortId: ctx.resortId } });
    }),

  deleteCancellationPolicy: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const policy = await ctx.db.cancellationPolicy.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
        include: { _count: { select: { reservations: true } } },
      });
      if (!policy) throw new TRPCError({ code: "NOT_FOUND" });
      if ((policy._count as any).reservations > 0) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Cannot delete: policy is in use by reservations" });
      }
      return ctx.db.cancellationPolicy.delete({ where: { id: input.id } });
    }),

  // ─── Resort Roles ─────────────────────────────────────────────
  getResortRoles: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.resortRole.findMany({
      where: { resortId: ctx.resortId },
      include: { permissions: true },
      orderBy: { name: "asc" },
    });
  }),

  upsertResortRole: staffProcedure
    .input(
      z.object({
        id: z.string().optional(),
        name: z.string().min(1),
        description: z.string().optional(),
        baseRole: z.enum([
          "SUPER_ADMIN","RESORT_MANAGER","FRONT_DESK","HOUSEKEEPING_SUPERVISOR",
          "HOUSEKEEPING_STAFF","FB_MANAGER","FB_STAFF","MAINTENANCE_MANAGER",
          "MAINTENANCE_STAFF","ACCOUNTANT","GUEST",
        ]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      if (id) {
        return ctx.db.resortRole.update({ where: { id }, data });
      }
      return ctx.db.resortRole.create({ data: { ...data, resortId: ctx.resortId } });
    }),

  deleteResortRole: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.resortRole.delete({ where: { id: input.id } });
    }),

  setRolePermission: staffProcedure
    .input(
      z.object({
        resortRoleId: z.string(),
        resource: z.string(),
        action: z.string(),
        granted: z.boolean(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.rolePermission.upsert({
        where: { resortRoleId_resource_action: { resortRoleId: input.resortRoleId, resource: input.resource, action: input.action } },
        create: input,
        update: { granted: input.granted },
      });
    }),

  // ─── Email Templates ──────────────────────────────────────────
  getEmailTemplates: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.emailTemplate.findMany({
      where: { resortId: ctx.resortId },
      orderBy: { type: "asc" },
    });
  }),

  upsertEmailTemplate: staffProcedure
    .input(
      z.object({
        type: z.string().min(1),
        subject: z.string().min(1),
        bodyHtml: z.string().min(1),
        isActive: z.boolean().default(true),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.emailTemplate.upsert({
        where: { resortId_type: { resortId: ctx.resortId, type: input.type } },
        create: { ...input, resortId: ctx.resortId },
        update: input,
      });
    }),

  // ─── Outlet Update/Delete ─────────────────────────────────────
  updateOutlet: staffProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().min(1).optional(),
        description: z.string().optional(),
        openTime: z.string().optional(),
        closeTime: z.string().optional(),
        capacity: z.number().int().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      const outlet = await ctx.db.outlet.findFirst({ where: { id, resortId: ctx.resortId } });
      if (!outlet) throw new TRPCError({ code: "NOT_FOUND" });
      return ctx.db.outlet.update({ where: { id }, data });
    }),

  deleteOutlet: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const orderCount = await ctx.db.fBOrder.count({ where: { outletId: input.id } });
      if (orderCount > 0) throw new TRPCError({ code: "PRECONDITION_FAILED", message: `Cannot delete: ${orderCount} orders exist for this outlet` });
      return ctx.db.outlet.delete({ where: { id: input.id } });
    }),

  // ─── Audit Log ────────────────────────────────────────────────
  getActivityLog: staffProcedure
    .input(z.object({
      entityType: z.string().optional(),
      cursor: z.string().optional(),
      limit: z.number().int().min(1).max(100).default(50),
    }))
    .query(async ({ ctx, input }) => {
      const items = await ctx.db.activityLog.findMany({
        where: {
          resortId: ctx.resortId,
          ...(input.entityType && { entityType: input.entityType }),
        },
        include: { actor: { select: { firstName: true, lastName: true, email: true, imageUrl: true } } },
        orderBy: { createdAt: "desc" },
        take: input.limit + 1,
        ...(input.cursor && { cursor: { id: input.cursor }, skip: 1 }),
      });
      const hasMore = items.length > input.limit;
      if (hasMore) items.pop();
      return { items, nextCursor: hasMore ? items[items.length - 1]?.id : undefined };
    }),
});
