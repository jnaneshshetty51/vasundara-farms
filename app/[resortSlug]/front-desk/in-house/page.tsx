"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/trpc/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { format, differenceInDays } from "date-fns";
import { Search, Star, Users } from "lucide-react";

export default function InHousePage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();
  const [search, setSearch] = useState("");

  const { data: _inHouse } = api.reservation.getInHouse.useQuery();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const inHouse = (_inHouse ?? []) as any[];

  const filtered = inHouse.filter((r) => {
    if (!search) return true;
    const name = `${r.guest.firstName} ${r.guest.lastName}`.toLowerCase();
    const conf = (r.confirmationNo ?? "").toLowerCase();
    const q = search.toLowerCase();
    return name.includes(q) || conf.includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">In-House Guests</h2>
          <p className="text-sm text-gray-500 mt-1">
            All guests currently checked in
          </p>
        </div>
        <Badge className="bg-blue-100 text-blue-700 text-sm px-3 py-1 rounded-full">
          <Users className="h-3.5 w-3.5 mr-1 inline" />
          {inHouse.length} in-house
        </Badge>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input
          className="pl-9"
          placeholder="Search by guest name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">In-House Guest List</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <p className="text-center text-gray-400 py-12 text-sm">
              {search
                ? "No results match your search"
                : "No guests currently checked in"}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Guest
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Room No
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Room Type
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Check-in
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Check-out
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Nights
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Confirmation
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {filtered.map((res: any) => {
                    const firstRoom = res.reservationRooms?.[0];
                    const checkIn = firstRoom?.checkInDate
                      ? new Date(firstRoom.checkInDate)
                      : null;
                    const checkOut = firstRoom?.checkOutDate
                      ? new Date(firstRoom.checkOutDate)
                      : null;
                    const nights =
                      checkIn && checkOut
                        ? differenceInDays(checkOut, checkIn)
                        : "—";
                    return (
                      <tr
                        key={res.id}
                        className="border-b last:border-0 hover:bg-gray-50 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-semibold text-xs shrink-0">
                              {res.guest.firstName?.[0]}
                              {res.guest.lastName?.[0]}
                            </div>
                            <div className="flex items-center gap-1">
                              <span className="font-medium text-gray-900">
                                {res.guest.firstName} {res.guest.lastName}
                              </span>
                              {res.guest.isVIP && (
                                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-medium text-gray-900">
                          {firstRoom?.room?.number
                            ? `#${firstRoom.room.number}`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-gray-700">
                          {firstRoom?.roomType?.name ?? "—"}
                        </td>
                        <td className="px-4 py-3 text-gray-700">
                          {checkIn ? format(checkIn, "dd MMM yyyy") : "—"}
                        </td>
                        <td className="px-4 py-3 text-gray-700">
                          {checkOut ? format(checkOut, "dd MMM yyyy") : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <span className="bg-blue-50 text-blue-700 text-xs font-medium px-2 py-0.5 rounded">
                            {nights}N
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            href={`/${resortSlug}/reservations/${res.id}`}
                            className="text-xs text-indigo-600 hover:underline font-mono"
                          >
                            {res.confirmationNo}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
