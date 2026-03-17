"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState, SkeletonTable } from "@/components/ui/empty-state";
import { Plus, Search, CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { type ReservationStatus } from "@prisma/client";
import { format } from "date-fns";

const STATUS_COLORS: Record<ReservationStatus, string> = {
  INQUIRY:     "bg-slate-100 text-slate-700",
  CONFIRMED:   "bg-blue-100 text-blue-700",
  CHECKED_IN:  "bg-emerald-100 text-emerald-700",
  CHECKED_OUT: "bg-gray-100 text-gray-500",
  CANCELLED:   "bg-red-100 text-red-700",
  NO_SHOW:     "bg-orange-100 text-orange-700",
  WAITLISTED:  "bg-yellow-100 text-yellow-700",
};

const STATUS_LABELS: Record<ReservationStatus, string> = {
  INQUIRY: "Inquiry", CONFIRMED: "Confirmed", CHECKED_IN: "Checked In",
  CHECKED_OUT: "Checked Out", CANCELLED: "Cancelled", NO_SHOW: "No Show",
  WAITLISTED: "Waitlisted",
};

const PAGE_SIZE = 25;

export default function ReservationsPage() {
  const params = useParams();
  const resortSlug = params.resortSlug as string;
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [history, setHistory] = useState<(string | undefined)[]>([undefined]);
  const [historyIdx, setHistoryIdx] = useState(0);

  const { data, isLoading } = api.reservation.list.useQuery({
    search: search || undefined,
    status: statusFilter !== "ALL" ? (statusFilter as ReservationStatus) : undefined,
    cursor,
    limit: PAGE_SIZE,
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const reservations = (data?.reservations ?? []) as any[];
  const nextCursor = data?.nextCursor;

  const goNext = () => {
    if (!nextCursor) return;
    const newHistory = [...history.slice(0, historyIdx + 1), nextCursor];
    setHistory(newHistory);
    setHistoryIdx(historyIdx + 1);
    setCursor(nextCursor);
  };

  const goPrev = () => {
    if (historyIdx === 0) return;
    const prevCursor = history[historyIdx - 1];
    setHistoryIdx(historyIdx - 1);
    setCursor(prevCursor);
  };

  const resetPagination = () => {
    setCursor(undefined);
    setHistory([undefined]);
    setHistoryIdx(0);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Reservations</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {isLoading ? "Loading..." : `${reservations.length} on this page`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href={`/${resortSlug}/reservations/calendar`}>
              <CalendarDays className="h-4 w-4 mr-2" />
              Calendar
            </Link>
          </Button>
          <Button asChild className="bg-indigo-600 hover:bg-indigo-700">
            <Link href={`/${resortSlug}/reservations/new`}>
              <Plus className="h-4 w-4 mr-2" />
              New Reservation
            </Link>
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search by name, confirmation no..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); resetPagination(); }}
            className="pl-9"
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(v) => { setStatusFilter(v); resetPagination(); }}
        >
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            {(Object.entries(STATUS_LABELS) as [ReservationStatus, string][]).map(([s, label]) => (
              <SelectItem key={s} value={s}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <SkeletonTable rows={PAGE_SIZE} cols={6} />
      ) : reservations.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No reservations found"
          description={search ? `No results for "${search}".` : "Create your first reservation to get started."}
          action={{ label: "New Reservation", href: `/${resortSlug}/reservations/new` }}
        />
      ) : (
        <>
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead>Confirmation</TableHead>
                  <TableHead>Guest</TableHead>
                  <TableHead>Room Type</TableHead>
                  <TableHead>Check In</TableHead>
                  <TableHead>Check Out</TableHead>
                  <TableHead>Nights</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {reservations.map((res: any) => {
                  const firstRoom = res.reservationRooms[0];
                  const checkIn = firstRoom?.checkInDate ? new Date(firstRoom.checkInDate) : null;
                  const checkOut = firstRoom?.checkOutDate ? new Date(firstRoom.checkOutDate) : null;
                  const nights = checkIn && checkOut
                    ? Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24))
                    : 0;

                  return (
                    <TableRow key={res.id} className="hover:bg-slate-50">
                      <TableCell>
                        <Link
                          href={`/${resortSlug}/reservations/${res.id}`}
                          className="font-mono text-sm text-indigo-600 hover:underline font-medium"
                        >
                          {res.confirmationNo}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-slate-900 text-sm">
                          {res.guest.firstName} {res.guest.lastName}
                          {res.guest.isVIP && <span className="ml-1 text-amber-500 text-xs">★</span>}
                        </p>
                        <p className="text-xs text-slate-400">{res.guest.phone}</p>
                      </TableCell>
                      <TableCell className="text-sm text-slate-600">
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        {res.reservationRooms.map((rr: any) => (
                          <div key={rr.id}>
                            {rr.roomType.name}
                            {rr.room && (
                              <span className="text-xs text-slate-400 ml-1">#{rr.room.number}</span>
                            )}
                          </div>
                        ))}
                      </TableCell>
                      <TableCell className="text-sm text-slate-700">
                        {checkIn ? format(checkIn, "dd MMM yyyy") : "—"}
                      </TableCell>
                      <TableCell className="text-sm text-slate-700">
                        {checkOut ? format(checkOut, "dd MMM yyyy") : "—"}
                      </TableCell>
                      <TableCell className="text-sm text-slate-600">{nights}N</TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[res.status as ReservationStatus]}`}>
                          {STATUS_LABELS[res.status as ReservationStatus]}
                        </span>
                      </TableCell>
                      <TableCell className="text-right text-sm font-semibold text-slate-900">
                        ₹{Number(res.totalAmount).toLocaleString("en-IN")}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between text-sm text-slate-500">
            <span>Page {historyIdx + 1} · {reservations.length} reservations shown</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={goPrev} disabled={historyIdx === 0} className="gap-1">
                <ChevronLeft className="h-3.5 w-3.5" /> Previous
              </Button>
              <Button variant="outline" size="sm" onClick={goNext} disabled={!nextCursor} className="gap-1">
                Next <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
