import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";

// ─── GET: fetch check-in session ──────────────────────────────────────────────
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;

  const session = await db.digitalCheckin.findUnique({
    where: { token },
    include: {
      reservation: {
        select: {
          confirmationNo: true,
          checkInDate: true,
          checkOutDate: true,
          nights: true,
          adults: true,
          children: true,
          guest: { select: { firstName: true, lastName: true, email: true, phone: true } },
          reservationRooms: { include: { roomType: { select: { name: true } } }, take: 1 },
          resort: { select: { name: true, logoUrl: true, address: true, checkInTime: true } },
        },
      },
    },
  });

  if (!session) {
    return NextResponse.json({ error: "Invalid or expired check-in link" }, { status: 404 });
  }

  if (session.expiresAt && session.expiresAt < new Date()) {
    return NextResponse.json({ error: "This check-in link has expired" }, { status: 410 });
  }

  return NextResponse.json(session);
}

// ─── POST: submit ID / signature ─────────────────────────────────────────────
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;

  const session = await db.digitalCheckin.findUnique({ where: { token } });
  if (!session) {
    return NextResponse.json({ error: "Invalid check-in link" }, { status: 404 });
  }
  if (session.expiresAt && session.expiresAt < new Date()) {
    return NextResponse.json({ error: "Check-in link has expired" }, { status: 410 });
  }

  const body = (await req.json()) as { idDocumentUrl?: string; signatureUrl?: string };

  const newStatus = body.signatureUrl ? "SIGNED"
    : body.idDocumentUrl ? "ID_UPLOADED"
    : session.status;

  const guestIp =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    undefined;

  const updated = await db.digitalCheckin.update({
    where: { token },
    data: {
      idDocumentUrl: body.idDocumentUrl ?? session.idDocumentUrl,
      signatureUrl:  body.signatureUrl  ?? session.signatureUrl,
      signedAt:      body.signatureUrl  ? new Date() : session.signedAt,
      guestIp:       guestIp ?? session.guestIp,
      status:        newStatus,
    },
    select: { id: true, status: true, token: true },
  });

  return NextResponse.json(updated);
}
