import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";

// POST /api/booking/[resortSlug]/promo
// Body: { code, subtotal, nights, roomTypeId? }
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ resortSlug: string }> }
) {
  const { resortSlug } = await params;

  const body = await req.json().catch(() => null);
  if (!body?.code) {
    return NextResponse.json({ error: "code is required" }, { status: 400 });
  }

  const resort = await db.resort.findUnique({
    where: { slug: resortSlug, isActive: true },
    select: { id: true },
  });
  if (!resort) {
    return NextResponse.json({ error: "Resort not found" }, { status: 404 });
  }

  const now = new Date();
  const promo = await db.promoCode.findFirst({
    where: {
      resortId: resort.id,
      code: { equals: body.code, mode: "insensitive" },
      isActive: true,
      validFrom: { lte: now },
      validUntil: { gte: now },
    },
  });

  if (!promo) {
    return NextResponse.json({ valid: false, error: "Invalid or expired promo code" });
  }

  // Check max uses
  if (promo.maxUses !== null && promo.usedCount >= promo.maxUses) {
    return NextResponse.json({ valid: false, error: "Promo code has reached its usage limit" });
  }

  // Check minimum stay
  if (promo.minStayNights && body.nights < promo.minStayNights) {
    return NextResponse.json({
      valid: false,
      error: `Minimum ${promo.minStayNights} night stay required for this code`,
    });
  }

  // Check minimum amount
  if (promo.minAmount && Number(body.subtotal) < Number(promo.minAmount)) {
    return NextResponse.json({
      valid: false,
      error: `Minimum booking amount of ${promo.minAmount} required`,
    });
  }

  // Check applicable room types
  if (
    promo.applicableRoomTypeIds.length > 0 &&
    body.roomTypeId &&
    !promo.applicableRoomTypeIds.includes(body.roomTypeId)
  ) {
    return NextResponse.json({
      valid: false,
      error: "This promo code is not valid for the selected room type",
    });
  }

  // Calculate discount
  let discountAmount = 0;
  const subtotal = Number(body.subtotal) || 0;

  if (promo.type === "PERCENTAGE") {
    discountAmount = (subtotal * Number(promo.value)) / 100;
  } else if (promo.type === "FIXED_AMOUNT") {
    discountAmount = Math.min(Number(promo.value), subtotal);
  } else if (promo.type === "FREE_NIGHT") {
    const ratePerNight = subtotal / (body.nights || 1);
    discountAmount = ratePerNight * Number(promo.value);
  }

  return NextResponse.json({
    valid: true,
    promoCodeId: promo.id,
    code: promo.code,
    description: promo.description,
    type: promo.type,
    value: Number(promo.value),
    discountAmount: Math.round(discountAmount * 100) / 100,
  });
}
