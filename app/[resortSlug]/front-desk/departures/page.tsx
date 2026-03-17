"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/trpc/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { format } from "date-fns";
import { LogOut, Search, Star, Phone, FileText } from "lucide-react";

export default function DeparturesPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();
  const router = useRouter();
  const today = new Date();
  const [search, setSearch] = useState("");

  const { data: _departures, refetch } = api.reservation.getDepartures.useQuery({});
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const departures = (_departures ?? []) as any[];

  const filtered = departures.filter((r) => {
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
          <h2 className="text-xl font-bold text-gray-900">Departures</h2>
          <p className="text-sm text-gray-500 mt-1">
            Expected check-outs for {format(today, "EEEE, dd MMMM yyyy")}
          </p>
        </div>
        <Badge className="bg-orange-100 text-orange-700 text-sm px-3 py-1 rounded-full">
          {departures.length} departures today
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
            Expected Departures — {format(today, "dd MMM yyyy")}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <p className="text-center text-gray-400 py-12 text-sm">
              {search ? "No results match your search" : "No departures today"}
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
                      Check-out
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Folio
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Confirmation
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
                    const openFolios = res.folios ?? [];
                    return (
                      <tr
                        key={res.id}
                        className="border-b last:border-0 hover:bg-gray-50 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-8 w-8 rounded-full bg-orange-100 flex items-center justify-center text-orange-700 font-semibold text-xs shrink-0">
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
                        <td className="px-4 py-3 text-gray-700 font-medium">
                          {firstRoom?.room?.number
                            ? `#${firstRoom.room.number}`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-gray-700">
                          {firstRoom?.roomType?.name ?? "—"}
                        </td>
                        <td className="px-4 py-3 text-gray-700">
                          {firstRoom?.checkOutDate
                            ? format(new Date(firstRoom.checkOutDate), "dd MMM")
                            : "—"}
                        </td>
                        <td className="px-4 py-3">
                          {openFolios.length > 0 ? (
                            <Badge className="bg-red-100 text-red-700 text-xs">
                              <FileText className="h-3 w-3 mr-1" />
                              {openFolios.length} open
                            </Badge>
                          ) : (
                            <Badge className="bg-green-100 text-green-700 text-xs">
                              Settled
                            </Badge>
                          )}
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
                          <Button
                            size="sm"
                            className="bg-orange-600 hover:bg-orange-700 text-xs h-8"
                            onClick={() =>
                              router.push(
                                `/${resortSlug}/reservations/${res.id}`
                              )
                            }
                          >
                            <LogOut className="h-3.5 w-3.5 mr-1" />
                            Check Out
                          </Button>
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
