import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";
import Stripe from "stripe";

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  return new Stripe(key, { apiVersion: "2026-01-28.clover" });
}

// POST /api/booking/[resortSlug]/confirm
// Called after Stripe payment succeeds — creates the actual Reservation
// Body: { sessionToken, paymentIntentId }
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ resortSlug: string }> }
) {
  const stripe = getStripe();
  const { resortSlug } = await params;

  const body = await req.json().catch(() => null);
  const { sessionToken, paymentIntentId } = body ?? {};

  if (!sessionToken || !paymentIntentId) {
    return NextResponse.json({ error: "sessionToken and paymentIntentId are required" }, { status: 400 });
  }

  const session = await db.bookingSession.findUnique({
    where: { sessionToken },
    include: { resort: { select: { id: true, slug: true, currency: true, name: true } } },
  });

  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  if (session.resort.slug !== resortSlug) {
    return NextResponse.json({ error: "Session mismatch" }, { status: 400 });
  }

  // If already completed, return the existing reservation
  if (session.status === "COMPLETED" && session.completedReservationId) {
    const existing = await db.reservation.findUnique({
      where: { id: session.completedReservationId },
      select: { id: true, confirmationNo: true },
    });
    return NextResponse.json({
      reservationId: existing?.id,
      confirmationNo: existing?.confirmationNo,
    });
  }

  // Verify payment succeeded with Stripe
  const pi = await stripe.paymentIntents.retrieve(paymentIntentId);
  if (pi.status !== "succeeded") {
    return NextResponse.json({ error: "Payment not confirmed" }, { status: 402 });
  }

  // Find or create guest
  let guest = await db.guest.findFirst({
    where: { resortId: session.resortId, email: session.guestEmail! },
  });

  if (!guest) {
    guest = await db.guest.create({
      data: {
        resortId: session.resortId,
        firstName: session.guestFirstName!,
        lastName: session.guestLastName!,
        email: session.guestEmail,
        phone: session.guestPhone,
        nationality: session.guestNationality,
      },
    });
  }

  // Generate confirmation number
  const confirmationNo = `WEB-${Date.now().toString(36).toUpperCase()}`;

  // Create reservation in a transaction
  const reservation = await db.$transaction(async (tx) => {
    const resv = await tx.reservation.create({
      data: {
        resortId: session.resortId,
        guestId: guest.id,
        confirmationNo,
        source: "WEBSITE",
        status: "CONFIRMED",
        checkInDate: session.checkIn,
        checkOutDate: session.checkOut,
        nights: session.nights,
        adults: session.adults,
        children: session.children,
        totalAmount: session.total ?? 0,
        depositAmount: session.total ?? 0,
        specialRequests: session.specialRequests,
        reservationRooms: {
          create: {
            roomTypeId: session.selectedRoomTypeId!,
            ratePlanId: session.selectedRatePlanId ?? "",
            checkInDate: session.checkIn,
            checkOutDate: session.checkOut,
            adults: session.adults,
            children: session.children,
            nights: session.nights,
            ratePerNight: session.subtotal
              ? Number(session.subtotal) / session.nights
              : 0,
            totalRoomCharge: session.subtotal ?? 0,
          },
        },
      },
    });

    // Create folio
    const folio = await tx.folio.create({
      data: {
        resortId: session.resortId,
        reservationId: resv.id,
        type: "PRIMARY",
        status: "OPEN",
      },
    });

    // Post advance deposit payment
    await tx.payment.create({
      data: {
        resortId: session.resortId,
        folioId: folio.id,
        method: "STRIPE",
        amount: session.total ?? 0,
        amountInBaseCurrency: session.total ?? 0,
        currency: session.resort.currency,
        exchangeRate: 1,
        transactionRef: paymentIntentId,
        notes: `Website booking — session ${sessionToken}`,
      },
    });

    // Increment promo code usage
    if (session.promoCodeId) {
      await tx.promoCode.update({
        where: { id: session.promoCodeId },
        data: { usedCount: { increment: 1 } },
      });
    }

    // Mark session completed
    await tx.bookingSession.update({
      where: { id: session.id },
      data: {
        status: "COMPLETED",
        completedReservationId: resv.id,
      },
    });

    return resv;
  });

  // TODO: Send confirmation email (Resend)
  // await sendBookingConfirmation({ ... })

  return NextResponse.json({
    reservationId: reservation.id,
    confirmationNo: reservation.confirmationNo,
    guestName: `${session.guestFirstName} ${session.guestLastName}`,
    guestEmail: session.guestEmail,
    checkIn: session.checkIn,
    checkOut: session.checkOut,
    nights: session.nights,
    roomTypeName: session.selectedRoomTypeName,
    total: session.total,
  });
}
