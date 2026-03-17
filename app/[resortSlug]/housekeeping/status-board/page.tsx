"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import {
  BedDouble, RefreshCw, Wrench, Sparkles, Search, Filter,
  CheckCircle2, Circle, Loader2, AlertTriangle, Ban, Wifi, WifiOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

const ROOM_STATUS_CONFIG: Record<string, {
  label: string; color: string; bg: string; border: string; icon: React.ElementType;
}> = {
  AVAILABLE:    { label: "Available",    color: "text-emerald-700", bg: "bg-emerald-50",  border: "border-emerald-300", icon: CheckCircle2 },
  DIRTY:        { label: "Dirty",        color: "text-amber-700",   bg: "bg-amber-50",    border: "border-amber-300",   icon: Circle },
  CLEANING:     { label: "Cleaning",     color: "text-blue-700",    bg: "bg-blue-50",     border: "border-blue-300",    icon: Loader2 },
  INSPECTING:   { label: "Inspecting",   color: "text-purple-700",  bg: "bg-purple-50",   border: "border-purple-300",  icon: Sparkles },
  OCCUPIED:     { label: "Occupied",     color: "text-slate-700",   bg: "bg-slate-100",   border: "border-slate-300",   icon: BedDouble },
  MAINTENANCE:  { label: "Maintenance",  color: "text-orange-700",  bg: "bg-orange-50",   border: "border-orange-300",  icon: Wrench },
  OUT_OF_ORDER: { label: "Out of Order", color: "text-red-700",     bg: "bg-red-50",      border: "border-red-300",     icon: Ban },
};

type RoomStatus = keyof typeof ROOM_STATUS_CONFIG;

export default function RoomStatusBoardPage() {
  const utils = api.useUtils();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<RoomStatus | "ALL">("ALL");
  const [zoneFilter, setZoneFilter] = useState("ALL");

  const { data: rooms = [], isLoading, refetch } = api.housekeeping.getRoomStatusBoard.useQuery(
    { zone: zoneFilter === "ALL" ? undefined : zoneFilter },
    { refetchInterval: 30_000 }
  );
  const { data: zones = [] } = api.housekeeping.getZones.useQuery();

  const updateStatus = api.housekeeping.updateStatus.useMutation({
    onSuccess: () => { toast.success("Room updated"); void refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const filtered = rooms.filter((r) => {
    const matchSearch = !search || r.number.toLowerCase().includes(search.toLowerCase()) ||
      (r.building ?? "").toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "ALL" || r.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const statusCounts = Object.keys(ROOM_STATUS_CONFIG).reduce((acc, s) => {
    acc[s] = rooms.filter((r) => r.status === s).length;
    return acc;
  }, {} as Record<string, number>);

  // Group by floor
  const grouped = filtered.reduce((acc, r) => {
    const key = `${r.building ?? "Main"} · Floor ${r.floor ?? "–"}`;
    if (!acc[key]) acc[key] = [];
    acc[key].push(r);
    return acc;
  }, {} as Record<string, typeof filtered>);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BedDouble className="h-6 w-6 text-indigo-600" /> Room Status Board
          </h1>
          <p className="text-sm text-slate-500 mt-1">Live room-level housekeeping status — syncs every 30 s</p>
        </div>
        <Button variant="outline" size="sm" className="gap-2" onClick={() => void refetch()}>
          <RefreshCw className="h-4 w-4" /> Refresh
        </Button>
      </div>

      {/* Status legend / KPI row */}
      <div className="flex flex-wrap gap-2">
        {Object.entries(ROOM_STATUS_CONFIG).map(([status, cfg]) => {
          const Icon = cfg.icon;
          const count = statusCounts[status] ?? 0;
          return (
            <button
              key={status}
              onClick={() => setStatusFilter(statusFilter === status ? "ALL" : status as RoomStatus)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-all
                ${statusFilter === status ? `${cfg.bg} ${cfg.border} ${cfg.color}` : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"}`}
            >
              <Icon className="h-3.5 w-3.5" />
              {cfg.label}
              <span className="ml-1 font-bold">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input placeholder="Search room number..." className="pl-9" value={search}
            onChange={(e) => setSearch(e.target.value)} />
        </div>
        {zones.length > 0 && (
          <Select value={zoneFilter} onValueChange={setZoneFilter}>
            <SelectTrigger className="w-40">
              <Filter className="h-4 w-4 mr-1" />
              <SelectValue placeholder="All Zones" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Zones</SelectItem>
              {zones.map((z) => <SelectItem key={z} value={z}>{z}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3">
          {Array.from({ length: 24 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : Object.keys(grouped).length === 0 ? (
        <div className="text-center py-20 text-slate-400">
          <BedDouble className="h-12 w-12 mx-auto mb-3 text-slate-300" />
          <p className="font-medium">No rooms match your filters</p>
        </div>
      ) : (
        <div className="space-y-8">
          {Object.entries(grouped).map(([group, groupRooms]) => (
            <div key={group}>
              <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-3">{group}</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3">
                {groupRooms.map((room) => {
                  const cfg = ROOM_STATUS_CONFIG[room.status] ?? ROOM_STATUS_CONFIG.AVAILABLE!;
                  const Icon = cfg.icon;
                  const assigneeName = room.currentTask?.assignedTo
                    ? `${(room.currentTask.assignedTo.user.firstName ?? "")[0] ?? ""}${(room.currentTask.assignedTo.user.lastName ?? "")[0] ?? ""}`
                    : null;

                  return (
                    <div
                      key={room.id}
                      className={`relative rounded-xl border-2 p-3 flex flex-col gap-1 transition-all hover:shadow-md cursor-default
                        ${cfg.bg} ${cfg.border}`}
                    >
                      {/* DND / MUR badges */}
                      <div className="absolute top-1.5 right-1.5 flex gap-0.5">
                        {room.isDND && (
                          <span className="bg-red-500 text-white text-[9px] font-bold px-1 rounded">DND</span>
                        )}
                        {room.isMUR && (
                          <span className="bg-green-600 text-white text-[9px] font-bold px-1 rounded">MUR</span>
                        )}
                      </div>

                      <p className="text-2xl font-black text-slate-900">{room.number}</p>
                      <p className="text-[10px] text-slate-500 truncate">{room.roomTypeName}</p>

                      <div className={`flex items-center gap-1 mt-auto ${cfg.color}`}>
                        <Icon className="h-3.5 w-3.5 flex-shrink-0" />
                        <span className="text-[11px] font-semibold truncate">{cfg.label}</span>
                      </div>

                      {assigneeName && (
                        <div className="flex items-center gap-1">
                          <div className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold flex items-center justify-center">
                            {assigneeName}
                          </div>
                          <span className="text-[10px] text-slate-500 truncate">
                            {room.currentTask?.assignedTo?.user.firstName}
                          </span>
                        </div>
                      )}

                      {/* Quick status change for dirty rooms */}
                      {room.status === "DIRTY" && (
                        <button
                          onClick={() => {
                            if (room.currentTask) {
                              updateStatus.mutate({
                                taskId: room.currentTask.id,
                                status: "IN_PROGRESS",
                                startedAt: new Date(),
                              });
                            }
                          }}
                          className="mt-1 text-[10px] bg-amber-500 text-white rounded px-1.5 py-0.5 hover:bg-amber-600 transition-colors"
                        >
                          Start Clean
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
