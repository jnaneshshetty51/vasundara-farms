import { initTRPC, TRPCError } from "@trpc/server";
import { type NextRequest } from "next/server";
import superjson from "superjson";
import { ZodError } from "zod";
import { auth } from "@clerk/nextjs/server";
import { db } from "@/server/db";
import { type SystemRole } from "@prisma/client";
import { hasPermission, type Resource, type Action } from "@/server/auth/permissions";

// ─────────────────────────────────────────────────────────────
// Context
// ─────────────────────────────────────────────────────────────

export type TRPCContext = {
  req: NextRequest;
  db: typeof db;
  userId: string | null;
  resortId: string | null;
  staffRole: SystemRole | null;
  staffId: string | null;
};

export async function createTRPCContext(opts: { req: NextRequest }): Promise<TRPCContext> {
  const { userId } = await auth();

  // Extract resort slug from header (set by client)
  const resortSlug = opts.req.headers.get("x-resort-slug");

  let resortId: string | null = null;
  let staffRole: SystemRole | null = null;
  let staffId: string | null = null;

  if (userId && resortSlug) {
    const user = await db.user.findUnique({ where: { clerkId: userId } });
    if (user) {
      const resort = await db.resort.findUnique({ where: { slug: resortSlug } });
      if (resort) {
        const staff = await db.staff.findUnique({
          where: { userId_resortId: { userId: user.id, resortId: resort.id } },
        });
        if (staff?.isActive) {
          resortId = resort.id;
          staffRole = staff.role;
          staffId = staff.id;
        }
      }
    }
  }

  return {
    req: opts.req,
    db,
    userId: userId ?? null,
    resortId,
    staffRole,
    staffId,
  };
}

// ─────────────────────────────────────────────────────────────
// tRPC init
// ─────────────────────────────────────────────────────────────

const t = initTRPC.context<TRPCContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError:
          error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

export const createTRPCRouter = t.router;
export const createCallerFactory = t.createCallerFactory;

// ─────────────────────────────────────────────────────────────
// Middleware
// ─────────────────────────────────────────────────────────────

const timingMiddleware = t.middleware(async ({ next, path }) => {
  const start = Date.now();
  const result = await next();
  const ms = Date.now() - start;
  if (process.env.NODE_ENV === "development") {
    console.log(`[tRPC] ${path} took ${ms}ms`);
  }
  return result;
});

const enforceAuthentication = t.middleware(async ({ ctx, next }) => {
  if (!ctx.userId) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Not authenticated" });
  }
  return next({ ctx: { ...ctx, userId: ctx.userId } });
});

const enforceStaffAccess = t.middleware(async ({ ctx, next }) => {
  if (!ctx.userId) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Not authenticated" });
  }
  if (!ctx.resortId || !ctx.staffRole) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Not a member of this resort" });
  }
  return next({
    ctx: {
      ...ctx,
      userId: ctx.userId,
      resortId: ctx.resortId,
      staffRole: ctx.staffRole,
      staffId: ctx.staffId,
    },
  });
});

const enforceSuperAdmin = t.middleware(async ({ ctx, next }) => {
  if (!ctx.userId) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  const user = await ctx.db.user.findUnique({ where: { clerkId: ctx.userId } });
  if (!user?.isSuperAdmin) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Super admin access required" });
  }
  return next({ ctx: { ...ctx, userId: ctx.userId } });
});

// ─────────────────────────────────────────────────────────────
// Procedure factories
// ─────────────────────────────────────────────────────────────

export const publicProcedure = t.procedure.use(timingMiddleware);

export const protectedProcedure = t.procedure
  .use(timingMiddleware)
  .use(enforceAuthentication);

export const staffProcedure = t.procedure
  .use(timingMiddleware)
  .use(enforceStaffAccess);

export const superAdminProcedure = t.procedure
  .use(timingMiddleware)
  .use(enforceSuperAdmin);

/**
 * Creates a procedure that requires a specific resource+action permission.
 * Usage: createPermissionProcedure("folio", "approve")
 */
export function createPermissionProcedure(resource: Resource, action: Action) {
  return staffProcedure.use(async ({ ctx, next }) => {
    if (!hasPermission(ctx.staffRole!, resource, action)) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: `You don't have permission to ${action} ${resource}`,
      });
    }
    return next({ ctx });
  });
}
