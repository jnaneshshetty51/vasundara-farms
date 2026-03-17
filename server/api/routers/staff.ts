import { z } from "zod";
import { createTRPCRouter, staffProcedure, createPermissionProcedure } from "@/server/api/trpc";
import { TRPCError } from "@trpc/server";
import { auth } from "@clerk/nextjs/server";
import { type SystemRole } from "@prisma/client";

export const staffRouter = createTRPCRouter({
  list: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.staff.findMany({
      where: { resortId: ctx.resortId!, isActive: true },
      include: { user: true, department: true },
      orderBy: { user: { firstName: "asc" } },
    });
  }),

  getMe: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.staff.findFirst({
      where: { resortId: ctx.resortId!, id: ctx.staffId! },
      include: { user: true, department: true },
    });
  }),

  invite: createPermissionProcedure("staff", "create")
    .input(z.object({
      email: z.email(),
      role: z.nativeEnum({ RESORT_MANAGER: "RESORT_MANAGER", FRONT_DESK: "FRONT_DESK", HOUSEKEEPING_SUPERVISOR: "HOUSEKEEPING_SUPERVISOR", HOUSEKEEPING_STAFF: "HOUSEKEEPING_STAFF", FB_MANAGER: "FB_MANAGER", FB_STAFF: "FB_STAFF", MAINTENANCE_MANAGER: "MAINTENANCE_MANAGER", MAINTENANCE_STAFF: "MAINTENANCE_STAFF", ACCOUNTANT: "ACCOUNTANT" } as Record<string, string>),
      departmentId: z.string().optional(),
      jobTitle: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Find user by email
      const user = await ctx.db.user.findUnique({ where: { email: input.email } });
      if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "User not found. They must sign up first." });

      const existing = await ctx.db.staff.findUnique({
        where: { userId_resortId: { userId: user.id, resortId: ctx.resortId! } },
      });
      if (existing?.isActive) throw new TRPCError({ code: "CONFLICT", message: "User is already a staff member" });

      if (existing) {
        return ctx.db.staff.update({
          where: { id: existing.id },
          data: { role: input.role as SystemRole, isActive: true, departmentId: input.departmentId, jobTitle: input.jobTitle },
        });
      }

      return ctx.db.staff.create({
        data: {
          userId: user.id,
          resortId: ctx.resortId!,
          role: input.role as SystemRole,
          departmentId: input.departmentId,
          jobTitle: input.jobTitle,
        },
        include: { user: true },
      });
    }),

  updateRole: createPermissionProcedure("staff", "edit")
    .input(z.object({ staffId: z.string(), role: z.string(), departmentId: z.string().optional(), jobTitle: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.staff.update({
        where: { id: input.staffId },
        data: { role: input.role as SystemRole, departmentId: input.departmentId, jobTitle: input.jobTitle },
      });
    }),

  remove: createPermissionProcedure("staff", "delete")
    .input(z.object({ staffId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.staff.update({ where: { id: input.staffId }, data: { isActive: false } });
    }),

  getPermissions: staffProcedure.query(async ({ ctx }) => {
    const { hasPermission } = await import("@/server/auth/permissions");
    return { role: ctx.staffRole };
  }),
});
