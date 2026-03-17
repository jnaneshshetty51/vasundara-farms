"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ArrowLeft, Search, Plus, Trash2, User } from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";

// ─── Guest search combobox ────────────────────────────────────
function GuestSearch({ onSelect }: { onSelect: (guest: { id: string; firstName: string; lastName: string; phone?: string | null; email?: string | null }) => void }) {
  const [q, setQ] = useState("");
  const { data: results } = api.guest.search.useQuery(
    { q },
    { enabled: q.length >= 2 }
  );

  return (
    <div className="relative">
      <div className="flex items-center gap-2 border rounded-md px-3 py-2">
        <Search className="h-4 w-4 text-gray-400 shrink-0" />
        <input
          className="flex-1 outline-none text-sm bg-transparent placeholder:text-gray-400"
          placeholder="Search guest by name, phone, email..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      {results && results.length > 0 && q.length >= 2 && (
        <div className="absolute top-full left-0 right-0 z-20 mt-1 bg-white border rounded-lg shadow-lg overflow-hidden">
          {results.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => {
                onSelect(g);
                setQ("");
              }}
              className="w-full text-left px-4 py-2.5 hover:bg-gray-50 border-b last:border-b-0"
            >
              <p className="font-medium text-sm text-gray-900">
                {g.firstName} {g.lastName}
                {g.isVIP && <span className="ml-1 text-amber-500 text-xs">★ VIP</span>}
                {g.isBlacklisted && <span className="ml-1 text-red-500 text-xs">[Blacklisted]</span>}
              </p>
              <p className="text-xs text-gray-400">{g.phone ?? g.email ?? "No contact"}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Room row ─────────────────────────────────────────────────
interface RoomRow {
  id: string;
  roomTypeId: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children: number;
  ratePerNight: number;
}

const schema = z.object({
  source: z.string().default("DIRECT_PHONE"),
  status: z.string().default("CONFIRMED"),
  specialRequests: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function NewReservationPage() {
  const params = useParams();
  const router = useRouter();
  const resortSlug = params.resortSlug as string;

  const [selectedGuest, setSelectedGuest] = useState<{
    id: string;
    firstName: string;
    lastName: string;
    phone?: string | null;
    email?: string | null;
  } | null>(null);

  const [rooms, setRooms] = useState<RoomRow[]>([
    {
      id: crypto.randomUUID(),
      roomTypeId: "",
      checkInDate: format(new Date(), "yyyy-MM-dd"),
      checkOutDate: format(new Date(Date.now() + 86400000), "yyyy-MM-dd"),
      adults: 1,
      children: 0,
      ratePerNight: 0,
    },
  ]);

  const { data: roomTypes } = api.roomType.list.useQuery();

  const form = useForm<FormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(schema) as any,
    defaultValues: { source: "DIRECT_PHONE", status: "CONFIRMED" },
  });

  const createReservation = api.reservation.create.useMutation({
    onSuccess: (res) => {
      toast.success(`Reservation ${res.confirmationNo} created`);
      router.push(`/${resortSlug}/reservations/${res.id}`);
    },
    onError: (e) => toast.error(e.message),
  });

  const updateRoom = (id: string, field: keyof RoomRow, value: string | number) => {
    setRooms((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const removeRoom = (id: string) => {
    if (rooms.length === 1) return;
    setRooms((prev) => prev.filter((r) => r.id !== id));
  };

  const addRoom = () => {
    const last = rooms[rooms.length - 1];
    setRooms((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        roomTypeId: last?.roomTypeId ?? "",
        checkInDate: last?.checkInDate ?? format(new Date(), "yyyy-MM-dd"),
        checkOutDate: last?.checkOutDate ?? format(new Date(Date.now() + 86400000), "yyyy-MM-dd"),
        adults: 1,
        children: 0,
        ratePerNight: last?.ratePerNight ?? 0,
      },
    ]);
  };

  const onSubmit = (data: FormData) => {
    if (!selectedGuest) {
      toast.error("Please select a guest");
      return;
    }
    if (rooms.some((r) => !r.roomTypeId)) {
      toast.error("Please select a room type for all rooms");
      return;
    }
    if (rooms.some((r) => r.ratePerNight <= 0)) {
      toast.error("Rate per night must be greater than 0");
      return;
    }

    createReservation.mutate({
      guestId: selectedGuest.id,
      source: data.source as Parameters<typeof createReservation.mutate>[0]["source"],
      status: data.status as "CONFIRMED" | "INQUIRY",
      specialRequests: data.specialRequests || undefined,
      rooms: rooms.map((r) => ({
        roomTypeId: r.roomTypeId,
        checkInDate: new Date(r.checkInDate),
        checkOutDate: new Date(r.checkOutDate),
        adults: r.adults,
        children: r.children,
        ratePerNight: r.ratePerNight,
      })),
    });
  };

  const totalNights = rooms.reduce((sum, r) => {
    const nights = Math.max(
      0,
      Math.ceil((new Date(r.checkOutDate).getTime() - new Date(r.checkInDate).getTime()) / 86400000)
    );
    return sum + nights;
  }, 0);

  const totalAmount = rooms.reduce((sum, r) => {
    const nights = Math.max(
      0,
      Math.ceil((new Date(r.checkOutDate).getTime() - new Date(r.checkInDate).getTime()) / 86400000)
    );
    return sum + r.ratePerNight * nights;
  }, 0);

  return (
    <div className="max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href={`/${resortSlug}/reservations`}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h2 className="text-xl font-bold text-gray-900">New Reservation</h2>
          <p className="text-sm text-gray-500 mt-0.5">Create a new booking for a guest</p>
        </div>
      </div>

      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      <form onSubmit={(form.handleSubmit as any)(onSubmit)} className="space-y-6">
        {/* Guest selection */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Guest</CardTitle>
            <CardDescription>Search and select the guest for this reservation</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {selectedGuest ? (
              <div className="flex items-center justify-between p-3 bg-indigo-50 rounded-lg border border-indigo-200">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-indigo-600 flex items-center justify-center text-white text-sm font-medium">
                    {selectedGuest.firstName[0]}{selectedGuest.lastName[0]}
                  </div>
                  <div>
                    <p className="font-medium text-sm text-gray-900">
                      {selectedGuest.firstName} {selectedGuest.lastName}
                    </p>
                    <p className="text-xs text-gray-500">{selectedGuest.phone ?? selectedGuest.email ?? "—"}</p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedGuest(null)}
                >
                  Change
                </Button>
              </div>
            ) : (
              <GuestSearch onSelect={setSelectedGuest} />
            )}
            <p className="text-xs text-gray-400">
              Guest not found?{" "}
              <Link href={`/${resortSlug}/guests/new`} className="text-indigo-600 hover:underline">
                Create new guest profile
              </Link>
            </p>
          </CardContent>
        </Card>

        {/* Room(s) */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Room Details</CardTitle>
            <CardDescription>Add one or more room bookings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {rooms.map((room, idx) => {
              const nights = Math.max(
                0,
                Math.ceil((new Date(room.checkOutDate).getTime() - new Date(room.checkInDate).getTime()) / 86400000)
              );
              return (
                <div key={room.id} className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-700">Room {idx + 1}</p>
                    {rooms.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRoom(room.id)}
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <div>
                    <Label>Room Type *</Label>
                    <Select
                      value={room.roomTypeId}
                      onValueChange={(v) => {
                        updateRoom(room.id, "roomTypeId", v);
                        const rt = roomTypes?.find((t) => t.id === v);
                        if (rt) updateRoom(room.id, "ratePerNight", Number(rt.baseRate));
                      }}
                    >
                      <SelectTrigger className="mt-1">
                        <SelectValue placeholder="Select room type..." />
                      </SelectTrigger>
                      <SelectContent>
                        {roomTypes?.map((rt) => (
                          <SelectItem key={rt.id} value={rt.id}>
                            {rt.name} — ₹{Number(rt.baseRate).toLocaleString("en-IN")}/night
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Check-in Date *</Label>
                      <Input
                        type="date"
                        value={room.checkInDate}
                        onChange={(e) => updateRoom(room.id, "checkInDate", e.target.value)}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label>Check-out Date *</Label>
                      <Input
                        type="date"
                        value={room.checkOutDate}
                        onChange={(e) => updateRoom(room.id, "checkOutDate", e.target.value)}
                        className="mt-1"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <Label>Adults</Label>
                      <Input
                        type="number"
                        min={1}
                        value={room.adults}
                        onChange={(e) => updateRoom(room.id, "adults", parseInt(e.target.value) || 1)}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label>Children</Label>
                      <Input
                        type="number"
                        min={0}
                        value={room.children}
                        onChange={(e) => updateRoom(room.id, "children", parseInt(e.target.value) || 0)}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label>Rate/Night (₹)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={room.ratePerNight}
                        onChange={(e) => updateRoom(room.id, "ratePerNight", parseFloat(e.target.value) || 0)}
                        className="mt-1"
                      />
                    </div>
                  </div>

                  {nights > 0 && (
                    <div className="text-xs text-gray-500 bg-gray-50 rounded px-3 py-2">
                      {nights} night{nights !== 1 ? "s" : ""} × ₹{room.ratePerNight.toLocaleString("en-IN")} = <strong>₹{(nights * room.ratePerNight).toLocaleString("en-IN")}</strong>
                    </div>
                  )}
                </div>
              );
            })}

            <Button type="button" variant="outline" size="sm" onClick={addRoom} className="w-full">
              <Plus className="h-4 w-4 mr-2" />
              Add Another Room
            </Button>
          </CardContent>
        </Card>

        {/* Booking details */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Booking Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Booking Source</Label>
                <Select
                  value={form.watch("source")}
                  onValueChange={(v) => form.setValue("source", v)}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DIRECT_WALK_IN">Walk-in</SelectItem>
                    <SelectItem value="DIRECT_PHONE">Phone</SelectItem>
                    <SelectItem value="DIRECT_EMAIL">Email</SelectItem>
                    <SelectItem value="WEBSITE">Website</SelectItem>
                    <SelectItem value="OTA_BOOKING">Booking.com</SelectItem>
                    <SelectItem value="OTA_EXPEDIA">Expedia</SelectItem>
                    <SelectItem value="OTA_AGODA">Agoda</SelectItem>
                    <SelectItem value="OTA_AIRBNB">Airbnb</SelectItem>
                    <SelectItem value="TRAVEL_AGENT">Travel Agent</SelectItem>
                    <SelectItem value="CORPORATE">Corporate</SelectItem>
                    <SelectItem value="GDS">GDS</SelectItem>
                    <SelectItem value="OTHER">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Status</Label>
                <Select
                  value={form.watch("status")}
                  onValueChange={(v) => form.setValue("status", v)}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CONFIRMED">Confirmed</SelectItem>
                    <SelectItem value="INQUIRY">Inquiry</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label>Special Requests</Label>
              <Textarea
                placeholder="Any special requests, room preferences, dietary needs..."
                {...form.register("specialRequests")}
                className="mt-1"
                rows={3}
              />
            </div>
          </CardContent>
        </Card>

        {/* Summary + submit */}
        <Card className="border-indigo-200 bg-indigo-50">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">
                  {rooms.length} room{rooms.length !== 1 ? "s" : ""} · {totalNights} night{totalNights !== 1 ? "s" : ""}
                </p>
                <p className="text-2xl font-bold text-gray-900 mt-0.5">
                  ₹{totalAmount.toLocaleString("en-IN")}
                </p>
              </div>
              <Button
                type="submit"
                disabled={createReservation.isPending}
                className="bg-indigo-600 hover:bg-indigo-700 px-8"
              >
                {createReservation.isPending ? "Creating..." : "Create Reservation"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
