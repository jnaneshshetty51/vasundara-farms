"use client";

import { useParams } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BedDouble,
  Wrench,
  Layers,
  Calendar,
  User,
  CheckCircle,
  AlertTriangle,
  Clock,
  ArrowLeft,
} from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";

const STATUS_CONFIG: Record<string, { label: string; cls: string }> = {
  AVAILABLE:   { label: "Available",    cls: "bg-emerald-100 text-emerald-700" },
  OCCUPIED:    { label: "Occupied",     cls: "bg-blue-100 text-blue-700" },
  DIRTY:       { label: "Dirty",        cls: "bg-yellow-100 text-yellow-700" },
  CLEANING:    { label: "Cleaning",     cls: "bg-purple-100 text-purple-700" },
  INSPECTING:  { label: "Inspecting",   cls: "bg-indigo-100 text-indigo-700" },
  MAINTENANCE: { label: "Maintenance",  cls: "bg-orange-100 text-orange-700" },
  OUT_OF_ORDER:{ label: "Out of Order", cls: "bg-red-100 text-red-700" },
};

const HK_STATUS_CLS: Record<string, string> = {
  PENDING:    "bg-slate-100 text-slate-600",
  ASSIGNED:   "bg-blue-100 text-blue-700",
  IN_PROGRESS:"bg-purple-100 text-purple-700",
  INSPECTING: "bg-indigo-100 text-indigo-700",
  COMPLETED:  "bg-emerald-100 text-emerald-700",
  REJECTED:   "bg-red-100 text-red-700",
  SKIPPED:    "bg-gray-100 text-gray-500",
};

const WO_PRIORITY_CLS: Record<string, string> = {
  EMERGENCY: "bg-red-100 text-red-700",
  URGENT:    "bg-orange-100 text-orange-700",
  NORMAL:    "bg-blue-100 text-blue-700",
  SCHEDULED: "bg-slate-100 text-slate-600",
};

type RoomStatus = "AVAILABLE" | "OCCUPIED" | "DIRTY" | "CLEANING" | "INSPECTING" | "MAINTENANCE" | "OUT_OF_ORDER";

export default function RoomDetailPage() {
  const { resortSlug, id } = useParams<{ resortSlug: string; id: string }>();

  const { data: room, isLoading, refetch } = api.room.getById.useQuery({ id });

  const updateStatusMutation = api.room.updateStatus.useMutation({
    onSuccess: () => {
      toast.success("Room status updated");
      void refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse bg-slate-100 rounded-lg" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-40 animate-pulse bg-slate-100 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3">
        <BedDouble className="h-10 w-10 text-slate-300" />
        <p className="text-slate-500">Room not found.</p>
        <Link href={`/${resortSlug}/rooms`}>
          <Button variant="outline" size="sm">Back to Rooms</Button>
        </Link>
      </div>
    );
  }

  const statusCfg = STATUS_CONFIG[room.status] ?? { label: room.status, cls: "bg-slate-100 text-slate-600" };
  const currentRes = room.reservationRooms[0];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <Link href={`/${resortSlug}/rooms`}>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900">Room {room.number}</h1>
              <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${statusCfg.cls}`}>
                {statusCfg.label}
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              {room.roomType.name} · {room.building?.name ?? "Main Building"} · Floor {room.floor ?? "—"}
            </p>
          </div>
        </div>

        {/* Status change */}
        <div className="flex items-center gap-2">
          <Select
            value={room.status}
            onValueChange={(v) =>
              updateStatusMutation.mutate({ id: room.id, status: v as RoomStatus })
            }
          >
            <SelectTrigger className="w-40 h-8 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(STATUS_CONFIG).map(([val, cfg]) => (
                <SelectItem key={val} value={val}>{cfg.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Info cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Room details */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
              <BedDouble className="h-4 w-4 text-slate-400" />
              Room Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Type</span>
              <span className="font-medium text-slate-700">{room.roomType.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Max Occupancy</span>
              <span className="font-medium text-slate-700">{room.roomType.maxOccupancy}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">View</span>
              <span className="font-medium text-slate-700">{room.view.replace(/_/g, " ")}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">DND</span>
              <span className={room.isDND ? "text-red-600 font-medium" : "text-slate-700"}>
                {room.isDND ? "Yes" : "No"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">MUR</span>
              <span className="font-medium text-slate-700">
                {room.isMUR ? "Requested" : "No"}
              </span>
            </div>
            {room.notes && (
              <div className="pt-1 border-t">
                <p className="text-xs text-slate-400">{room.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Current guest */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
              <User className="h-4 w-4 text-slate-400" />
              Current Guest
            </CardTitle>
          </CardHeader>
          <CardContent>
            {currentRes && currentRes.reservation.status === "CHECKED_IN" ? (
              <div className="space-y-2 text-sm">
                <p className="font-semibold text-slate-800">
                  {currentRes.reservation.guest.firstName} {currentRes.reservation.guest.lastName}
                </p>
                <p className="text-slate-500 text-xs">{currentRes.reservation.guest.email}</p>
                <div className="flex justify-between text-xs pt-1">
                  <span className="text-slate-400">Check-in</span>
                  <span className="font-medium">{format(new Date(currentRes.checkInDate), "dd MMM yyyy")}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">Check-out</span>
                  <span className="font-medium">{format(new Date(currentRes.checkOutDate), "dd MMM yyyy")}</span>
                </div>
                <Link href={`/${resortSlug}/reservations/${currentRes.reservation.id}`}>
                  <Button variant="outline" size="sm" className="w-full text-xs mt-2">
                    View Reservation
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-6 gap-2 text-center">
                <CheckCircle className="h-6 w-6 text-emerald-400" />
                <p className="text-sm text-slate-400">Room is vacant</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Amenities */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-700">
              Amenities
            </CardTitle>
          </CardHeader>
          <CardContent>
            {room.roomType.amenities.length === 0 ? (
              <p className="text-sm text-slate-400">No amenities listed</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {room.roomType.amenities.map((a) => (
                  <span
                    key={a.amenity.id}
                    className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600"
                  >
                    {a.amenity.name}
                  </span>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Housekeeping history */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
            <Layers className="h-4 w-4 text-slate-400" />
            Recent Housekeeping Tasks
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {room.housekeepingTasks.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">No housekeeping tasks on record</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-slate-50">
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-slate-500">Date</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-slate-500">Type</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-slate-500">Status</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-slate-500">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {room.housekeepingTasks.map((task) => (
                    <tr key={task.id} className="border-b last:border-0 hover:bg-slate-50">
                      <td className="px-4 py-2.5 text-slate-600">
                        {format(new Date(task.scheduledDate), "dd MMM yyyy")}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 text-xs">
                        {task.type.replace(/_/g, " ")}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${HK_STATUS_CLS[task.status] ?? ""}`}>
                          {task.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-400 text-xs max-w-[200px] truncate">
                        {task.notes ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Work orders */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
            <Wrench className="h-4 w-4 text-slate-400" />
            Maintenance Work Orders
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {room.workOrders.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">No work orders on record</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-slate-50">
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-slate-500">Date</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-slate-500">Title</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-slate-500">Priority</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-slate-500">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {room.workOrders.map((wo) => (
                    <tr key={wo.id} className="border-b last:border-0 hover:bg-slate-50">
                      <td className="px-4 py-2.5 text-slate-500 text-xs">
                        {format(new Date(wo.createdAt), "dd MMM yyyy")}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700 font-medium text-xs">
                        {wo.title}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${WO_PRIORITY_CLS[wo.priority] ?? ""}`}>
                          {wo.priority}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="text-xs text-slate-600">
                          {wo.status.replace(/_/g, " ")}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Stay history */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-400" />
            Recent Stays
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {room.reservationRooms.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">No stay history</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-slate-50">
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-slate-500">Guest</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-slate-500">Check-in</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-slate-500">Check-out</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-slate-500">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {room.reservationRooms.map((rr) => (
                    <tr key={rr.id} className="border-b last:border-0 hover:bg-slate-50">
                      <td className="px-4 py-2.5">
                        <Link
                          href={`/${resortSlug}/guests/${rr.reservation.guest.id}`}
                          className="text-indigo-600 hover:underline font-medium text-xs"
                        >
                          {rr.reservation.guest.firstName} {rr.reservation.guest.lastName}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 text-xs">
                        {format(new Date(rr.checkInDate), "dd MMM yyyy")}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 text-xs">
                        {format(new Date(rr.checkOutDate), "dd MMM yyyy")}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge variant="outline" className="text-[10px]">
                          {rr.reservation.status.replace(/_/g, " ")}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
