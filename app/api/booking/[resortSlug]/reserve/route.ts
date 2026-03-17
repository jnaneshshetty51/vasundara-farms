import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";
import Stripe from "stripe";

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  return new Stripe(key, { apiVersion: "2026-01-28.clover" });
}

// POST /api/booking/[resortSlug]/reserve
// Creates/updates a BookingSession and returns a Stripe PaymentIntent client_secret
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ resortSlug: string }> }
) {
  const stripe = getStripe();
  const { resortSlug } = await params;

  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const {
    sessionToken,
    checkIn,
    checkOut,
    nights,
    adults = 1,
    children = 0,
    selectedRoomTypeId,
    selectedRoomTypeName,
    selectedRatePlanId,
    extras,
    guestFirstName,
    guestLastName,
    guestEmail,
    guestPhone,
    guestNationality,
    specialRequests,
    promoCodeId,
    promoCodeText,
    subtotal,
    discountAmount = 0,
    taxAmount,
    total,
  } = body;

  if (!checkIn || !checkOut || !selectedRoomTypeId || !guestEmail || !guestFirstName || !guestLastName) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const resort = await db.resort.findUnique({
    where: { slug: resortSlug, isActive: true },
    select: { id: true, currency: true, name: true },
  });
  if (!resort) {
    return NextResponse.json({ error: "Resort not found" }, { status: 404 });
  }

  // Verify room type still available
  const checkInDate = new Date(checkIn);
  const checkOutDate = new Date(checkOut);

  const occupied = await db.reservationRoom.count({
    where: {
      roomTypeId: selectedRoomTypeId,
      reservation: {
        resortId: resort.id,
        status: { in: ["CONFIRMED", "CHECKED_IN", "INQUIRY"] },
      },
      checkInDate: { lt: checkOutDate },
      checkOutDate: { gt: checkInDate },
    },
  });

  const totalRooms = await db.room.count({
    where: {
      resortId: resort.id,
      roomTypeId: selectedRoomTypeId,
      status: { not: "OUT_OF_ORDER" },
    },
  });

  if (occupied >= totalRooms) {
    return NextResponse.json({ error: "No rooms available for the selected dates" }, { status: 409 });
  }

  // Calculate tax if not provided (18% GST on room)
  const sub = Number(subtotal) || 0;
  const disc = Number(discountAmount) || 0;
  const taxable = sub - disc;
  const computedTax = taxAmount != null ? Number(taxAmount) : Math.round(taxable * 0.18 * 100) / 100;
  const computedTotal = total != null ? Number(total) : taxable + computedTax;

  const amountInPaise = Math.round(computedTotal * 100); // Stripe uses smallest currency unit

  // Create or update BookingSession
  let session;
  if (sessionToken) {
    session = await db.bookingSession.update({
      where: { sessionToken },
      data: {
        checkIn: checkInDate,
        checkOut: checkOutDate,
        nights: Number(nights),
        adults,
        children,
        selectedRoomTypeId,
        selectedRoomTypeName,
        selectedRatePlanId,
        extras,
        guestFirstName,
        guestLastName,
        guestEmail,
        guestPhone,
        guestNationality,
        specialRequests,
        promoCodeId,
        promoCodeText,
        subtotal: sub,
        discountAmount: disc,
        taxAmount: computedTax,
        total: computedTotal,
        status: "PAYMENT_PENDING",
        lastActivityAt: new Date(),
      },
    }).catch(() => null);
  }

  if (!session) {
    session = await db.bookingSession.create({
      data: {
        resortId: resort.id,
        checkIn: checkInDate,
        checkOut: checkOutDate,
        nights: Number(nights),
        adults,
        children,
        selectedRoomTypeId,
        selectedRoomTypeName,
        selectedRatePlanId,
        extras,
        guestFirstName,
        guestLastName,
        guestEmail,
        guestPhone,
        guestNationality,
        specialRequests,
        promoCodeId,
        promoCodeText,
        subtotal: sub,
        discountAmount: disc,
        taxAmount: computedTax,
        total: computedTotal,
        status: "PAYMENT_PENDING",
        lastActivityAt: new Date(),
      },
    });
  }

  // Create or retrieve Stripe PaymentIntent
  let paymentIntent;
  if (session.stripePaymentIntentId) {
    try {
      paymentIntent = await stripe.paymentIntents.retrieve(session.stripePaymentIntentId);
      if (paymentIntent.status !== "succeeded" && paymentIntent.amount !== amountInPaise) {
        paymentIntent = await stripe.paymentIntents.update(session.stripePaymentIntentId, {
          amount: amountInPaise,
        });
      }
    } catch {
      paymentIntent = null;
    }
  }

  if (!paymentIntent || paymentIntent.status === "succeeded") {
    paymentIntent = await stripe.paymentIntents.create({
      amount: amountInPaise,
      currency: resort.currency.toLowerCase(),
      metadata: {
        sessionToken: session.sessionToken,
        resortSlug,
        guestEmail,
        guestName: `${guestFirstName} ${guestLastName}`,
      },
      description: `Booking at ${resort.name} — ${checkIn} to ${checkOut}`,
      receipt_email: guestEmail,
    });
  }

  // Store PaymentIntent info on session
  await db.bookingSession.update({
    where: { id: session.id },
    data: {
      stripePaymentIntentId: paymentIntent.id,
      stripeClientSecret: paymentIntent.client_secret,
    },
  });

  return NextResponse.json({
    sessionToken: session.sessionToken,
    clientSecret: paymentIntent.client_secret,
    total: computedTotal,
    taxAmount: computedTax,
    discountAmount: disc,
  });
}
