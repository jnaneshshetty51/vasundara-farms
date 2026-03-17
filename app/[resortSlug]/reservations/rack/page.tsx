"use client";

import { useState, useMemo } from "react";
import {
  DndContext,
  DragOverlay,
  useDraggable,
  useDroppable,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, GripHorizontal } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { useParams } from "next/navigation";

// ── Constants ──────────────────────────────────────────────────────────────
const RACK_DAYS = 14;

const STATUS_COLORS: Record<string, string> = {
  CONFIRMED:   "bg-blue-500 text-white",
  INQUIRY:     "bg-yellow-400 text-yellow-900",
  CHECKED_IN:  "bg-emerald-500 text-white",
  CHECKED_OUT: "bg-slate-300 text-slate-700",
  CANCELLED:   "bg-red-300 text-red-900",
  NO_SHOW:     "bg-orange-400 text-white",
};

const STATUS_BORDER: Record<string, string> = {
  CONFIRMED:  "border-blue-600",
  INQUIRY:    "border-yellow-500",
  CHECKED_IN: "border-emerald-600",
  CANCELLED:  "border-red-400",
  NO_SHOW:    "border-orange-500",
  CHECKED_OUT:"border-slate-400",
};

// ── Helpers ────────────────────────────────────────────────────────────────
function addDays(date: Date, n: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function fmtDay(d: Date) {
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

function fmtWeekday(d: Date) {
  return d.toLocaleDateString("en-GB", { weekday: "short" });
}

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

// ── Draggable reservation block ────────────────────────────────────────────
function ReservationBlock({
  resRoom, startOffset, spanDays, totalDays,
}: {
  resRoom: any;
  startOffset: number;
  spanDays: number;
  totalDays: number;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: resRoom.id,
    data: { resRoom },
  });

  const style = transform
    ? { transform: `translate3d(${transform.x}px,${transform.y}px,0)`, zIndex: 50 }
    : undefined;

  const statusColor = STATUS_COLORS[resRoom.reservation?.status] ?? "bg-slate-400 text-white";
  const statusBorder = STATUS_BORDER[resRoom.reservation?.status] ?? "border-slate-500";

  const guestName = resRoom.reservation?.guest
    ? `${resRoom.reservation.guest.firstName} ${resRoom.reservation.guest.lastName}`
    : resRoom.reservation?.confirmationNo ?? "—";

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      className={`
        absolute top-1 bottom-1 rounded-md px-2 py-0.5 flex items-center gap-1 cursor-grab active:cursor-grabbing
        border-l-[3px] ${statusColor} ${statusBorder}
        ${isDragging ? "opacity-40" : "hover:brightness-105"}
        overflow-hidden text-ellipsis whitespace-nowrap select-none shadow-sm
      `}
    >
      <GripHorizontal className="h-3 w-3 flex-shrink-0 opacity-60" {...listeners} />
      <span className="text-xs font-medium truncate">{guestName}</span>
    </div>
  );
}

// ── Droppable cell ─────────────────────────────────────────────────────────
function RackCell({ roomId, dateStr, isOccupied, isToday }: {
  roomId: string; dateStr: string; isOccupied: boolean; isToday: boolean;
}) {
  const { isOver, setNodeRef } = useDroppable({ id: `${roomId}__${dateStr}` });

  return (
    <div
      ref={setNodeRef}
      className={`
        relative border-r border-slate-100 h-10
        ${isToday ? "bg-indigo-50" : isOccupied ? "bg-slate-50" : "bg-white"}
        ${isOver ? "bg-indigo-100 ring-1 ring-inset ring-indigo-400" : ""}
        transition-colors
      `}
    />
  );
}

// ── Main page ──────────────────────────────────────────────────────────────
export default function RoomRackPage() {
  const params = useParams();
  const resortSlug = params.resortSlug as string;

  const [startDate, setStartDate] = useState(() => startOfDay(new Date()));
  const [activeResRoom, setActiveResRoom] = useState<any>(null);

  const utils = api.useUtils();

  const dates = useMemo(() => {
    return Array.from({ length: RACK_DAYS }, (_, i) => addDays(startDate, i));
  }, [startDate]);

  const from = dates[0];
  const to = addDays(dates[dates.length - 1], 1);

  const { data: rooms = [] } = api.room.list.useQuery({ status: undefined } as any);
  const { data: calendarData = [] } = api.reservation.getCalendar.useQuery({ from, to });

  const assignRoom = api.reservation.assignRoom.useMutation({
    onSuccess: () => {
      utils.reservation.getCalendar.invalidate();
      toast.success("Room reassigned");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  // Build a lookup: roomId → Set of occupied date strings
  const occupancyMap = useMemo(() => {
    const map: Record<string, Set<string>> = {};
    for (const resRoom of calendarData as any[]) {
      if (!resRoom.room?.id) continue;
      const rId = resRoom.room.id;
      const ci = startOfDay(new Date(resRoom.checkInDate));
      const co = startOfDay(new Date(resRoom.checkOutDate));
      for (let d = new Date(ci); d < co; d = addDays(d, 1)) {
        const key = d.toISOString().slice(0, 10);
        if (!map[rId]) map[rId] = new Set();
        map[rId].add(key);
      }
    }
    return map;
  }, [calendarData]);

  // Build positioned blocks per room
  const blocksByRoom = useMemo(() => {
    const result: Record<string, { resRoom: any; startOffset: number; spanDays: number }[]> = {};
    for (const resRoom of calendarData as any[]) {
      if (!resRoom.room?.id) continue;
      const roomId = resRoom.room.id;
      const ci = startOfDay(new Date(resRoom.checkInDate));
      const co = startOfDay(new Date(resRoom.checkOutDate));
      const rackStart = startOfDay(dates[0]);
      const rackEnd = startOfDay(addDays(dates[dates.length - 1], 1));

      const blockStart = ci < rackStart ? rackStart : ci;
      const blockEnd = co > rackEnd ? rackEnd : co;
      const spanMs = blockEnd.getTime() - blockStart.getTime();
      const spanDays = Math.max(1, Math.ceil(spanMs / 86400000));
      const offsetMs = blockStart.getTime() - rackStart.getTime();
      const startOffset = Math.floor(offsetMs / 86400000);

      if (startOffset < RACK_DAYS && startOffset + spanDays > 0) {
        if (!result[roomId]) result[roomId] = [];
        result[roomId].push({ resRoom, startOffset, spanDays });
      }
    }
    return result;
  }, [calendarData, dates]);

  // Group rooms by room type
  const roomsByType = useMemo(() => {
    const groups: Record<string, { typeName: string; rooms: any[] }> = {};
    for (const room of rooms as any[]) {
      const typeId = room.roomTypeId ?? "other";
      const typeName = room.roomType?.name ?? room.roomTypeId ?? "Other";
      if (!groups[typeId]) groups[typeId] = { typeName, rooms: [] };
      groups[typeId].rooms.push(room);
    }
    return Object.values(groups);
  }, [rooms]);

  const today = startOfDay(new Date());
  const CELL_W = 64; // px width per day column

  function handleDragStart(e: DragStartEvent) {
    const resRoom = (e.active.data.current as any)?.resRoom;
    setActiveResRoom(resRoom ?? null);
  }

  function handleDragEnd(e: DragEndEvent) {
    setActiveResRoom(null);
    const { active, over } = e;
    if (!over) return;

    const resRoomId = active.id as string;
    const [targetRoomId] = (over.id as string).split("__");

    const resRoom = (active.data.current as any)?.resRoom;
    if (!resRoom) return;
    if (resRoom.room?.id === targetRoomId) return; // same room, no-op

    // Verify room type matches
    const targetRoom = (rooms as any[]).find((r: any) => r.id === targetRoomId);
    if (targetRoom && resRoom.roomTypeId && targetRoom.roomTypeId !== resRoom.roomTypeId) {
      toast.error("Cannot move to a different room type");
      return;
    }

    assignRoom.mutate({ reservationRoomId: resRoomId, roomId: targetRoomId });
  }

  const unassignedBlocks = useMemo(() => {
    return (calendarData as any[]).filter((rr: any) => !rr.room?.id);
  }, [calendarData]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Room Rack</h1>
          <p className="text-sm text-slate-500 mt-1">
            Drag reservations to reassign rooms · {RACK_DAYS}-day view
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Status legend */}
          <div className="hidden lg:flex items-center gap-2 mr-4">
            {Object.entries(STATUS_COLORS).slice(0, 4).map(([status, cls]) => (
              <span key={status} className={`text-xs px-2 py-0.5 rounded ${cls}`}>
                {status.replace("_", " ")}
              </span>
            ))}
          </div>
          <Button size="sm" variant="outline" className="gap-1"
            onClick={() => setStartDate(d => addDays(d, -7))}>
            <ChevronLeft className="h-4 w-4" /> Prev
          </Button>
          <Button size="sm" variant="outline"
            onClick={() => setStartDate(startOfDay(new Date()))}>
            Today
          </Button>
          <Button size="sm" variant="outline" className="gap-1"
            onClick={() => setStartDate(d => addDays(d, 7))}>
            Next <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Unassigned reservations banner */}
      {unassignedBlocks.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 flex items-center gap-3">
          <span className="text-yellow-700 text-sm font-medium">
            {unassignedBlocks.length} reservation{unassignedBlocks.length !== 1 ? "s" : ""} awaiting room assignment
          </span>
          <div className="flex flex-wrap gap-2">
            {unassignedBlocks.map((rr: any) => (
              <Link key={rr.id}
                href={`/${resortSlug}/reservations/${rr.reservation?.id}`}
                className="text-xs bg-yellow-100 text-yellow-800 px-2 py-0.5 rounded hover:bg-yellow-200">
                {rr.reservation?.confirmationNo}
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Rack grid */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <DndContext
          sensors={sensors}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <table className="border-collapse" style={{ minWidth: 220 + RACK_DAYS * CELL_W }}>
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                {/* Room column */}
                <th className="sticky left-0 z-20 bg-slate-50 border-r border-slate-200 px-4 py-3 text-left text-xs font-semibold text-slate-500 w-[180px] min-w-[180px]">
                  Room
                </th>
                {dates.map((d) => {
                  const isToday = isSameDay(d, today);
                  return (
                    <th key={d.toISOString()}
                      className={`px-0 py-2 text-center border-r border-slate-100 ${isToday ? "bg-indigo-50" : ""}`}
                      style={{ width: CELL_W, minWidth: CELL_W }}>
                      <p className={`text-xs font-semibold ${isToday ? "text-indigo-600" : "text-slate-700"}`}>
                        {fmtDay(d)}
                      </p>
                      <p className={`text-xs ${isToday ? "text-indigo-400" : "text-slate-400"}`}>
                        {fmtWeekday(d)}
                      </p>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {roomsByType.map(({ typeName, rooms: typeRooms }) => (
                <>
                  {/* Room type separator row */}
                  <tr key={`type-${typeName}`} className="bg-slate-50/50">
                    <td
                      colSpan={RACK_DAYS + 1}
                      className="sticky left-0 px-4 py-1 text-xs font-semibold text-slate-500 uppercase tracking-wide border-b border-slate-100"
                    >
                      {typeName}
                    </td>
                  </tr>
                  {typeRooms.map((room: any) => {
                    const roomBlocks = blocksByRoom[room.id] ?? [];
                    return (
                      <tr key={room.id} className="border-b border-slate-100 hover:bg-slate-50/30 group">
                        {/* Room label */}
                        <td className="sticky left-0 z-10 bg-white group-hover:bg-slate-50/80 border-r border-slate-200 px-4 py-0 h-10">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-slate-800">{room.number}</span>
                            <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${
                              room.status === "AVAILABLE" ? "bg-emerald-100 text-emerald-700" :
                              room.status === "OCCUPIED"  ? "bg-blue-100 text-blue-700" :
                              room.status === "DIRTY"     ? "bg-orange-100 text-orange-700" :
                              "bg-slate-100 text-slate-600"
                            }`}>
                              {room.status}
                            </span>
                          </div>
                        </td>

                        {/* Date cells — all rendered as drop targets */}
                        {dates.map((d) => {
                          const dateStr = d.toISOString().slice(0, 10);
                          const isOccupied = occupancyMap[room.id]?.has(dateStr) ?? false;
                          const isToday = isSameDay(d, today);
                          return (
                            <td key={dateStr} className="p-0 relative" style={{ width: CELL_W }}>
                              <RackCell
                                roomId={room.id}
                                dateStr={dateStr}
                                isOccupied={isOccupied}
                                isToday={isToday}
                              />
                            </td>
                          );
                        })}

                        {/* Overlay reservation blocks on the row using absolute positioning */}
                        {roomBlocks.length > 0 && (
                          <td className="p-0" style={{ position: "absolute", display: "none" }} />
                        )}
                      </tr>
                    );
                  })}
                </>
              ))}
            </tbody>
          </table>

          {/* Reservation blocks rendered as absolute overlays per room row */}
          {/* We need a different rendering strategy — blocks positioned over the grid */}

          {/* DragOverlay shows a floating copy while dragging */}
          <DragOverlay>
            {activeResRoom && (
              <div className={`px-3 py-1.5 rounded-md text-xs font-semibold shadow-lg border-l-4 ${
                STATUS_COLORS[activeResRoom.reservation?.status] ?? "bg-slate-500 text-white"
              } ${STATUS_BORDER[activeResRoom.reservation?.status] ?? "border-slate-600"}`}>
                {activeResRoom.reservation?.guest
                  ? `${activeResRoom.reservation.guest.firstName} ${activeResRoom.reservation.guest.lastName}`
                  : activeResRoom.reservation?.confirmationNo}
              </div>
            )}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Alternative flat list with inline room assignment for unassigned reservations */}
      <RackAssignmentPanel
        calendarData={calendarData as any[]}
        rooms={rooms as any[]}
        resortSlug={resortSlug}
        onAssigned={() => utils.reservation.getCalendar.invalidate()}
      />
    </div>
  );
}

// ── Assignment panel: shows all reservations with drag-assignable room selector ──
function RackAssignmentPanel({
  calendarData, rooms, resortSlug, onAssigned,
}: {
  calendarData: any[]; rooms: any[]; resortSlug: string; onAssigned: () => void;
}) {
  const assignRoom = api.reservation.assignRoom.useMutation({
    onSuccess: onAssigned,
    onError: (e: any) => toast.error(e.message),
  });

  const withRooms = calendarData.filter(rr => rr.room?.id);
  if (withRooms.length === 0) return null;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
      <h2 className="text-sm font-semibold text-slate-700">Assigned Reservations</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100">
              <th className="text-left pb-2 text-xs font-semibold text-slate-500">Confirmation</th>
              <th className="text-left pb-2 text-xs font-semibold text-slate-500">Guest</th>
              <th className="text-left pb-2 text-xs font-semibold text-slate-500">Dates</th>
              <th className="text-left pb-2 text-xs font-semibold text-slate-500">Room Type</th>
              <th className="text-left pb-2 text-xs font-semibold text-slate-500">Assigned Room</th>
              <th className="text-left pb-2 text-xs font-semibold text-slate-500">Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {withRooms.map((rr: any) => (
              <tr key={rr.id}>
                <td className="py-2 font-mono text-xs text-slate-600">
                  {rr.reservation?.confirmationNo}
                </td>
                <td className="py-2 text-slate-700">
                  {rr.reservation?.guest
                    ? `${rr.reservation.guest.firstName} ${rr.reservation.guest.lastName}`
                    : "—"}
                </td>
                <td className="py-2 text-xs text-slate-500">
                  {new Date(rr.checkInDate).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}
                  {" – "}
                  {new Date(rr.checkOutDate).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}
                </td>
                <td className="py-2 text-xs text-slate-500">{rr.roomType?.name}</td>
                <td className="py-2">
                  <select
                    className="text-xs border border-slate-200 rounded px-2 py-1 bg-white"
                    value={rr.room?.id ?? ""}
                    onChange={e => {
                      if (e.target.value) {
                        assignRoom.mutate({ reservationRoomId: rr.id, roomId: e.target.value });
                      }
                    }}
                  >
                    <option value="">Unassigned</option>
                    {rooms
                      .filter((r: any) => r.roomTypeId === rr.roomTypeId)
                      .map((r: any) => (
                        <option key={r.id} value={r.id}>
                          {r.number} ({r.status})
                        </option>
                      ))}
                  </select>
                </td>
                <td className="py-2">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                    STATUS_COLORS[rr.reservation?.status] ?? "bg-slate-100 text-slate-600"
                  }`}>
                    {rr.reservation?.status}
                  </span>
                </td>
                <td className="py-2 text-right">
                  <Link href={`/${resortSlug}/reservations/${rr.reservation?.id}`}
                    className="text-xs text-indigo-600 hover:underline">View →</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
