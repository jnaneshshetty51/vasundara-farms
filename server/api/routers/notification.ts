import { createTRPCRouter, staffProcedure } from "@/server/api/trpc";
import { z } from "zod";

async function getDbUserId(ctx: any) {
  const user = await ctx.db.user.findUnique({ where: { clerkId: ctx.userId } });
  return user?.id ?? null;
}

export const notificationRouter = createTRPCRouter({
  list: staffProcedure.query(async ({ ctx }) => {
    const dbUserId = await getDbUserId(ctx);
    if (!dbUserId) return [];
    return ctx.db.notification.findMany({
      where: { userId: dbUserId },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
  }),

  getUnread: staffProcedure.query(async ({ ctx }) => {
    const dbUserId = await getDbUserId(ctx);
    if (!dbUserId) return [];
    return ctx.db.notification.findMany({
      where: { userId: dbUserId, isRead: false },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
  }),

  markRead: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const dbUserId = await getDbUserId(ctx);
      if (!dbUserId) return;
      return ctx.db.notification.updateMany({
        where: { id: input.id, userId: dbUserId },
        data: { isRead: true, readAt: new Date() },
      });
    }),

  markAllRead: staffProcedure.mutation(async ({ ctx }) => {
    const dbUserId = await getDbUserId(ctx);
    if (!dbUserId) return;
    return ctx.db.notification.updateMany({
      where: { userId: dbUserId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
  }),
});
