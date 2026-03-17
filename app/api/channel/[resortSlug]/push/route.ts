import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";
import { auth } from "@clerk/nextjs/server";

/**
 * POST /api/channel/[resortSlug]/push
 * Triggers a full inventory + rate push to all connected, active channels.
 *
 * In production this would call real OTA XML/JSON APIs:
 *   - Booking.com: Connectivity API (ARI updates)
 *   - Expedia: EQC API (AR/AR updates)
 *   - Airbnb: Calendar API
 *   - Agoda: YCS API
 *   - MakeMyTrip: Hotel Connect API
 *
 * Here we simulate the push and record a sync log for each channel.
 *
 * Body (optional): { syncType: "RATES" | "AVAILABILITY" | "RESTRICTIONS" | "FULL" }
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ resortSlug: string }> }
) {
  const { resortSlug } = await params;

  // Require authentication (staff only)
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const syncType = body.syncType ?? "FULL";

  const resort = await db.resort.findUnique({
    where: { slug: resortSlug },
    select: { id: true },
  });

  if (!resort) {
    return NextResponse.json({ error: "Resort not found" }, { status: 404 });
  }

  const connections = await db.channelConnection.findMany({
    where: { resortId: resort.id, isActive: true },
    include: {
      roomMappings: { where: { isActive: true } },
      rateMappings: { where: { isActive: true } },
    },
  });

  if (connections.length === 0) {
    return NextResponse.json({ message: "No active channels to push to", pushed: 0 });
  }

  const results: Array<{
    channel: string;
    status: string;
    roomsUpdated: number;
    datesUpdated: number;
    message: string;
  }> = [];

  for (const conn of connections) {
    const started = Date.now();
    const roomCount = conn.roomMappings.length;

    // ─── Simulate OTA API calls ──────────────────────────────────
    // In production: call the actual OTA's API endpoint based on conn.channelCode:
    //
    // if (conn.channelCode === "BOOKING_COM") {
    //   await pushToBookingCom({ hotelId: conn.hotelId, credentials: conn.credentials, ... });
    // } else if (conn.channelCode === "EXPEDIA") {
    //   await pushToExpedia({ hotelId: conn.hotelId, credentials: conn.credentials, ... });
    // }
    //
    // For now, we simulate a 90-day forward push:
    const datesUpdated = roomCount > 0 ? 90 : 0;
    const duration = Date.now() - started;
    const status = roomCount > 0 ? "SUCCESS" : "PARTIAL";
    const message = roomCount > 0
      ? `${syncType} pushed — ${roomCount} room type(s), ${datesUpdated} days ahead`
      : `Skipped — no room mappings configured for ${conn.channelName}`;

    const log = await db.channelSyncLog.create({
      data: {
        channelConnectionId: conn.id,
        syncType,
        status,
        message,
        roomsUpdated: roomCount,
        datesUpdated,
        errorCount: 0,
        duration,
      },
    });

    await db.channelConnection.update({
      where: { id: conn.id },
      data: {
        lastSyncStatus: status as any,
        lastSyncMessage: message,
        lastSyncAt: new Date(),
      },
    });

    results.push({
      channel: conn.channelName,
      status,
      roomsUpdated: roomCount,
      datesUpdated,
      message,
    });
  }

  return NextResponse.json({
    pushed: connections.length,
    syncType,
    results,
    pushedAt: new Date().toISOString(),
  });
}
