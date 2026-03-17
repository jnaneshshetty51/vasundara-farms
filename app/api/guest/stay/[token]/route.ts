import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";

// ─── GET: fetch in-stay data by checkin token ─────────────────────────────────
// Returns reservation, room key, messages, concierge recommendations
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;

  const session = await db.digitalCheckin.findUnique({
    where:   { token },
    include: {
      reservation: {
        select: {
          id:             true,
          confirmationNo: true,
          checkInDate:    true,
          checkOutDate:   true,
          status:         true,
          adults:         true,
          children:       true,
          guest: {
            select: { firstName: true, lastName: true, email: true, phone: true },
          },
          reservationRooms: {
            include: { roomType: { select: { name: true } } },
            take: 1,
          },
          resort: {
            select: {
              id:           true,
              name:         true,
              logoUrl:      true,
              address:      true,
              checkInTime:  true,
              checkOutTime: true,
              phone:        true,
            },
          },
        },
      },
    },
  });

  if (!session) {
    return NextResponse.json({ error: "Invalid link" }, { status: 404 });
  }

  const res = session.reservation;

  // Active room key
  const roomKey = await db.roomKey.findFirst({
    where: {
      reservationId: res.id,
      isActive:      true,
      validUntil:    { gte: new Date() },
    },
    select: { code: true, roomNumber: true, validUntil: true },
  });

  // Last 100 messages
  const messages = await db.guestMessage.findMany({
    where:   { reservationId: res.id },
    orderBy: { createdAt: "asc" },
    take:    100,
    select: {
      id:        true,
      content:   true,
      direction: true,
      channel:   true,
      isRead:    true,
      createdAt: true,
    },
  });

  // Concierge recommendations for this resort
  const recommendations = await db.conciergeRecommendation.findMany({
    where:   { resortId: res.resort.id, isActive: true },
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }],
    select: {
      id:          true,
      category:    true,
      name:        true,
      description: true,
      address:     true,
      distance:    true,
      website:     true,
      phone:       true,
      rating:      true,
      priceRange:  true,
      tags:        true,
    },
  });

  return NextResponse.json({
    checkin:         session,
    reservation:     res,
    roomKey,
    messages,
    recommendations,
  });
}

// ─── POST: send a guest message ───────────────────────────────────────────────
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;

  const session = await db.digitalCheckin.findUnique({
    where:   { token },
    select: { reservation: { select: { id: true, resortId: true } } },
  });

  if (!session) {
    return NextResponse.json({ error: "Invalid link" }, { status: 404 });
  }

  const body = (await req.json()) as { content?: string };
  if (!body.content?.trim()) {
    return NextResponse.json({ error: "content is required" }, { status: 400 });
  }

  const msg = await db.guestMessage.create({
    data: {
      resortId:      session.reservation.resortId,
      reservationId: session.reservation.id,
      direction:     "INBOUND",
      channel:       "APP",
      content:       body.content.trim(),
    },
    select: { id: true, content: true, direction: true, createdAt: true },
  });

  return NextResponse.json(msg, { status: 201 });
}
