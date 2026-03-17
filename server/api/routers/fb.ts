import { createTRPCRouter, staffProcedure } from "@/server/api/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { Prisma } from "@prisma/client";

export const fbRouter = createTRPCRouter({
  // ─── Outlets ───────────────────────────────────────────────
  getOutlets: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.outlet.findMany({
      where: { resortId: ctx.resortId, isActive: true },
      orderBy: { name: "asc" },
      include: {
        _count: { select: { tables: true, menuSections: true } },
      },
    });
  }),

  getOutletBySlug: staffProcedure
    .input(z.object({ slug: z.string() }))
    .query(async ({ ctx, input }) => {
      const outlet = await ctx.db.outlet.findFirst({
        where: { resortId: ctx.resortId, slug: input.slug },
        include: {
          tables: { where: { isActive: true }, orderBy: { tableNo: "asc" } },
          menuSections: {
            where: { isActive: true },
            orderBy: { sortOrder: "asc" },
            include: {
              menuItems: {
                where: { isAvailable: true },
                orderBy: { sortOrder: "asc" },
              },
            },
          },
        },
      });
      if (!outlet) throw new TRPCError({ code: "NOT_FOUND", message: "Outlet not found" });
      return outlet;
    }),

  createOutlet: staffProcedure
    .input(
      z.object({
        name: z.string().min(1),
        slug: z.string().min(1),
        type: z.enum(["RESTAURANT", "BAR", "POOL_BAR", "ROOM_SERVICE", "BANQUET", "CAFE", "SPA_CAFE"]),
        description: z.string().optional(),
        openTime: z.string().optional(),
        closeTime: z.string().optional(),
        capacity: z.number().int().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.outlet.create({
        data: { ...input, resortId: ctx.resortId },
      });
    }),

  // ─── Menu Management ────────────────────────────────────────
  getMenuSections: staffProcedure
    .input(z.object({ outletId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.menuSection.findMany({
        where: { outletId: input.outletId, isActive: true },
        orderBy: { sortOrder: "asc" },
        include: {
          menuItems: { orderBy: { sortOrder: "asc" } },
        },
      });
    }),

  createMenuSection: staffProcedure
    .input(
      z.object({
        outletId: z.string(),
        name: z.string().min(1),
        description: z.string().optional(),
        sortOrder: z.number().int().default(0),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.menuSection.create({ data: input });
    }),

  createMenuItem: staffProcedure
    .input(
      z.object({
        menuSectionId: z.string(),
        name: z.string().min(1),
        description: z.string().optional(),
        price: z.number().positive(),
        isVegetarian: z.boolean().default(false),
        isVegan: z.boolean().default(false),
        isGlutenFree: z.boolean().default(false),
        kdsStation: z.enum(["HOT_KITCHEN", "COLD_KITCHEN", "BAR", "BAKERY", "ROOM_SERVICE"]).default("HOT_KITCHEN"),
        preparationMin: z.number().int().default(15),
        sortOrder: z.number().int().default(0),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.menuItem.create({ data: input });
    }),

  updateMenuItem: staffProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().min(1).optional(),
        description: z.string().optional(),
        price: z.number().positive().optional(),
        isAvailable: z.boolean().optional(),
        isVegetarian: z.boolean().optional(),
        kdsStation: z.enum(["HOT_KITCHEN", "COLD_KITCHEN", "BAR", "BAKERY", "ROOM_SERVICE"]).optional(),
        preparationMin: z.number().int().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      return ctx.db.menuItem.update({ where: { id }, data });
    }),

  // ─── Orders ─────────────────────────────────────────────────
  getOrders: staffProcedure
    .input(
      z.object({
        outletId: z.string(),
        status: z.enum(["NEW", "PREPARING", "READY", "DELIVERED", "CANCELLED"]).optional(),
        date: z.coerce.date().optional(),
        limit: z.number().int().default(50),
      })
    )
    .query(async ({ ctx, input }) => {
      const { outletId, status, date, limit } = input;
      const where: Record<string, unknown> = { outletId };
      if (status) where.status = status;
      if (date) {
        const start = new Date(date);
        start.setHours(0, 0, 0, 0);
        const end = new Date(date);
        end.setHours(23, 59, 59, 999);
        where.createdAt = { gte: start, lte: end };
      }
      return ctx.db.fBOrder.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: limit,
        include: {
          table: true,
          orderItems: {
            include: { menuItem: { select: { name: true, kdsStation: true } } },
          },
        },
      });
    }),

  getOrderById: staffProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const order = await ctx.db.fBOrder.findUnique({
        where: { id: input.id },
        include: {
          outlet: true,
          table: true,
          orderItems: {
            include: { menuItem: true },
          },
        },
      });
      if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Order not found" });
      return order;
    }),

  createOrder: staffProcedure
    .input(
      z.object({
        outletId: z.string(),
        tableId: z.string().optional(),
        roomNumber: z.string().optional(),
        guestId: z.string().optional(),
        guestName: z.string().optional(),
        notes: z.string().optional(),
        items: z.array(
          z.object({
            menuItemId: z.string(),
            qty: z.number().int().min(1),
            modifiers: z.record(z.string(), z.unknown()).optional(),
            notes: z.string().optional(),
          })
        ).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Fetch menu items for pricing
      const menuItemIds = input.items.map((i) => i.menuItemId);
      const menuItems = await ctx.db.menuItem.findMany({
        where: { id: { in: menuItemIds } },
      });
      const itemMap = new Map(menuItems.map((m) => [m.id, m]));

      let subtotal = 0;
      const orderItemsData: Prisma.FBOrderItemCreateManyInput[] = input.items.map((item) => {
        const mi = itemMap.get(item.menuItemId);
        if (!mi) throw new TRPCError({ code: "BAD_REQUEST", message: `Menu item ${item.menuItemId} not found` });
        const lineTotal = Number(mi.price) * item.qty;
        subtotal += lineTotal;
        return {
          orderId: "", // will be set after order creation
          menuItemId: item.menuItemId,
          name: mi.name,
          qty: item.qty,
          price: mi.price,
          kdsStation: mi.kdsStation,
          modifiers: item.modifiers !== undefined ? (item.modifiers as Prisma.InputJsonValue) : Prisma.JsonNull,
          notes: item.notes ?? null,
        };
      });

      const taxRate = 0.05; // 5% F&B tax (GST)
      const taxAmount = subtotal * taxRate;
      const total = subtotal + taxAmount;

      return ctx.db.$transaction(async (tx) => {
        const order = await tx.fBOrder.create({
          data: {
            outletId: input.outletId,
            tableId: input.tableId ?? null,
            roomNumber: input.roomNumber ?? null,
            guestId: input.guestId ?? null,
            guestName: input.guestName ?? null,
            notes: input.notes ?? null,
            subtotal,
            taxAmount,
            total,
          },
        });

        await tx.fBOrderItem.createMany({
          data: orderItemsData.map((d) => ({ ...d, orderId: order.id })),
        });

        return tx.fBOrder.findUniqueOrThrow({
          where: { id: order.id },
          include: {
            orderItems: { include: { menuItem: true } },
            table: true,
          },
        });
      });
    }),

  addItemsToOrder: staffProcedure
    .input(
      z.object({
        orderId: z.string(),
        items: z.array(
          z.object({
            menuItemId: z.string(),
            qty: z.number().int().min(1),
            modifiers: z.record(z.string(), z.unknown()).optional(),
            notes: z.string().optional(),
          })
        ).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const order = await ctx.db.fBOrder.findUnique({ where: { id: input.orderId } });
      if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Order not found" });
      if (order.status === "CANCELLED" || order.status === "DELIVERED") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot add items to a closed order" });
      }

      const menuItems = await ctx.db.menuItem.findMany({
        where: { id: { in: input.items.map((i) => i.menuItemId) } },
      });
      const itemMap = new Map(menuItems.map((m) => [m.id, m]));

      let addedSubtotal = 0;
      const itemsData: Prisma.FBOrderItemCreateManyInput[] = input.items.map((item) => {
        const mi = itemMap.get(item.menuItemId);
        if (!mi) throw new TRPCError({ code: "BAD_REQUEST", message: "Menu item not found" });
        addedSubtotal += Number(mi.price) * item.qty;
        return {
          orderId: input.orderId,
          menuItemId: item.menuItemId,
          name: mi.name,
          qty: item.qty,
          price: mi.price,
          kdsStation: mi.kdsStation,
          modifiers: item.modifiers !== undefined ? (item.modifiers as Prisma.InputJsonValue) : Prisma.JsonNull,
          notes: item.notes ?? null,
        };
      });

      const taxRate = 0.05;
      const addedTax = addedSubtotal * taxRate;

      return ctx.db.$transaction([
        ctx.db.fBOrderItem.createMany({ data: itemsData }),
        ctx.db.fBOrder.update({
          where: { id: input.orderId },
          data: {
            subtotal: { increment: addedSubtotal },
            taxAmount: { increment: addedTax },
            total: { increment: addedSubtotal + addedTax },
          },
        }),
      ]);
    }),

  updateOrderStatus: staffProcedure
    .input(
      z.object({
        orderId: z.string(),
        status: z.enum(["NEW", "PREPARING", "READY", "DELIVERED", "CANCELLED"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const data: Record<string, unknown> = { status: input.status };
      if (input.status === "DELIVERED") data.paidAt = new Date();
      return ctx.db.fBOrder.update({ where: { id: input.orderId }, data });
    }),

  updateItemKDSStatus: staffProcedure
    .input(
      z.object({
        itemId: z.string(),
        kdsStatus: z.enum(["NEW", "PREPARING", "READY", "DELIVERED", "CANCELLED"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const item = await ctx.db.fBOrderItem.findUnique({ where: { id: input.itemId } });
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Order item not found" });

      const updateData: Record<string, unknown> = { kdsStatus: input.kdsStatus };
      if (input.kdsStatus === "READY") updateData.kdsReadyAt = new Date();

      return ctx.db.fBOrderItem.update({ where: { id: input.itemId }, data: updateData });
    }),

  chargeToRoom: staffProcedure
    .input(
      z.object({
        orderId: z.string(),
        folioId: z.string(),
        reservationId: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const order = await ctx.db.fBOrder.findUnique({
        where: { id: input.orderId },
        include: { outlet: true },
      });
      if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Order not found" });
      if (order.isChargedToRoom) throw new TRPCError({ code: "BAD_REQUEST", message: "Order already charged to room" });

      const folio = await ctx.db.folio.findUnique({ where: { id: input.folioId } });
      if (!folio || folio.status !== "OPEN") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Folio not found or already closed" });
      }

      return ctx.db.$transaction([
        ctx.db.fBOrder.update({
          where: { id: input.orderId },
          data: { isChargedToRoom: true, folioId: input.folioId },
        }),
        ctx.db.folioItem.create({
          data: {
            folioId: input.folioId,
            type: "FB_CHARGE",
            description: `F&B — ${order.outlet.name}${order.roomNumber ? ` (Room ${order.roomNumber})` : ""}`,
            qty: 1,
            unitPrice: Number(order.subtotal),
            discount: 0,
            subtotal: Number(order.subtotal),
            taxAmount: Number(order.taxAmount),
            total: Number(order.total),
            postedAt: new Date(),
            postedBy: ctx.staffId ?? "system",
          },
        }),
      ]);
    }),

  cancelOrderItem: staffProcedure
    .input(z.object({ itemId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const item = await ctx.db.fBOrderItem.findUnique({ where: { id: input.itemId } });
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Item not found" });
      if (item.kdsStatus !== "NEW") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Can only cancel NEW items" });
      }
      const removedSubtotal = Number(item.price) * item.qty;
      const removedTax = removedSubtotal * 0.05;
      return ctx.db.$transaction([
        ctx.db.fBOrderItem.update({ where: { id: input.itemId }, data: { kdsStatus: "CANCELLED" } }),
        ctx.db.fBOrder.update({
          where: { id: item.orderId },
          data: {
            subtotal: { decrement: removedSubtotal },
            taxAmount: { decrement: removedTax },
            total: { decrement: removedSubtotal + removedTax },
          },
        }),
      ]);
    }),

  // ─── KDS ────────────────────────────────────────────────────
  getKDSOrders: staffProcedure
    .input(
      z.object({
        outletId: z.string(),
        station: z.enum(["HOT_KITCHEN", "COLD_KITCHEN", "BAR", "BAKERY", "ROOM_SERVICE"]).optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      return ctx.db.fBOrder.findMany({
        where: {
          outletId: input.outletId,
          status: { in: ["NEW", "PREPARING", "READY"] },
        },
        orderBy: { createdAt: "asc" },
        include: {
          table: true,
          orderItems: {
            where: input.station
              ? { kdsStation: input.station, kdsStatus: { in: ["NEW", "PREPARING"] } }
              : { kdsStatus: { in: ["NEW", "PREPARING", "READY"] } },
            include: { menuItem: { select: { name: true, preparationMin: true } } },
          },
        },
      });
    }),

  // ─── Daily Summary ──────────────────────────────────────────
  getDailySales: staffProcedure
    .input(z.object({ outletId: z.string(), date: z.coerce.date().optional() }))
    .query(async ({ ctx, input }) => {
      const date = input.date ?? new Date();
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);

      const orders = await ctx.db.fBOrder.findMany({
        where: {
          outletId: input.outletId,
          createdAt: { gte: start, lte: end },
          status: { not: "CANCELLED" },
        },
        select: { subtotal: true, taxAmount: true, total: true, isChargedToRoom: true },
      });

      const totalOrders = orders.length;
      const totalSales = orders.reduce((s, o) => s + Number(o.total), 0);
      const chargedToRoom = orders.filter((o) => o.isChargedToRoom).reduce((s, o) => s + Number(o.total), 0);
      const cashSales = totalSales - chargedToRoom;

      return { totalOrders, totalSales, chargedToRoom, cashSales };
    }),

  // ─── Tables ──────────────────────────────────────────────────
  getTables: staffProcedure
    .input(z.object({ outletId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.tableLayout.findMany({
        where: { outletId: input.outletId, isActive: true },
        orderBy: { tableNo: "asc" },
        include: {
          orders: {
            where: { status: { in: ["NEW", "PREPARING", "READY"] } },
            select: { id: true, status: true, total: true, covers: true },
          },
        },
      });
    }),

  // ─── Floor Plan Builder ───────────────────────────────────────
  upsertTable: staffProcedure
    .input(z.object({
      id: z.string().optional(),
      outletId: z.string(),
      tableNo: z.string().min(1),
      capacity: z.number().int().min(1),
      shape: z.enum(["ROUND", "SQUARE", "RECTANGLE", "OVAL"]).default("ROUND"),
      posX: z.number().int().default(0),
      posY: z.number().int().default(0),
      isActive: z.boolean().default(true),
    }))
    .mutation(async ({ ctx, input }) => {
      // Verify outlet belongs to resort
      const outlet = await ctx.db.outlet.findFirst({
        where: { id: input.outletId, resortId: ctx.resortId },
      });
      if (!outlet) throw new TRPCError({ code: "NOT_FOUND", message: "Outlet not found" });

      const { id, ...data } = input;
      if (id) {
        return ctx.db.tableLayout.update({ where: { id }, data });
      }
      return ctx.db.tableLayout.create({ data });
    }),

  updateTablePositions: staffProcedure
    .input(z.object({
      tables: z.array(z.object({
        id: z.string(),
        posX: z.number().int(),
        posY: z.number().int(),
      })),
    }))
    .mutation(async ({ ctx, input }) => {
      await Promise.all(
        input.tables.map((t) =>
          ctx.db.tableLayout.update({
            where: { id: t.id },
            data: { posX: t.posX, posY: t.posY },
          })
        )
      );
      return { updated: input.tables.length };
    }),

  deleteTable: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.tableLayout.update({
        where: { id: input.id },
        data: { isActive: false },
      });
    }),

  updateTableStatus: staffProcedure
    .input(z.object({ id: z.string(), status: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.tableLayout.update({
        where: { id: input.id },
        data: { status: input.status },
      });
    }),

  // ─── Modifier management ──────────────────────────────────────
  getModifiers: staffProcedure
    .input(z.object({ menuItemId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.menuItemModifier.findMany({
        where: { menuItemId: input.menuItemId },
      });
    }),

  upsertModifier: staffProcedure
    .input(z.object({
      id: z.string().optional(),
      menuItemId: z.string(),
      name: z.string().min(1),
      options: z.array(z.object({
        label: z.string(),
        price: z.number().default(0),
      })),
      isRequired: z.boolean().default(false),
      multiSelect: z.boolean().default(false),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, options, ...data } = input;
      const optionsJson = options as Prisma.InputJsonValue;
      if (id) {
        return ctx.db.menuItemModifier.update({
          where: { id },
          data: { ...data, options: optionsJson },
        });
      }
      return ctx.db.menuItemModifier.create({
        data: { ...data, options: optionsJson },
      });
    }),

  deleteModifier: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.menuItemModifier.delete({ where: { id: input.id } });
    }),

  // ─── Combos ──────────────────────────────────────────────────
  getCombos: staffProcedure
    .input(z.object({ outletId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.fBCombo.findMany({
        where: { outletId: input.outletId },
        include: {
          items: { include: { menuItem: { select: { id: true, name: true, price: true } } } },
        },
        orderBy: { sortOrder: "asc" },
      });
    }),

  upsertCombo: staffProcedure
    .input(z.object({
      id: z.string().optional(),
      outletId: z.string(),
      name: z.string().min(1),
      description: z.string().optional(),
      price: z.number().min(0),
      isAvailable: z.boolean().default(true),
      itemIds: z.array(z.object({ menuItemId: z.string(), qty: z.number().int().min(1) })),
    }))
    .mutation(async ({ ctx, input }) => {
      const outlet = await ctx.db.outlet.findFirst({
        where: { id: input.outletId, resortId: ctx.resortId },
      });
      if (!outlet) throw new TRPCError({ code: "NOT_FOUND" });

      const { id, itemIds, price, ...rest } = input;
      const comboData = { ...rest, price: new Prisma.Decimal(price) };

      if (id) {
        await ctx.db.fBComboItem.deleteMany({ where: { comboId: id } });
        const combo = await ctx.db.fBCombo.update({ where: { id }, data: comboData });
        await ctx.db.fBComboItem.createMany({
          data: itemIds.map((i) => ({ comboId: combo.id, menuItemId: i.menuItemId, qty: i.qty })),
        });
        return combo;
      }
      const combo = await ctx.db.fBCombo.create({ data: comboData });
      await ctx.db.fBComboItem.createMany({
        data: itemIds.map((i) => ({ comboId: combo.id, menuItemId: i.menuItemId, qty: i.qty })),
      });
      return combo;
    }),

  deleteCombo: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.fBCombo.delete({ where: { id: input.id } });
    }),

  // ─── Split Bill ───────────────────────────────────────────────
  splitBill: staffProcedure
    .input(z.object({
      orderId: z.string(),
      splitCount: z.number().int().min(2).max(10),
    }))
    .mutation(async ({ ctx, input }) => {
      const order = await ctx.db.fBOrder.findFirst({
        where: { id: input.orderId, outlet: { resortId: ctx.resortId } },
        include: { orderItems: true },
      });
      if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Order not found" });
      if (order.splitParentId) throw new TRPCError({ code: "BAD_REQUEST", message: "Already a split order" });

      const splitSubtotal = Number(order.subtotal) / input.splitCount;
      const splitTax = Number(order.taxAmount) / input.splitCount;
      const splitTotal = Number(order.total) / input.splitCount;
      const billRef = `SPLIT-${order.id.slice(-6).toUpperCase()}`;

      const splits = await ctx.db.$transaction(
        Array.from({ length: input.splitCount }, (_, i) =>
          ctx.db.fBOrder.create({
            data: {
              outletId: order.outletId,
              tableId: order.tableId,
              roomNumber: order.roomNumber,
              guestId: order.guestId,
              guestName: order.guestName ? `${order.guestName} (Split ${i + 1})` : undefined,
              status: "NEW",
              covers: Math.ceil(order.covers / input.splitCount),
              subtotal: new Prisma.Decimal(splitSubtotal.toFixed(2)),
              taxAmount: new Prisma.Decimal(splitTax.toFixed(2)),
              total: new Prisma.Decimal(splitTotal.toFixed(2)),
              splitParentId: order.id,
              splitIndex: i + 1,
              billRef,
              notes: `Split ${i + 1}/${input.splitCount} of order #${order.id.slice(-6)}`,
            },
          })
        )
      );

      // Mark parent as split
      await ctx.db.fBOrder.update({
        where: { id: order.id },
        data: { status: "CANCELLED", billRef },
      });

      return { splits, billRef };
    }),

  // ─── Close Bill / Settle ─────────────────────────────────────
  settleBill: staffProcedure
    .input(z.object({
      orderId: z.string(),
      paymentMethod: z.enum(["CASH", "CARD", "UPI", "ROOM_CHARGE", "CITY_LEDGER"]),
      discountAmount: z.number().min(0).default(0),
    }))
    .mutation(async ({ ctx, input }) => {
      const order = await ctx.db.fBOrder.findFirst({
        where: { id: input.orderId, outlet: { resortId: ctx.resortId } },
      });
      if (!order) throw new TRPCError({ code: "NOT_FOUND" });

      const newTotal = Math.max(0, Number(order.total) - input.discountAmount);

      return ctx.db.fBOrder.update({
        where: { id: input.orderId },
        data: {
          status: "DELIVERED",
          paidAt: new Date(),
          paymentMethod: input.paymentMethod,
          discountAmount: new Prisma.Decimal(input.discountAmount.toFixed(2)),
          total: new Prisma.Decimal(newTotal.toFixed(2)),
        },
      });
    }),

  // ─── Recipe costing ──────────────────────────────────────────
  getMenuItemWithRecipe: staffProcedure
    .input(z.object({ menuItemId: z.string() }))
    .query(async ({ ctx, input }) => {
      const item = await ctx.db.menuItem.findUnique({
        where: { id: input.menuItemId },
        include: {
          recipe: {
            include: {
              inventoryItem: {
                select: { id: true, name: true, unit: true, batches: {
                  select: { costPerUnit: true },
                  orderBy: { receivedDate: "desc" },
                  take: 1,
                }},
              },
            },
          },
          menuSection: { select: { outletId: true, outlet: { select: { resortId: true } } } },
        },
      });
      if (!item || item.menuSection?.outlet?.resortId !== ctx.resortId) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      const recipeCost = item.recipe.reduce((sum: number, r) => {
        const latestCost = r.inventoryItem.batches[0]?.costPerUnit ?? 0;
        return sum + Number(r.quantity) * Number(latestCost);
      }, 0);

      const grossProfit = Number(item.price) - recipeCost;
      const gpPercent = Number(item.price) > 0
        ? Math.round((grossProfit / Number(item.price)) * 100)
        : 0;

      return { ...item, recipeCost, grossProfit, gpPercent };
    }),

  upsertRecipeItem: staffProcedure
    .input(z.object({
      menuItemId: z.string(),
      inventoryItemId: z.string(),
      quantity: z.number().positive(),
      unit: z.string().min(1),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.menuItemRecipe.upsert({
        where: { menuItemId_inventoryItemId: { menuItemId: input.menuItemId, inventoryItemId: input.inventoryItemId } },
        create: input,
        update: { quantity: new Prisma.Decimal(input.quantity), unit: input.unit },
      });
    }),

  deleteRecipeItem: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.menuItemRecipe.delete({ where: { id: input.id } });
    }),

  getAllMenuItemsWithCost: staffProcedure
    .input(z.object({ outletId: z.string() }))
    .query(async ({ ctx, input }) => {
      const outlet = await ctx.db.outlet.findFirst({
        where: { id: input.outletId, resortId: ctx.resortId },
      });
      if (!outlet) throw new TRPCError({ code: "NOT_FOUND" });

      const items = await ctx.db.menuItem.findMany({
        where: { menuSection: { outletId: input.outletId } },
        include: {
          menuSection: { select: { name: true } },
          recipe: {
            include: {
              inventoryItem: {
                select: { name: true, unit: true, batches: {
                  select: { costPerUnit: true },
                  orderBy: { receivedDate: "desc" },
                  take: 1,
                }},
              },
            },
          },
        },
      });

      return items.map((item) => {
        const cost = item.recipe.reduce((s: number, r) => {
          const uc = r.inventoryItem.batches[0]?.costPerUnit ?? 0;
          return s + Number(r.quantity) * Number(uc);
        }, 0);
        const gp = Number(item.price) - cost;
        const gpPct = Number(item.price) > 0 ? Math.round((gp / Number(item.price)) * 100) : 0;
        return { ...item, cost, gp, gpPct };
      });
    }),

  // ─── F&B Reports ─────────────────────────────────────────────
  getOutletReport: staffProcedure
    .input(z.object({
      outletId: z.string().optional(),
      from: z.coerce.date(),
      to: z.coerce.date(),
    }))
    .query(async ({ ctx, input }) => {
      const outletWhere = input.outletId
        ? { id: input.outletId, resortId: ctx.resortId }
        : { resortId: ctx.resortId };

      const outlets = await ctx.db.outlet.findMany({
        where: outletWhere,
        select: { id: true, name: true, type: true },
      });

      const results = await Promise.all(
        outlets.map(async (outlet) => {
          const orders = await ctx.db.fBOrder.findMany({
            where: {
              outletId: outlet.id,
              createdAt: { gte: input.from, lte: input.to },
              status: { notIn: ["CANCELLED"] },
              splitParentId: null,
            },
            select: {
              total: true, subtotal: true, taxAmount: true,
              covers: true, isChargedToRoom: true,
              paymentMethod: true, createdAt: true,
            },
          });

          const totalRevenue = orders.reduce((s, o) => s + Number(o.total), 0);
          const totalCovers = orders.reduce((s, o) => s + o.covers, 0);
          const roomCharge = orders.filter((o) => o.isChargedToRoom).reduce((s, o) => s + Number(o.total), 0);
          const avgCheck = orders.length > 0 ? totalRevenue / orders.length : 0;
          const revPerCover = totalCovers > 0 ? totalRevenue / totalCovers : 0;

          // Hourly spread
          const hourly: Record<number, number> = {};
          orders.forEach((o) => {
            const h = new Date(o.createdAt).getHours();
            hourly[h] = (hourly[h] ?? 0) + Number(o.total);
          });

          return {
            outlet,
            totalOrders: orders.length,
            totalRevenue,
            totalCovers,
            roomCharge,
            cashSales: totalRevenue - roomCharge,
            avgCheck,
            revPerCover,
            hourly,
          };
        })
      );

      return results;
    }),

  // ─── Dining Preferences ──────────────────────────────────────
  getDiningPreferences: staffProcedure
    .input(z.object({
      guestId: z.string().optional(),
      reservationId: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      return ctx.db.diningPreference.findFirst({
        where: {
          resortId: ctx.resortId,
          ...(input.guestId && { guestId: input.guestId }),
          ...(input.reservationId && { reservationId: input.reservationId }),
        },
      });
    }),

  upsertDiningPreference: staffProcedure
    .input(z.object({
      guestId: z.string().optional(),
      reservationId: z.string().optional(),
      dietaryNeeds: z.array(z.string()).default([]),
      allergies: z.array(z.string()).default([]),
      tablePreference: z.string().optional(),
      seatingPreference: z.string().optional(),
      occasions: z.array(z.string()).default([]),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.diningPreference.findFirst({
        where: {
          resortId: ctx.resortId,
          ...(input.guestId && { guestId: input.guestId }),
          ...(input.reservationId && { reservationId: input.reservationId }),
        },
      });
      if (existing) {
        return ctx.db.diningPreference.update({ where: { id: existing.id }, data: input });
      }
      return ctx.db.diningPreference.create({
        data: { resortId: ctx.resortId, ...input },
      });
    }),
});
