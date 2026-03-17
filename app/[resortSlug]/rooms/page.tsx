"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, BedDouble } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { type RoomStatus } from "@prisma/client";

const STATUS_CONFIG: Record<RoomStatus, { label: string; color: string; bg: string }> = {
  AVAILABLE: { label: "Available", color: "text-green-700", bg: "bg-green-50 border-green-200" },
  OCCUPIED: { label: "Occupied", color: "text-blue-700", bg: "bg-blue-50 border-blue-200" },
  DIRTY: { label: "Dirty", color: "text-orange-700", bg: "bg-orange-50 border-orange-200" },
  CLEANING: { label: "Cleaning", color: "text-yellow-700", bg: "bg-yellow-50 border-yellow-200" },
  INSPECTING: { label: "Inspecting", color: "text-purple-700", bg: "bg-purple-50 border-purple-200" },
  MAINTENANCE: { label: "Maintenance", color: "text-red-700", bg: "bg-red-50 border-red-200" },
  OUT_OF_ORDER: { label: "Out of Order", color: "text-gray-700", bg: "bg-gray-100 border-gray-300" },
};

export default function RoomsPage() {
  const params = useParams();
  const resortSlug = params.resortSlug as string;
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const { data: rooms, isLoading } = api.room.list.useQuery(
    statusFilter !== "ALL" ? { status: statusFilter as RoomStatus } : undefined
  );

  const filtered = rooms?.filter((room) =>
    room.number.toLowerCase().includes(search.toLowerCase()) ||
    room.roomType.name.toLowerCase().includes(search.toLowerCase())
  );

  const statusCounts = rooms?.reduce((acc, room) => {
    acc[room.status] = (acc[room.status] ?? 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Rooms</h2>
          <p className="text-sm text-gray-500 mt-1">
            {rooms?.length ?? 0} total rooms
          </p>
        </div>
      </div>

      {/* Status summary */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setStatusFilter("ALL")}
          className={cn(
            "rounded-full px-3 py-1 text-sm font-medium border transition-colors",
            statusFilter === "ALL"
              ? "bg-gray-900 text-white border-gray-900"
              : "bg-white text-gray-600 border-gray-200 hover:border-gray-400"
          )}
        >
          All ({rooms?.length ?? 0})
        </button>
        {Object.entries(STATUS_CONFIG).map(([status, config]) => {
          const count = statusCounts?.[status] ?? 0;
          if (count === 0) return null;
          return (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={cn(
                "rounded-full px-3 py-1 text-sm font-medium border transition-colors",
                statusFilter === status
                  ? `${config.bg} ${config.color} border-current`
                  : "bg-white text-gray-600 border-gray-200 hover:border-gray-400"
              )}
            >
              {config.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input
          placeholder="Search by room number or type..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Room grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {[...Array(12)].map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-lg bg-gray-100" />
          ))}
        </div>
      ) : filtered?.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <BedDouble className="h-12 w-12 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500">No rooms found.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {filtered?.map((room) => {
            const config = STATUS_CONFIG[room.status];
            const currentGuest = room.reservationRooms[0]?.reservation.guest;

            return (
              <Link
                key={room.id}
                href={`/${resortSlug}/rooms/${room.id}`}
                className={cn(
                  "relative rounded-lg border-2 p-3 cursor-pointer transition-all hover:shadow-md block",
                  config.bg
                )}
              >
                {/* Room number */}
                <div className="flex items-center justify-between mb-1">
                  <span className={cn("text-lg font-bold", config.color)}>
                    {room.number}
                  </span>
                  {room.isDND && (
                    <span className="text-xs font-medium text-red-500">DND</span>
                  )}
                </div>

                {/* Room type */}
                <p className="text-xs text-gray-500 mb-2 truncate">{room.roomType.name}</p>

                {/* Status */}
                <span className={cn("text-xs font-medium", config.color)}>
                  {config.label}
                </span>

                {/* Guest name if occupied */}
                {currentGuest && (
                  <p className="text-xs text-gray-600 mt-1 truncate">
                    {currentGuest.firstName} {currentGuest.lastName}
                  </p>
                )}

                {/* HK task indicator */}
                {room.housekeepingTasks.length > 0 && (
                  <div className="absolute top-1 right-1 h-2 w-2 rounded-full bg-yellow-400" />
                )}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
