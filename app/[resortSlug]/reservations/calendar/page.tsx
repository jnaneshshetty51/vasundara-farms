"use client";

import { useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ChevronLeft, ChevronRight, Plus, CalendarDays, Loader2 } from "lucide-react";

const DAYS_OF_WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function getStatusColor(status: string) {
  switch (status) {
    case "CONFIRMED":
      return "bg-blue-100 text-blue-800 border-blue-200 hover:bg-blue-200";
    case "CHECKED_IN":
      return "bg-green-100 text-green-800 border-green-200 hover:bg-green-200";
    case "CHECKED_OUT":
      return "bg-gray-100 text-gray-700 border-gray-200 hover:bg-gray-200";
    case "CANCELLED":
      return "bg-red-100 text-red-700 border-red-200 hover:bg-red-200";
    case "NO_SHOW":
      return "bg-orange-100 text-orange-700 border-orange-200 hover:bg-orange-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200";
  }
}

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function dateOnly(d: Date | string) {
  const date = new Date(d);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export default function BookingCalendarPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();
  const router = useRouter();

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1); // 1-12

  const { data, isLoading } = api.reservation.list.useQuery({ limit: 500 });

  function prevMonth() {
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  }

  // Build calendar grid days
  const calendarDays = useMemo(() => {
    // First day of month
    const firstDay = new Date(year, month - 1, 1);
    // 0=Sunday, 1=Monday ... 6=Saturday → convert to Mon-based index
    const startDow = firstDay.getDay(); // 0=Sun
    // Monday-based: Mon=0, Tue=1, ..., Sun=6
    const offset = startDow === 0 ? 6 : startDow - 1;

    const daysInMonth = new Date(year, month, 0).getDate();

    // Fill leading blanks
    const days: (Date | null)[] = [];
    for (let i = 0; i < offset; i++) days.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      days.push(new Date(year, month - 1, d));
    }
    // Fill trailing blanks to complete last row
    while (days.length % 7 !== 0) days.push(null);
    return days;
  }, [year, month]);

  // For each day, get matching reservation rooms
  const reservationsByDay = useMemo(() => {
    const map = new Map<string, { reservationId: string; confirmationNo: string; status: string; guestName: string; roomNumber: string; isArrival: boolean; isDeparture: boolean }[]>();

    if (!data?.reservations) return map;

    for (const reservation of data.reservations) {
      const guestName = `${reservation.guest?.firstName ?? ""} ${reservation.guest?.lastName ?? ""}`.trim();
      const rooms = reservation.reservationRooms ?? [];

      for (const rr of rooms) {
        if (!rr.checkInDate || !rr.checkOutDate) continue;
        const checkIn = dateOnly(rr.checkInDate);
        const checkOut = dateOnly(rr.checkOutDate);

        // Iterate each day of the month in the calendar
        const monthStart = new Date(year, month - 1, 1);
        const monthEnd = new Date(year, month, 0);

        let cursor = new Date(Math.max(checkIn.getTime(), monthStart.getTime()));
        const end = new Date(Math.min(checkOut.getTime() - 1, monthEnd.getTime()));

        while (cursor <= end) {
          const key = `${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`;
          if (!map.has(key)) map.set(key, []);
          map.get(key)!.push({
            reservationId: reservation.id,
            confirmationNo: reservation.confirmationNo ?? "",
            status: reservation.status,
            guestName: guestName || "Guest",
            roomNumber: rr.room?.number ?? rr.roomType?.name ?? "Room",
            isArrival: isSameDay(cursor, checkIn),
            isDeparture: isSameDay(cursor, new Date(checkOut.getTime())),
          });
          cursor = new Date(cursor.getTime() + 86400000);
        }
      }
    }

    return map;
  }, [data, year, month]);

  function getDayKey(date: Date) {
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  }

  function getArrivalsCount(date: Date) {
    const entries = reservationsByDay.get(getDayKey(date)) ?? [];
    return entries.filter((e) => e.isArrival).length;
  }

  function getDeparturesCount(date: Date) {
    const entries = reservationsByDay.get(getDayKey(date)) ?? [];
    return entries.filter((e) => e.isDeparture).length;
  }

  const today = new Date();

  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <CalendarDays className="h-7 w-7 text-indigo-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Booking Calendar</h1>
            <p className="text-sm text-gray-500">Visual timeline of all reservations</p>
          </div>
        </div>
        <Button
          className="bg-indigo-600 hover:bg-indigo-700"
          onClick={() => router.push(`/${resortSlug}/reservations/new`)}
        >
          <Plus className="mr-2 h-4 w-4" />
          New Reservation
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-2">
          {/* Month navigation */}
          <div className="flex items-center justify-between">
            <Button variant="outline" size="icon" onClick={prevMonth}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="text-xl font-semibold text-gray-800">
              {MONTH_NAMES[month - 1]} {year}
            </div>
            <Button variant="outline" size="icon" onClick={nextMonth}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
              <span className="ml-3 text-gray-500">Loading reservations...</span>
            </div>
          ) : (
            <>
              {/* Day-of-week headers */}
              <div className="grid grid-cols-7 border-b border-gray-200 mb-0">
                {DAYS_OF_WEEK.map((day) => (
                  <div
                    key={day}
                    className="py-2 text-center text-xs font-semibold uppercase tracking-wide text-gray-500"
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* Calendar grid */}
              <div className="grid grid-cols-7 border-l border-t border-gray-200">
                {calendarDays.map((date, index) => {
                  if (!date) {
                    return (
                      <div
                        key={`blank-${index}`}
                        className="min-h-[120px] border-b border-r border-gray-200 bg-gray-50"
                      />
                    );
                  }

                  const key = getDayKey(date);
                  const entries = reservationsByDay.get(key) ?? [];
                  const isToday = isSameDay(date, today);
                  const arrivalsCount = getArrivalsCount(date);
                  const departuresCount = getDeparturesCount(date);
                  const MAX_VISIBLE = 3;

                  return (
                    <div
                      key={key}
                      className={`min-h-[120px] border-b border-r border-gray-200 p-1.5 flex flex-col ${
                        isToday ? "bg-indigo-50" : "bg-white hover:bg-gray-50"
                      }`}
                    >
                      {/* Date number */}
                      <div className="flex items-center justify-between mb-1">
                        <span
                          className={`text-sm font-medium leading-none flex items-center justify-center w-6 h-6 rounded-full ${
                            isToday
                              ? "bg-indigo-600 text-white"
                              : "text-gray-700"
                          }`}
                        >
                          {date.getDate()}
                        </span>
                      </div>

                      {/* Reservation badges */}
                      <div className="flex flex-col gap-0.5 flex-1">
                        {entries.slice(0, MAX_VISIBLE).map((entry, i) => (
                          <button
                            key={`${entry.reservationId}-${i}`}
                            onClick={() =>
                              router.push(
                                `/${resortSlug}/reservations/${entry.reservationId}`
                              )
                            }
                            className={`w-full text-left text-xs px-1.5 py-0.5 rounded border truncate cursor-pointer transition-colors ${getStatusColor(
                              entry.status
                            )}`}
                            title={`${entry.guestName} — Room ${entry.roomNumber} (${entry.confirmationNo})`}
                          >
                            <span className="font-medium truncate">
                              {entry.guestName}
                            </span>
                            <span className="text-[10px] opacity-75 ml-1">
                              #{entry.roomNumber}
                            </span>
                          </button>
                        ))}
                        {entries.length > MAX_VISIBLE && (
                          <span className="text-[10px] text-gray-400 pl-1">
                            +{entries.length - MAX_VISIBLE} more
                          </span>
                        )}
                      </div>

                      {/* Arrivals / Departures */}
                      {(arrivalsCount > 0 || departuresCount > 0) && (
                        <div className="flex gap-1 mt-1">
                          {arrivalsCount > 0 && (
                            <span className="text-[9px] text-green-600 font-medium">
                              {arrivalsCount} in
                            </span>
                          )}
                          {arrivalsCount > 0 && departuresCount > 0 && (
                            <span className="text-[9px] text-gray-300">|</span>
                          )}
                          {departuresCount > 0 && (
                            <span className="text-[9px] text-red-500 font-medium">
                              {departuresCount} out
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Legend */}
      <div className="flex items-center gap-4 flex-wrap">
        <span className="text-xs text-gray-500 font-medium">Status:</span>
        {[
          { label: "Confirmed", status: "CONFIRMED" },
          { label: "Checked In", status: "CHECKED_IN" },
          { label: "Checked Out", status: "CHECKED_OUT" },
          { label: "Cancelled", status: "CANCELLED" },
        ].map(({ label, status }) => (
          <div key={status} className="flex items-center gap-1.5">
            <span
              className={`inline-block w-3 h-3 rounded-sm border ${getStatusColor(status)}`}
            />
            <span className="text-xs text-gray-600">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
