"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/trpc/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { format } from "date-fns";
import { LogIn, Star, Search, Phone } from "lucide-react";

const STATUS_BADGE: Record<string, string> = {
  CONFIRMED: "bg-yellow-100 text-yellow-800",
  CHECKED_IN: "bg-green-100 text-green-700",
};

export default function ArrivalsPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();
  const today = new Date();
  const [search, setSearch] = useState("");

  const { data: _arrivals, refetch } = api.reservation.getArrivals.useQuery({});
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const arrivals = (_arrivals ?? []) as any[];

  const checkIn = api.reservation.checkIn.useMutation({
    onSuccess: () => {
      toast.success("Guest checked in successfully");
      void refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const filtered = arrivals.filter((r) => {
    if (!search) return true;
    const name =
      `${r.guest.firstName} ${r.guest.lastName}`.toLowerCase();
    const conf = (r.confirmationNo ?? "").toLowerCase();
    const q = search.toLowerCase();
    return name.includes(q) || conf.includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Arrivals</h2>
          <p className="text-sm text-gray-500 mt-1">
            Expected check-ins for {format(today, "EEEE, dd MMMM yyyy")}
          </p>
        </div>
        <Badge className="bg-indigo-100 text-indigo-700 text-sm px-3 py-1 rounded-full">
          {arrivals.length} arrivals today
        </Badge>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input
          className="pl-9"
          placeholder="Search by name or confirmation no..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Expected Arrivals — {format(today, "dd MMM yyyy")}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <p className="text-center text-gray-400 py-12 text-sm">
              {search ? "No results match your search" : "No arrivals today"}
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
                      Room Type
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Room No
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Guests
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Check-in
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Source
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Confirmation
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Status
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {filtered.map((res: any) => {
                    const firstRoom = res.reservationRooms?.[0];
                    return (
                      <tr
                        key={res.id}
                        className="border-b last:border-0 hover:bg-gray-50 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-8 w-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-semibold text-xs shrink-0">
                              {res.guest.firstName?.[0]}
                              {res.guest.lastName?.[0]}
                            </div>
                            <div>
                              <div className="flex items-center gap-1">
                                <span className="font-medium text-gray-900">
                                  {res.guest.firstName} {res.guest.lastName}
                                </span>
                                {res.guest.isVIP && (
                                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                                )}
                              </div>
                              {res.guest.phone && (
                                <p className="text-xs text-gray-400 flex items-center gap-1">
                                  <Phone className="h-3 w-3" />
                                  {res.guest.phone}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-700">
                          {firstRoom?.roomType?.name ?? "—"}
                        </td>
                        <td className="px-4 py-3 text-gray-700">
                          {firstRoom?.room?.number
                            ? `#${firstRoom.room.number}`
                            : (
                              <span className="text-gray-400 italic text-xs">
                                Not assigned
                              </span>
                            )}
                        </td>
                        <td className="px-4 py-3 text-gray-700">
                          {firstRoom
                            ? `${firstRoom.adults}A${firstRoom.children > 0 ? ` + ${firstRoom.children}C` : ""}`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-gray-700">
                          {firstRoom?.checkInDate
                            ? format(new Date(firstRoom.checkInDate), "dd MMM")
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-gray-500 text-xs">
                          {res.source?.replace(/_/g, " ") ?? "—"}
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            href={`/${resortSlug}/reservations/${res.id}`}
                            className="text-xs text-indigo-600 hover:underline font-mono"
                          >
                            {res.confirmationNo}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-xs font-medium px-2 py-1 rounded-full ${STATUS_BADGE[res.status] ?? "bg-gray-100 text-gray-600"}`}
                          >
                            {res.status === "CHECKED_IN"
                              ? "Checked In"
                              : res.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {res.status === "CONFIRMED" ? (
                            <Button
                              size="sm"
                              className="bg-green-600 hover:bg-green-700 text-xs h-8"
                              onClick={() =>
                                checkIn.mutate({ reservationId: res.id })
                              }
                              disabled={checkIn.isPending}
                            >
                              <LogIn className="h-3.5 w-3.5 mr-1" />
                              Check In
                            </Button>
                          ) : (
                            <span className="text-xs text-green-700 font-medium">
                              Checked In
                            </span>
                          )}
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
