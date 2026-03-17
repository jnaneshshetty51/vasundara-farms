import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";

// ─── GET: fetch review request ────────────────────────────────────────────────
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;

  const reviewReq = await db.reviewRequest.findUnique({
    where: { token },
    include: {
      guest:       { select: { firstName: true, lastName: true } },
      reservation: {
        include: {
          resort:           { select: { name: true, logoUrl: true } },
          reservationRooms: { include: { roomType: { select: { name: true } } }, take: 1 },
        },
      },
    },
  });

  if (!reviewReq) {
    return NextResponse.json({ error: "Invalid review link" }, { status: 404 });
  }

  return NextResponse.json(reviewReq);
}

// ─── POST: submit NPS + review ────────────────────────────────────────────────
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;

  const reviewReq = await db.reviewRequest.findUnique({ where: { token } });
  if (!reviewReq) {
    return NextResponse.json({ error: "Invalid review link" }, { status: 404 });
  }
  if (reviewReq.respondedAt) {
    return NextResponse.json({ error: "Review already submitted" }, { status: 409 });
  }

  const body = (await req.json()) as {
    nps:         number;
    rating?:     number;
    reviewTitle?: string;
    reviewText?:  string;
    isPublic?:    boolean;
  };

  if (typeof body.nps !== "number" || body.nps < 0 || body.nps > 10) {
    return NextResponse.json({ error: "nps must be 0–10" }, { status: 400 });
  }

  const updated = await db.reviewRequest.update({
    where: { token },
    data: {
      nps:         body.nps,
      rating:      body.rating ?? null,
      reviewTitle: body.reviewTitle ?? null,
      reviewText:  body.reviewText  ?? null,
      isPublic:    body.isPublic ?? false,
      respondedAt: new Date(),
    },
    select: { id: true, nps: true, respondedAt: true },
  });

  return NextResponse.json(updated);
}
