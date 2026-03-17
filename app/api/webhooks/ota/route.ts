import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";

/**
 * OTA Reservation Ingestion Webhook
 *
 * Accepts incoming reservations from channel managers or OTAs via a
 * standardised JSON format. Supports Booking.com, Expedia, Agoda, Airbnb,
 * and any custom channel manager that can POST to this endpoint.
 *
 * Authentication: Bearer token via OTA_WEBHOOK_SECRET env variable.
 * Each resort identifies itself via the `resortSlug` query param.
 *
 * POST /api/webhooks/ota?resortSlug=<slug>
 *
 * Expected body (OTA Reservation Payload):
 * {
 *   "action": "NEW_RESERVATION" | "MODIFY_RESERVATION" | "CANCEL_RESERVATION",
 *   "channel": "OTA_BOOKING" | "OTA_EXPEDIA" | "OTA_AGODA" | "OTA_AIRBNB" | "OTHER",
 *   "otaConfirmationNo": "BK-1234567",
 *   "guestFirstName": "John",
 *   "guestLastName": "Doe",
 *   "guestEmail": "john@example.com",
 *   "guestPhone": "+91 98765 43210",
 *   "guestNationality": "IN",
 *   "rooms": [
 *     {
 *       "roomTypeCode": "DLX",          // matches RoomType.code
 *       "checkInDate":  "2024-12-20",
 *       "checkOutDate": "2024-12-23",
 *       "adults": 2,
 *       "children": 0,
 *       "ratePerNight": 4500.00,
 *       "ratePlanCode": "BAR"            // optional, matches RatePlan.code
 *     }
 *   ],
 *   "totalAmount": 13500.00,
 *   "currency": "INR",
 *   "specialRequests": "High floor please",
 *   "estimatedArrivalTime": "15:00"
 * }
 */

type OTAAction = "NEW_RESERVATION" | "MODIFY_RESERVATION" | "CANCEL_RESERVATION";

type OTABookingSource =
  | "OTA_BOOKING" | "OTA_EXPEDIA" | "OTA_AGODA" | "OTA_AIRBNB" | "GDS" | "OTHER";

interface OTARoomPayload {
  roomTypeCode: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children?: number;
  ratePerNight: number;
  ratePlanCode?: string;
}

interface OTAReservationPayload {
  action: OTAAction;
  channel: OTABookingSource;
  otaConfirmationNo: string;
  guestFirstName: string;
  guestLastName: string;
  guestEmail?: string;
  guestPhone?: string;
  guestNationality?: string;
  rooms: OTARoomPayload[];
  totalAmount?: number;
  currency?: string;
  specialRequests?: string;
  estimatedArrivalTime?: string;
}

function generateConfirmationNo(): string {
  const year = new Date().getFullYear();
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `RES-${year}-${rand}`;
}

export async function POST(req: NextRequest) {
  // ── Auth ────────────────────────────────────────────────────────────────
  const authHeader = req.headers.get("authorization");
  const secret = process.env.OTA_WEBHOOK_SECRET;
  if (secret && authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // ── Resort lookup ───────────────────────────────────────────────────────
  const { searchParams } = new URL(req.url);
  const resortSlug = searchParams.get("resortSlug");
  if (!resortSlug) {
    return NextResponse.json({ error: "resortSlug query param required" }, { status: 400 });
  }

  const resort = await db.resort.findUnique({ where: { slug: resortSlug } });
  if (!resort) {
    return NextResponse.json({ error: "Resort not found" }, { status: 404 });
  }

  // ── Parse body ──────────────────────────────────────────────────────────
  let payload: OTAReservationPayload;
  try {
    payload = await req.json() as OTAReservationPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { action, channel, otaConfirmationNo, guestFirstName, guestLastName,
    guestEmail, guestPhone, guestNationality, rooms, totalAmount,
    specialRequests, estimatedArrivalTime } = payload;

  if (!action || !otaConfirmationNo || !guestFirstName || !guestLastName || !rooms?.length) {
    return NextResponse.json(
      { error: "action, otaConfirmationNo, guestFirstName, guestLastName, rooms are required" },
      { status: 400 }
    );
  }

  try {
    // ── CANCEL ─────────────────────────────────────────────────────────────
    if (action === "CANCEL_RESERVATION") {
      const existing = await db.reservation.findFirst({
        where: { resortId: resort.id, otaRefNo: otaConfirmationNo },
      });
      if (!existing) {
        return NextResponse.json({ error: "Reservation not found" }, { status: 404 });
      }
      await db.reservation.update({
        where: { id: existing.id },
        data: { status: "CANCELLED" },
      });
      return NextResponse.json({ success: true, action: "CANCELLED", id: existing.id });
    }

    // ── MODIFY ─────────────────────────────────────────────────────────────
    if (action === "MODIFY_RESERVATION") {
      const existing = await db.reservation.findFirst({
        where: { resortId: resort.id, otaRefNo: otaConfirmationNo },
      });
      if (!existing) {
        return NextResponse.json({ error: "Reservation not found to modify" }, { status: 404 });
      }
      // Update total amount and notes; room changes require manual handling
      await db.reservation.update({
        where: { id: existing.id },
        data: {
          totalAmount: totalAmount ?? existing.totalAmount,
          specialRequests: specialRequests ?? existing.specialRequests,
        },
      });
      return NextResponse.json({ success: true, action: "MODIFIED", id: existing.id });
    }

    // ── NEW RESERVATION ────────────────────────────────────────────────────
    // 1. Find or create guest
    let guest = guestEmail
      ? await db.guest.findFirst({ where: { resortId: resort.id, email: guestEmail } })
      : null;

    if (!guest) {
      guest = await db.guest.create({
        data: {
          resortId: resort.id,
          firstName: guestFirstName,
          lastName: guestLastName,
          email: guestEmail ?? null,
          phone: guestPhone ?? null,
          nationality: guestNationality ?? null,
        },
      });
    }

    // 2. Resolve room types
    const resolvedRooms = await Promise.all(
      rooms.map(async (r) => {
        const roomType = await db.roomType.findFirst({
          where: {
            resortId: resort.id,
            OR: [
              { code: r.roomTypeCode },
              { name: { contains: r.roomTypeCode, mode: "insensitive" } },
            ],
          },
        });
        if (!roomType) {
          throw new Error(`Room type not found: ${r.roomTypeCode}`);
        }

        const ratePlan = r.ratePlanCode
          ? await db.ratePlan.findFirst({
              where: { resortId: resort.id, code: r.ratePlanCode },
            })
          : null;

        return { ...r, roomTypeId: roomType.id, ratePlanId: ratePlan?.id ?? null };
      })
    );

    // 3. Compute overall check-in/out (earliest in, latest out)
    const checkInDate = new Date(
      Math.min(...resolvedRooms.map(r => new Date(r.checkInDate).getTime()))
    );
    const checkOutDate = new Date(
      Math.max(...resolvedRooms.map(r => new Date(r.checkOutDate).getTime()))
    );

    // 4. Calculate nights and total
    const computedTotal = totalAmount ?? resolvedRooms.reduce((sum, r) => {
      const nights = Math.ceil(
        (new Date(r.checkOutDate).getTime() - new Date(r.checkInDate).getTime()) / 86400000
      );
      return sum + r.ratePerNight * nights;
    }, 0);

    // 5. Create reservation in transaction
    const reservation = await db.$transaction(async (tx) => {
      const totalNights = Math.ceil(
        (checkOutDate.getTime() - checkInDate.getTime()) / 86400000
      );

      const res = await tx.reservation.create({
        data: {
          resortId: resort.id,
          guestId: guest!.id,
          confirmationNo: generateConfirmationNo(),
          otaRefNo: otaConfirmationNo,
          source: channel as any,
          status: "CONFIRMED",
          checkInDate,
          checkOutDate,
          nights: totalNights,
          adults: resolvedRooms.reduce((s, r) => s + r.adults, 0),
          children: resolvedRooms.reduce((s, r) => s + (r.children ?? 0), 0),
          totalAmount: computedTotal,
          specialRequests: specialRequests ?? null,
          arrivalTime: estimatedArrivalTime ?? null,
          reservationRooms: {
            create: resolvedRooms.map(r => {
              const ci = new Date(r.checkInDate);
              const co = new Date(r.checkOutDate);
              const roomNights = Math.ceil((co.getTime() - ci.getTime()) / 86400000);
              const totalRoomCharge = r.ratePerNight * roomNights;
              return {
                roomTypeId: r.roomTypeId,
                ratePlanId: r.ratePlanId ?? "",
                checkInDate: ci,
                checkOutDate: co,
                nights: roomNights,
                adults: r.adults,
                children: r.children ?? 0,
                ratePerNight: r.ratePerNight,
                totalRoomCharge,
              };
            }),
          },
        },
      });

      // Create primary folio
      await tx.folio.create({
        data: {
          resortId: resort.id,
          reservationId: res.id,
          type: "PRIMARY",
          status: "OPEN",
        },
      });

      return res;
    });

    return NextResponse.json({
      success: true,
      action: "CREATED",
      reservationId: reservation.id,
      confirmationNo: reservation.confirmationNo,
      otaConfirmationNo,
    });

  } catch (err) {
    console.error("[OTA Webhook] Error:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
