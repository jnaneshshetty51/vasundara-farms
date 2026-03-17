import { NextRequest } from "next/server";
import { db } from "@/server/db";

/**
 * Server-Sent Events — Real-time room status
 *
 * Client usage:
 *   const source = new EventSource(`/api/sse/rooms?resortSlug=<slug>&token=<clerkToken>`);
 *   source.addEventListener("rooms", (e) => { const rooms = JSON.parse(e.data); ... });
 *
 * Pushes a "rooms" event every POLL_INTERVAL_MS with current room statuses.
 * On first connect, sends an immediate snapshot.
 */

const POLL_INTERVAL_MS = 5_000; // 5 s
const MAX_DURATION_MS = 55_000; // Vercel edge limit ~60 s — reconnect before then

function buildRoomsPayload(rooms: Awaited<ReturnType<typeof fetchRooms>>) {
  return rooms.map((r) => ({
    id: r.id,
    number: r.number,
    status: r.status,
    isDND: r.isDND,
    isMUR: r.isMUR,
    roomTypeId: r.roomTypeId,
    roomTypeName: r.roomType?.name ?? null,
    buildingId: r.buildingId,
    floorNumber: r.floor ?? null,
    // Current guest (if occupied)
    currentGuest: r.reservationRooms[0]?.reservation?.guest
      ? {
          id: r.reservationRooms[0].reservation.guest.id,
          name: `${r.reservationRooms[0].reservation.guest.firstName} ${r.reservationRooms[0].reservation.guest.lastName}`,
          checkOutDate: r.reservationRooms[0].checkOutDate,
        }
      : null,
    // Active HK task
    housekeepingTask: r.housekeepingTasks[0]
      ? {
          type: r.housekeepingTasks[0].type,
          status: r.housekeepingTasks[0].status,
        }
      : null,
  }));
}

async function fetchRooms(resortId: string) {
  return db.room.findMany({
    where: { resortId, isActive: true },
    include: {
      roomType: { select: { name: true } },
      reservationRooms: {
        where: { reservation: { status: { in: ["CONFIRMED", "CHECKED_IN"] } } },
        include: { reservation: { include: { guest: true } } },
        orderBy: { checkInDate: "asc" },
        take: 1,
      },
      housekeepingTasks: {
        where: {
          status: { in: ["PENDING", "ASSIGNED", "IN_PROGRESS", "INSPECTING"] },
          scheduledDate: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
        },
        take: 1,
      },
    },
    orderBy: { number: "asc" },
  });
}

async function getResortBySlug(slug: string) {
  return db.resort.findUnique({
    where: { slug },
    select: { id: true, isActive: true },
  });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const resortSlug = searchParams.get("resortSlug");

  if (!resortSlug) {
    return new Response("resortSlug is required", { status: 400 });
  }

  const resort = await getResortBySlug(resortSlug);
  if (!resort || !resort.isActive) {
    return new Response("Resort not found", { status: 404 });
  }

  const resortId = resort.id;

  // Set up SSE stream
  const encoder = new TextEncoder();
  let closed = false;
  let intervalHandle: ReturnType<typeof setInterval> | null = null;
  let timeoutHandle: ReturnType<typeof setTimeout> | null = null;

  const stream = new ReadableStream({
    async start(controller) {
      function send(event: string, data: unknown) {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // Controller may have been closed
        }
      }

      function cleanup() {
        closed = true;
        if (intervalHandle) clearInterval(intervalHandle);
        if (timeoutHandle) clearTimeout(timeoutHandle);
        try {
          controller.close();
        } catch {
          // Already closed
        }
      }

      // Send initial snapshot
      try {
        const rooms = await fetchRooms(resortId);
        send("rooms", buildRoomsPayload(rooms));
      } catch {
        send("error", { message: "Failed to load rooms" });
        cleanup();
        return;
      }

      // Poll every 5 seconds
      intervalHandle = setInterval(async () => {
        if (closed) return;
        try {
          const rooms = await fetchRooms(resortId);
          send("rooms", buildRoomsPayload(rooms));
        } catch {
          // Silently ignore poll errors — client will retry on reconnect
        }
      }, POLL_INTERVAL_MS);

      // Force close before Vercel's edge timeout
      timeoutHandle = setTimeout(() => {
        send("reconnect", { reason: "max_duration" });
        cleanup();
      }, MAX_DURATION_MS);
    },

    cancel() {
      closed = true;
      if (intervalHandle) clearInterval(intervalHandle);
      if (timeoutHandle) clearTimeout(timeoutHandle);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no", // Disable Nginx buffering
    },
  });
}
