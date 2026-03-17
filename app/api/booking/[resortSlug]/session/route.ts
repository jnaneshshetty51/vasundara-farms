import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";

// GET /api/booking/[resortSlug]/session?token=<sessionToken>
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ resortSlug: string }> }
) {
  const { resortSlug } = await params;
  const token = req.nextUrl.searchParams.get("token");

  if (!token) {
    return NextResponse.json({ error: "token is required" }, { status: 400 });
  }

  const session = await db.bookingSession.findUnique({
    where: { sessionToken: token },
    include: { resort: { select: { slug: true } } },
  });

  if (!session || session.resort.slug !== resortSlug) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  // Update lastActivityAt
  await db.bookingSession.update({
    where: { id: session.id },
    data: { lastActivityAt: new Date() },
  });

  return NextResponse.json(session);
}

// PATCH /api/booking/[resortSlug]/session
// Partial update — keep session alive / save partial guest details
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ resortSlug: string }> }
) {
  const { resortSlug } = await params;

  const body = await req.json().catch(() => null);
  const { token, ...updates } = body ?? {};

  if (!token) {
    return NextResponse.json({ error: "token is required" }, { status: 400 });
  }

  const session = await db.bookingSession.findUnique({
    where: { sessionToken: token },
    include: { resort: { select: { slug: true } } },
  });

  if (!session || session.resort.slug !== resortSlug) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  if (session.status === "COMPLETED") {
    return NextResponse.json({ error: "Session already completed" }, { status: 409 });
  }

  const allowed = [
    "guestFirstName", "guestLastName", "guestEmail", "guestPhone",
    "guestNationality", "specialRequests", "extras",
    "selectedRoomTypeId", "selectedRoomTypeName", "selectedRatePlanId",
    "promoCodeId", "promoCodeText", "subtotal", "discountAmount", "taxAmount", "total",
  ];

  const data: Record<string, unknown> = { lastActivityAt: new Date() };
  for (const key of allowed) {
    if (key in updates) data[key] = updates[key];
  }

  const updated = await db.bookingSession.update({
    where: { id: session.id },
    data,
  });

  return NextResponse.json({ sessionToken: updated.sessionToken });
}
