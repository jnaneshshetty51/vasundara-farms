import { createTRPCRouter, staffProcedure } from "@/server/api/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";

export const inventoryRouter = createTRPCRouter({
  // ─── Items ──────────────────────────────────────────────────
  getItems: staffProcedure
    .input(
      z.object({
        search: z.string().optional(),
        categoryId: z.string().optional(),
        lowStock: z.boolean().optional(),
        isMinibarItem: z.boolean().optional(),
        limit: z.number().int().default(100),
      }).optional()
    )
    .query(async ({ ctx, input }) => {
      const { search, categoryId, lowStock, isMinibarItem, limit = 100 } = input ?? {};
      return ctx.db.inventoryItem.findMany({
        where: {
          resortId: ctx.resortId,
          isActive: true,
          ...(categoryId && { categoryId }),
          ...(isMinibarItem !== undefined && { isMinibarItem }),
          ...(search && {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { sku: { contains: search, mode: "insensitive" as const } },
            ],
          }),
          ...(lowStock && {
            currentStock: { lte: ctx.db.inventoryItem.fields.reorderLevel },
          }),
        },
        orderBy: { name: "asc" },
        take: limit,
        include: {
          category: { select: { id: true, name: true } },
          supplier: { select: { id: true, name: true } },
        },
      });
    }),

  getLowStockItems: staffProcedure.query(async ({ ctx }) => {
    // Raw query workaround since Prisma doesn't support column comparison in where
    const items = await ctx.db.inventoryItem.findMany({
      where: { resortId: ctx.resortId, isActive: true },
      include: { category: { select: { id: true, name: true } } },
    });
    return items.filter(
      (item) => Number(item.currentStock) <= Number(item.reorderLevel) && Number(item.reorderLevel) > 0
    );
  }),

  getItemById: staffProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const item = await ctx.db.inventoryItem.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
        include: {
          category: true,
          supplier: true,
          batches: { orderBy: { receivedDate: "asc" }, where: { remainingQty: { gt: 0 } } },
          adjustments: { orderBy: { adjustedAt: "desc" }, take: 20 },
        },
      });
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Item not found" });
      return item;
    }),

  createItem: staffProcedure
    .input(
      z.object({
        name: z.string().min(1),
        sku: z.string().optional(),
        unit: z.string().min(1),
        categoryId: z.string().optional(),
        supplierId: z.string().optional(),
        description: z.string().optional(),
        reorderLevel: z.number().default(0),
        maxStockLevel: z.number().optional(),
        isMinibarItem: z.boolean().default(false),
        minibarPrice: z.number().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.inventoryItem.create({
        data: { ...input, resortId: ctx.resortId },
      });
    }),

  updateItem: staffProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().optional(),
        unit: z.string().optional(),
        categoryId: z.string().optional(),
        supplierId: z.string().optional(),
        reorderLevel: z.number().optional(),
        maxStockLevel: z.number().optional(),
        isMinibarItem: z.boolean().optional(),
        minibarPrice: z.number().optional(),
        isActive: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      return ctx.db.inventoryItem.update({ where: { id }, data });
    }),

  // ─── Stock Adjustments ──────────────────────────────────────
  adjustStock: staffProcedure
    .input(
      z.object({
        inventoryItemId: z.string(),
        quantity: z.number(),
        reason: z.enum([
          "WASTAGE",
          "DAMAGED",
          "EXPIRY",
          "THEFT",
          "CORRECTION",
          "OPENING_STOCK",
          "OTHER",
        ]),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const item = await ctx.db.inventoryItem.findFirst({
        where: { id: input.inventoryItemId, resortId: ctx.resortId },
      });
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Item not found" });

      const newStock = Number(item.currentStock) + input.quantity;
      if (newStock < 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Insufficient stock" });
      }

      return ctx.db.$transaction([
        ctx.db.stockAdjustment.create({
          data: {
            inventoryItemId: input.inventoryItemId,
            quantity: input.quantity,
            reason: input.reason,
            notes: input.notes,
            adjustedBy: ctx.staffId ?? "system",
          },
        }),
        ctx.db.inventoryItem.update({
          where: { id: input.inventoryItemId },
          data: { currentStock: newStock },
        }),
      ]);
    }),

  // ─── Categories ─────────────────────────────────────────────
  getCategories: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.inventoryCategory.findMany({
      where: { resortId: ctx.resortId },
      orderBy: { name: "asc" },
      include: { _count: { select: { items: true } } },
    });
  }),

  createCategory: staffProcedure
    .input(
      z.object({
        name: z.string().min(1),
        parentId: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.inventoryCategory.create({
        data: { ...input, resortId: ctx.resortId },
      });
    }),

  // ─── Suppliers ──────────────────────────────────────────────
  getSuppliers: staffProcedure.query(async ({ ctx }) => {
    return ctx.db.supplier.findMany({
      where: { resortId: ctx.resortId, isActive: true },
      orderBy: { name: "asc" },
    });
  }),

  createSupplier: staffProcedure
    .input(
      z.object({
        name: z.string().min(1),
        contactName: z.string().optional(),
        email: z.email().optional(),
        phone: z.string().optional(),
        address: z.string().optional(),
        taxId: z.string().optional(),
        paymentTerms: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.supplier.create({
        data: { ...input, resortId: ctx.resortId },
      });
    }),

  // ─── Purchase Orders ────────────────────────────────────────
  getPurchaseOrders: staffProcedure
    .input(
      z.object({
        status: z
          .enum(["DRAFT", "PENDING_APPROVAL", "APPROVED", "ORDERED", "PARTIALLY_RECEIVED", "RECEIVED", "CANCELLED"])
          .optional(),
        limit: z.number().int().default(50),
      }).optional()
    )
    .query(async ({ ctx, input }) => {
      return ctx.db.purchaseOrder.findMany({
        where: {
          resortId: ctx.resortId,
          ...(input?.status && { status: input.status }),
        },
        orderBy: { createdAt: "desc" },
        take: input?.limit ?? 50,
        include: {
          supplier: { select: { id: true, name: true } },
          _count: { select: { items: true } },
        },
      });
    }),

  getPurchaseOrderById: staffProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const po = await ctx.db.purchaseOrder.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
        include: {
          supplier: true,
          items: {
            include: { inventoryItem: { select: { id: true, name: true, unit: true } } },
          },
          grns: { orderBy: { receivedAt: "desc" } },
        },
      });
      if (!po) throw new TRPCError({ code: "NOT_FOUND", message: "PO not found" });
      return po;
    }),

  createPurchaseOrder: staffProcedure
    .input(
      z.object({
        supplierId: z.string(),
        expectedDate: z.coerce.date().optional(),
        notes: z.string().optional(),
        items: z.array(
          z.object({
            inventoryItemId: z.string(),
            qty: z.number().positive(),
            unitCost: z.number().positive(),
          })
        ).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const poItems = input.items.map((item) => ({
        inventoryItemId: item.inventoryItemId,
        qty: item.qty,
        unitCost: item.unitCost,
        total: item.qty * item.unitCost,
        receivedQty: 0,
      }));
      const subtotal = poItems.reduce((s, i) => s + Number(i.total), 0);
      const taxAmount = 0; // Supplier tax calculated separately
      const total = subtotal + taxAmount;

      const poNumber = `PO-${Date.now()}`;

      return ctx.db.purchaseOrder.create({
        data: {
          resortId: ctx.resortId,
          supplierId: input.supplierId,
          poNumber,
          expectedDate: input.expectedDate,
          notes: input.notes,
          subtotal,
          taxAmount,
          total,
          items: { create: poItems },
        },
        include: { items: true, supplier: true },
      });
    }),

  approvePurchaseOrder: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const po = await ctx.db.purchaseOrder.findFirst({
        where: { id: input.id, resortId: ctx.resortId },
      });
      if (!po) throw new TRPCError({ code: "NOT_FOUND", message: "PO not found" });
      if (po.status !== "PENDING_APPROVAL") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "PO is not pending approval" });
      }
      return ctx.db.purchaseOrder.update({
        where: { id: input.id },
        data: { status: "APPROVED", approvedBy: ctx.staffId ?? "system", approvedAt: new Date() },
      });
    }),

  submitPurchaseOrder: staffProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.purchaseOrder.update({
        where: { id: input.id },
        data: { status: "PENDING_APPROVAL", orderDate: new Date() },
      });
    }),

  // ─── GRN ────────────────────────────────────────────────────
  createGRN: staffProcedure
    .input(
      z.object({
        purchaseOrderId: z.string(),
        notes: z.string().optional(),
        items: z.array(
          z.object({
            purchaseOrderItemId: z.string(),
            inventoryItemId: z.string(),
            receivedQty: z.number().positive(),
            unitCost: z.number().positive(),
            expiryDate: z.coerce.date().optional(),
          })
        ).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const grnNumber = `GRN-${Date.now()}`;
      const grn = await ctx.db.goodsReceiptNote.create({
        data: {
          purchaseOrderId: input.purchaseOrderId,
          grnNumber,
          notes: input.notes,
          receivedBy: ctx.staffId ?? "system",
        },
      });

      // Create inventory batches and update stock
      const batchCreates = input.items.map((item) =>
        ctx.db.inventoryBatch.create({
          data: {
            itemId: item.inventoryItemId,
            qty: item.receivedQty,
            remainingQty: item.receivedQty,
            costPerUnit: item.unitCost,
            receivedDate: new Date(),
            expiryDate: item.expiryDate,
            grnId: grn.id,
          },
        })
      );

      const stockUpdates = input.items.map((item) =>
        ctx.db.inventoryItem.update({
          where: { id: item.inventoryItemId },
          data: { currentStock: { increment: item.receivedQty } },
        })
      );

      const poItemUpdates = input.items.map((item) =>
        ctx.db.purchaseOrderItem.update({
          where: { id: item.purchaseOrderItemId },
          data: { receivedQty: { increment: item.receivedQty } },
        })
      );

      await ctx.db.$transaction([...batchCreates, ...stockUpdates, ...poItemUpdates]);

      // Check if fully received
      const po = await ctx.db.purchaseOrder.findUnique({
        where: { id: input.purchaseOrderId },
        include: { items: true },
      });
      if (po) {
        const allReceived = po.items.every(
          (item) => Number(item.receivedQty) >= Number(item.qty)
        );
        await ctx.db.purchaseOrder.update({
          where: { id: input.purchaseOrderId },
          data: { status: allReceived ? "RECEIVED" : "PARTIALLY_RECEIVED" },
        });
      }

      return grn;
    }),

  // ─── Dashboard Stats ─────────────────────────────────────────
  getDashboardStats: staffProcedure.query(async ({ ctx }) => {
    const [totalItems, suppliers, recentPOs, allItems] = await Promise.all([
      ctx.db.inventoryItem.count({ where: { resortId: ctx.resortId, isActive: true } }),
      ctx.db.supplier.count({ where: { resortId: ctx.resortId, isActive: true } }),
      ctx.db.purchaseOrder.findMany({
        where: { resortId: ctx.resortId, status: { in: ["PENDING_APPROVAL", "APPROVED", "ORDERED"] } },
        select: { id: true, poNumber: true, status: true, total: true },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      ctx.db.inventoryItem.findMany({
        where: { resortId: ctx.resortId, isActive: true },
        select: { currentStock: true, reorderLevel: true },
      }),
    ]);

    const lowStockCount = allItems.filter(
      (i) => Number(i.currentStock) <= Number(i.reorderLevel) && Number(i.reorderLevel) > 0
    ).length;

    return { totalItems, suppliers, recentPOs, lowStockCount };
  }),

  // ─── Department Transfers ─────────────────────────────────────
  getTransfers: staffProcedure
    .input(z.object({ limit: z.number().int().default(50) }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.db.departmentTransfer.findMany({
        include: {
          items: { include: { inventoryItem: { select: { id: true, name: true, unit: true } } } },
        },
        orderBy: { transferredAt: "desc" },
        take: input?.limit ?? 50,
      });
    }),

  createTransfer: staffProcedure
    .input(
      z.object({
        fromDeptName: z.string().min(1),
        toDeptName: z.string().min(1),
        notes: z.string().optional(),
        items: z.array(
          z.object({
            inventoryItemId: z.string(),
            qty: z.number().positive(),
          })
        ).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.$transaction(async (tx) => {
        const transfer = await tx.departmentTransfer.create({
          data: {
            fromDeptName: input.fromDeptName,
            toDeptName: input.toDeptName,
            notes: input.notes,
            items: {
              create: input.items.map((i) => ({
                inventoryItemId: i.inventoryItemId,
                quantity: i.qty,
                unitCost: 0,
              })),
            },
          },
          include: { items: true },
        });

        // Record stock adjustment and update running total
        for (const item of input.items) {
          await tx.stockAdjustment.create({
            data: {
              inventoryItemId: item.inventoryItemId,
              quantity: -item.qty,
              reason: "OTHER",
              notes: `Transfer to ${input.toDeptName}`,
            },
          });

          await tx.inventoryItem.update({
            where: { id: item.inventoryItemId },
            data: { currentStock: { decrement: item.qty } },
          });
        }

        return transfer;
      });
    }),
});
