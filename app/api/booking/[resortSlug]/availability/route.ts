import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";

// GET /api/booking/[resortSlug]/availability?checkIn=YYYY-MM-DD&checkOut=YYYY-MM-DD&adults=2&children=0
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ resortSlug: string }> }
) {
  const { resortSlug } = await params;
  const { searchParams } = req.nextUrl;

  const checkInStr = searchParams.get("checkIn");
  const checkOutStr = searchParams.get("checkOut");
  const adults = parseInt(searchParams.get("adults") ?? "1", 10);
  const children = parseInt(searchParams.get("children") ?? "0", 10);

  if (!checkInStr || !checkOutStr) {
    return NextResponse.json({ error: "checkIn and checkOut are required" }, { status: 400 });
  }

  const checkIn = new Date(checkInStr);
  const checkOut = new Date(checkOutStr);

  if (isNaN(checkIn.getTime()) || isNaN(checkOut.getTime()) || checkIn >= checkOut) {
    return NextResponse.json({ error: "Invalid dates" }, { status: 400 });
  }

  const nights = Math.round((checkOut.getTime() - checkIn.getTime()) / 86_400_000);

  const resort = await db.resort.findUnique({
    where: { slug: resortSlug, isActive: true },
    select: {
      id: true, name: true, slug: true, currency: true, currencySymbol: true,
      checkInTime: true, checkOutTime: true, logoUrl: true, coverImageUrl: true,
      address: true, city: true, state: true, country: true,
    },
  });

  if (!resort) {
    return NextResponse.json({ error: "Resort not found" }, { status: 404 });
  }

  // Count occupied rooms per type for the date range
  const occupiedRooms = await db.reservationRoom.findMany({
    where: {
      reservation: {
        resortId: resort.id,
        status: { in: ["CONFIRMED", "CHECKED_IN", "INQUIRY"] },
      },
      checkInDate: { lt: checkOut },
      checkOutDate: { gt: checkIn },
    },
    select: { roomTypeId: true },
  });

  const occupiedCountByType: Record<string, number> = {};
  for (const r of occupiedRooms) {
    occupiedCountByType[r.roomTypeId] = (occupiedCountByType[r.roomTypeId] ?? 0) + 1;
  }

  // Get room types with counts, amenities, and rate entries
  const roomTypes = await db.roomType.findMany({
    where: { resortId: resort.id, isActive: true },
    include: {
      _count: { select: { rooms: { where: { status: { not: "OUT_OF_ORDER" } } } } },
      amenities: { include: { amenity: { select: { name: true } } } },
      rateEntries: {
        where: {
          startDate: { lte: checkIn },
          endDate: { gte: checkOut },
        },
        orderBy: { startDate: "asc" },
      },
    },
    orderBy: { baseRate: "asc" },
  });

  const available = roomTypes.map((rt) => {
    const totalRooms = rt._count.rooms;
    const occupied = occupiedCountByType[rt.id] ?? 0;
    const availableCount = Math.max(0, totalRooms - occupied);

    // Find best rate from rate entries or fall back to baseRate
    let lowestRate = Number(rt.baseRate);
    let ratePlanId: string | null = null;

    for (const entry of rt.rateEntries) {
      const rate = Number(adults > 1 ? entry.doubleRate : entry.singleRate);
      if (rate < lowestRate || ratePlanId === null) {
        lowestRate = rate;
        ratePlanId = entry.ratePlanId;
      }
    }

    return {
      id: rt.id,
      name: rt.name,
      description: rt.description,
      maxOccupancy: rt.maxOccupancy,
      bedType: rt.bedType,
      sizeSqm: rt.sizeSqm ? Number(rt.sizeSqm) : null,
      amenities: rt.amenities.map((a) => a.amenity.name),
      images: rt.imageUrls,
      baseRate: lowestRate,
      ratePerNight: lowestRate,
      totalRate: lowestRate * nights,
      ratePlanId,
      availableCount,
      isAvailable: availableCount > 0 && rt.maxOccupancy >= adults + children,
    };
  });

  return NextResponse.json({
    resort,
    nights,
    checkIn: checkInStr,
    checkOut: checkOutStr,
    adults,
    children,
    roomTypes: available,
  });
}
