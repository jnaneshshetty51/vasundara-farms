"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LogIn, LogOut, Users, Star, Phone } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

export default function FrontDeskPage() {
  const params = useParams();
  const resortSlug = params.resortSlug as string;
  const today = new Date();

  const { data: _arrivals, refetch: refetchArrivals } = api.reservation.getArrivals.useQuery({});
  const { data: _departures, refetch: refetchDepartures } = api.reservation.getDepartures.useQuery({});
  const { data: _inHouse } = api.reservation.getInHouse.useQuery();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const arrivals = (_arrivals ?? []) as any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const departures = (_departures ?? []) as any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const inHouse = (_inHouse ?? []) as any[];

  const checkIn = api.reservation.checkIn.useMutation({
    onSuccess: () => { toast.success("Guest checked in"); void refetchArrivals(); },
    onError: (e) => toast.error(e.message),
  });

  const checkOut = api.reservation.checkOut.useMutation({
    onSuccess: () => { toast.success("Guest checked out"); void refetchDepartures(); },
    onError: (e) => toast.error(e.message),
  });

  const pendingArrivals = arrivals.filter((r) => r.status === "CONFIRMED");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Front Desk</h2>
        <p className="text-sm text-gray-500 mt-1">{format(today, "EEEE, dd MMMM yyyy")}</p>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-4 pb-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-green-50 flex items-center justify-center">
              <LogIn className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{arrivals.length}</p>
              <p className="text-xs text-gray-500">Arrivals Today</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-orange-50 flex items-center justify-center">
              <LogOut className="h-5 w-5 text-orange-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{departures.length}</p>
              <p className="text-xs text-gray-500">Departures Today</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-blue-50 flex items-center justify-center">
              <Users className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{inHouse.length}</p>
              <p className="text-xs text-gray-500">In-House Guests</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="arrivals">
        <TabsList>
          <TabsTrigger value="arrivals">
            Arrivals
            {pendingArrivals.length > 0 && (
              <span className="ml-1.5 bg-green-600 text-white text-xs rounded-full px-1.5 py-0.5">
                {pendingArrivals.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="departures">
            Departures
            {departures.length > 0 && (
              <span className="ml-1.5 bg-orange-600 text-white text-xs rounded-full px-1.5 py-0.5">
                {departures.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="inhouse">In-House ({inHouse.length})</TabsTrigger>
        </TabsList>

        {/* Arrivals tab */}
        <TabsContent value="arrivals" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Expected Arrivals — {format(today, "dd MMM yyyy")}</CardTitle>
            </CardHeader>
            <CardContent>
              {arrivals.length === 0 ? (
                <p className="text-center text-gray-400 py-8 text-sm">No arrivals today</p>
              ) : (
                arrivals.map((res: any) => {
                  const firstRoom = res.reservationRooms[0];
                  const nights = firstRoom
                    ? Math.ceil((new Date(firstRoom.checkOutDate).getTime() - new Date(firstRoom.checkInDate).getTime()) / 86400000)
                    : 0;
                  return (
                    <div key={res.id} className="flex items-center justify-between py-3 border-b last:border-0">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-semibold text-sm shrink-0">
                          {res.guest.firstName[0]}{res.guest.lastName[0]}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="font-medium text-gray-900 text-sm">
                              {res.guest.firstName} {res.guest.lastName}
                            </p>
                            {res.guest.isVIP && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />}
                          </div>
                          <p className="text-xs text-gray-400">
                            {firstRoom?.roomType.name}
                            {firstRoom?.room ? ` · Room #${firstRoom.room.number}` : " · No room assigned"}
                            {" · "}{nights}N
                          </p>
                          {res.guest.phone && (
                            <p className="text-xs text-gray-400 flex items-center gap-1">
                              <Phone className="h-3 w-3" />{res.guest.phone}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Link href={`/${resortSlug}/reservations/${res.id}`} className="text-xs text-indigo-600 hover:underline font-mono">
                          {res.confirmationNo}
                        </Link>
                        {res.status === "CONFIRMED" ? (
                          <Button
                            size="sm"
                            className="bg-green-600 hover:bg-green-700 text-xs h-8"
                            onClick={() => checkIn.mutate({ reservationId: res.id })}
                            disabled={checkIn.isPending}
                          >
                            <LogIn className="h-3.5 w-3.5 mr-1" />
                            Check In
                          </Button>
                        ) : (
                          <Badge className="bg-green-100 text-green-700">Checked In</Badge>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Departures tab */}
        <TabsContent value="departures" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Expected Departures — {format(today, "dd MMM yyyy")}</CardTitle>
            </CardHeader>
            <CardContent>
              {departures.length === 0 ? (
                <p className="text-center text-gray-400 py-8 text-sm">No departures today</p>
              ) : (
                departures.map((res: any) => {
                  const firstRoom = res.reservationRooms[0];
                  return (
                    <div key={res.id} className="flex items-center justify-between py-3 border-b last:border-0">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-orange-100 flex items-center justify-center text-orange-700 font-semibold text-sm shrink-0">
                          {res.guest.firstName[0]}{res.guest.lastName[0]}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 text-sm">
                            {res.guest.firstName} {res.guest.lastName}
                            {res.guest.isVIP && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400 inline ml-1" />}
                          </p>
                          <p className="text-xs text-gray-400">
                            {firstRoom?.room ? `Room #${firstRoom.room.number}` : "No room"}
                            {" · "}{firstRoom?.roomType.name}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Link href={`/${resortSlug}/reservations/${res.id}`} className="text-xs text-indigo-600 hover:underline font-mono">
                          {res.confirmationNo}
                        </Link>
                        <Button
                          size="sm"
                          className="bg-orange-600 hover:bg-orange-700 text-xs h-8"
                          onClick={() => checkOut.mutate({ reservationId: res.id })}
                          disabled={checkOut.isPending}
                        >
                          <LogOut className="h-3.5 w-3.5 mr-1" />
                          Check Out
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* In-house tab */}
        <TabsContent value="inhouse" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">In-House Guests</CardTitle>
            </CardHeader>
            <CardContent>
              {inHouse.length === 0 ? (
                <p className="text-center text-gray-400 py-8 text-sm">No guests currently checked in</p>
              ) : (
                inHouse.map((res: any) => {
                  const firstRoom = res.reservationRooms[0];
                  return (
                    <div key={res.id} className="flex items-center justify-between py-3 border-b last:border-0">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-semibold text-sm shrink-0">
                          {res.guest.firstName[0]}{res.guest.lastName[0]}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 text-sm">
                            {res.guest.firstName} {res.guest.lastName}
                            {res.guest.isVIP && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400 inline ml-1" />}
                          </p>
                          <p className="text-xs text-gray-400">
                            {firstRoom?.room ? `Room #${firstRoom.room.number}` : "No room"} · {firstRoom?.roomType.name}
                            {" · "} Out {firstRoom?.checkOutDate ? format(new Date(firstRoom.checkOutDate), "dd MMM") : "—"}
                          </p>
                        </div>
                      </div>
                      <Link
                        href={`/${resortSlug}/reservations/${res.id}`}
                        className="text-xs text-indigo-600 hover:underline font-mono"
                      >
                        {res.confirmationNo}
                      </Link>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
