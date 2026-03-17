import { createTRPCRouter, staffProcedure, createPermissionProcedure } from "@/server/api/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";

const folioApprove = createPermissionProcedure("folio", "approve");

export const folioRouter = createTRPCRouter({
  // ─── Get folio for a reservation ─────────────────────────────
  getByReservation: staffProcedure
    .input(z.object({ reservationId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.folio.findMany({
        where: {
          reservationId: input.reservationId,
          resortId: ctx.resortId,
        },
        include: {
          items: { orderBy: { postedAt: "asc" } },
          payments: { orderBy: { paidAt: "asc" } },
          reservation: {
            include: {
              guest: { select: { id: true, firstName: true, lastName: true } },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      });
    }),

  // ─── Post a charge ────────────────────────────────────────────
  postCharge: staffProcedure
    .input(
      z.object({
        folioId: z.string(),
        type: z.enum([
          "ROOM_CHARGE", "FB_CHARGE", "SPA", "LAUNDRY", "MINIBAR",
          "TELEPHONE", "TRANSPORT", "EVENT", "MISC", "DISCOUNT",
          "TAX", "SERVICE_CHARGE",
        ]),
        description: z.string().min(1),
        qty: z.number().min(0).default(1),
        unitPrice: z.number(),
        taxAmount: z.number().default(0),
        discount: z.number().default(0),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const folio = await ctx.db.folio.findFirst({
        where: { id: input.folioId, resortId: ctx.resortId, status: "OPEN" },
      });
      if (!folio) throw new TRPCError({ code: "NOT_FOUND", message: "Open folio not found" });

      const subtotal = input.qty * input.unitPrice - input.discount;
      const total = subtotal + input.taxAmount;

      return ctx.db.folioItem.create({
        data: {
          folioId: input.folioId,
          type: input.type,
          description: input.description,
          qty: input.qty,
          unitPrice: input.unitPrice,
          discount: input.discount,
          taxAmount: input.taxAmount,
          subtotal,
          total,
        },
      });
    }),

  // ─── Void a charge ────────────────────────────────────────────
  voidItem: folioApprove
    .input(
      z.object({
        itemId: z.string(),
        reason: z.string().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const item = await ctx.db.folioItem.findFirst({
        where: {
          id: input.itemId,
          folio: { resortId: ctx.resortId, status: "OPEN" },
          isVoided: false,
        },
      });
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Folio item not found or already voided" });

      return ctx.db.$transaction([
        ctx.db.folioItem.update({
          where: { id: input.itemId },
          data: { isVoided: true, voidReason: input.reason, voidedAt: new Date() },
        }),
        ctx.db.folioItem.create({
          data: {
            folioId: item.folioId,
            type: item.type,
            description: `VOID: ${item.description} (${input.reason})`,
            qty: item.qty,
            unitPrice: -Number(item.unitPrice),
            taxAmount: -Number(item.taxAmount),
            discount: 0,
            subtotal: -Number(item.subtotal),
            total: -Number(item.total),
          },
        }),
      ]);
    }),

  // ─── Add payment ──────────────────────────────────────────────
  addPayment: staffProcedure
    .input(
      z.object({
        folioId: z.string(),
        method: z.enum([
          "CASH", "CREDIT_CARD", "DEBIT_CARD", "UPI", "BANK_TRANSFER",
          "TRAVEL_AGENT_VOUCHER", "CITY_LEDGER", "STRIPE",
          "FOREIGN_CURRENCY", "COMPLIMENTARY",
        ]),
        amount: z.number().min(0.01),
        transactionRef: z.string().optional(),
        notes: z.string().optional(),
        currency: z.string().default("INR"),
        exchangeRate: z.number().default(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const folio = await ctx.db.folio.findFirst({
        where: { id: input.folioId, resortId: ctx.resortId, status: "OPEN" },
      });
      if (!folio) throw new TRPCError({ code: "NOT_FOUND", message: "Open folio not found" });

      return ctx.db.$transaction(async (tx) => {
        const payment = await tx.payment.create({
          data: {
            folioId: input.folioId,
            resortId: ctx.resortId,
            method: input.method,
            amount: input.amount,
            amountInBaseCurrency: input.amount * input.exchangeRate,
            transactionRef: input.transactionRef,
            notes: input.notes,
            currency: input.currency,
            exchangeRate: input.exchangeRate,
            collectedById: ctx.staffId!,
          },
        });

        await tx.folioItem.create({
          data: {
            folioId: input.folioId,
            type: "ADVANCE_APPLICATION",
            description: `Payment — ${input.method.replace(/_/g, " ")}${input.transactionRef ? ` (${input.transactionRef})` : ""}`,
            qty: 1,
            unitPrice: -input.amount,
            subtotal: -input.amount,
            total: -input.amount,
          },
        });

        return payment;
      });
    }),

  // ─── Apply discount ───────────────────────────────────────────
  applyDiscount: folioApprove
    .input(
      z.object({
        folioId: z.string(),
        amount: z.number().min(0.01),
        reason: z.string().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const folio = await ctx.db.folio.findFirst({
        where: { id: input.folioId, resortId: ctx.resortId, status: "OPEN" },
      });
      if (!folio) throw new TRPCError({ code: "NOT_FOUND", message: "Open folio not found" });

      return ctx.db.folioItem.create({
        data: {
          folioId: input.folioId,
          type: "DISCOUNT",
          description: `Discount: ${input.reason}`,
          qty: 1,
          unitPrice: -input.amount,
          subtotal: -input.amount,
          total: -input.amount,
        },
      });
    }),

  // ─── Post complimentary ───────────────────────────────────────
  postComp: folioApprove
    .input(
      z.object({
        folioId: z.string(),
        amount: z.number().min(0.01),
        description: z.string().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const folio = await ctx.db.folio.findFirst({
        where: { id: input.folioId, resortId: ctx.resortId, status: "OPEN" },
      });
      if (!folio) throw new TRPCError({ code: "NOT_FOUND", message: "Open folio not found" });

      return ctx.db.$transaction([
        ctx.db.folioItem.create({
          data: {
            folioId: input.folioId,
            type: "CREDIT_MEMO",
            description: `COMP: ${input.description}`,
            qty: 1,
            unitPrice: -input.amount,
            subtotal: -input.amount,
            total: -input.amount,
          },
        }),
        ctx.db.payment.create({
          data: {
            folioId: input.folioId,
            resortId: ctx.resortId,
            method: "COMPLIMENTARY",
            amount: input.amount,
            amountInBaseCurrency: input.amount,
            notes: input.description,
            collectedById: ctx.staffId!,
          },
        }),
      ]);
    }),

  // ─── Transfer item between folios ────────────────────────────
  transferItem: staffProcedure
    .input(z.object({ itemId: z.string(), toFolioId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const item = await ctx.db.folioItem.findFirst({
        where: {
          id: input.itemId,
          folio: { resortId: ctx.resortId },
          isVoided: false,
        },
      });
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Folio item not found" });

      const targetFolio = await ctx.db.folio.findFirst({
        where: { id: input.toFolioId, resortId: ctx.resortId, status: "OPEN" },
      });
      if (!targetFolio) throw new TRPCError({ code: "NOT_FOUND", message: "Target folio not found" });

      return ctx.db.$transaction([
        ctx.db.folioItem.update({
          where: { id: input.itemId },
          data: { isVoided: true, voidReason: `Transferred to folio ${input.toFolioId}` },
        }),
        ctx.db.folioItem.create({
          data: {
            folioId: item.folioId,
            type: item.type,
            description: `TRANSFER OUT: ${item.description}`,
            qty: item.qty,
            unitPrice: -Number(item.unitPrice),
            subtotal: -Number(item.subtotal),
            total: -Number(item.total),
            taxAmount: -Number(item.taxAmount),
          },
        }),
        ctx.db.folioItem.create({
          data: {
            folioId: input.toFolioId,
            type: item.type,
            description: `TRANSFER IN: ${item.description}`,
            qty: item.qty,
            unitPrice: item.unitPrice,
            subtotal: item.subtotal,
            total: item.total,
            taxAmount: item.taxAmount,
            discount: item.discount,
          },
        }),
      ]);
    }),

  // ─── Create additional folio ──────────────────────────────────
  createAdditional: staffProcedure
    .input(z.object({ reservationId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const reservation = await ctx.db.reservation.findFirst({
        where: { id: input.reservationId, resortId: ctx.resortId },
      });
      if (!reservation) throw new TRPCError({ code: "NOT_FOUND", message: "Reservation not found" });

      return ctx.db.folio.create({
        data: {
          resortId: ctx.resortId,
          reservationId: input.reservationId,
          type: "ADDITIONAL",
          status: "OPEN",
        },
      });
    }),

  // ─── Close folio ──────────────────────────────────────────────
  close: staffProcedure
    .input(z.object({ folioId: z.string(), force: z.boolean().default(false) }))
    .mutation(async ({ ctx, input }) => {
      const folio = await ctx.db.folio.findFirst({
        where: { id: input.folioId, resortId: ctx.resortId, status: "OPEN" },
        include: {
          items: { where: { isVoided: false } },
          payments: true,
        },
      });
      if (!folio) throw new TRPCError({ code: "NOT_FOUND", message: "Open folio not found" });

      const totalCharges = folio.items.reduce((s, i) => s + Number(i.total), 0);
      const totalPayments = folio.payments.reduce((s, p) => s + Number(p.amount), 0);
      const balance = totalCharges - totalPayments;

      if (!input.force && balance > 0.01) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Outstanding balance ₹${balance.toFixed(2)} must be settled before closing`,
        });
      }

      return ctx.db.folio.update({
        where: { id: input.folioId },
        data: { status: "CLOSED", closedAt: new Date() },
      });
    }),

  // ─── Get summary ──────────────────────────────────────────────
  getSummary: staffProcedure
    .input(z.object({ folioId: z.string() }))
    .query(async ({ ctx, input }) => {
      const folio = await ctx.db.folio.findFirst({
        where: { id: input.folioId, resortId: ctx.resortId },
        include: {
          items: { where: { isVoided: false } },
          payments: true,
        },
      });
      if (!folio) throw new TRPCError({ code: "NOT_FOUND", message: "Folio not found" });

      const totalCharges = folio.items.reduce((s, i) => s + Number(i.total), 0);
      const totalPayments = folio.payments.reduce((s, p) => s + Number(p.amount), 0);

      return {
        folio,
        totalCharges,
        totalPayments,
        balance: totalCharges - totalPayments,
      };
    }),
});
