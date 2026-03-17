"use client";

import { useParams } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Download, FilePlus, DollarSign, Clock, AlertTriangle, TrendingUp } from "lucide-react";

interface ReservationRecord {
  id: string;
  guestId?: string | null;
  guestName?: string | null;
  companyName?: string | null;
  reservationNumber?: string | null;
  checkOutDate?: string | Date | null;
  totalAmount?: number | null;
  balanceDue?: number | null;
  status?: string;
  guest?: {
    id?: string;
    firstName?: string;
    lastName?: string;
    company?: string;
    corporateAccountId?: string | null;
  } | null;
}

function getDaysOutstanding(checkOutDate: string | Date | null | undefined): number {
  if (!checkOutDate) return 0;
  const checkout = new Date(checkOutDate);
  const now = new Date();
  const diff = now.getTime() - checkout.getTime();
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}

function getAgingBucket(days: number): "current" | "overdue" | "severe" {
  if (days <= 30) return "current";
  if (days <= 60) return "overdue";
  return "severe";
}

function getStatusBadge(days: number) {
  if (days <= 30) {
    return <Badge className="bg-green-100 text-green-800 border-green-200">Current</Badge>;
  }
  if (days <= 60) {
    return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">Overdue</Badge>;
  }
  return <Badge className="bg-red-100 text-red-800 border-red-200">Severely Overdue</Badge>;
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}

function formatDate(date: string | Date | null | undefined): string {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function CityLedgerPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();

  const { data: reservationsData, isLoading } = api.reservation.list.useQuery({
    status: "CHECKED_OUT",
  } as Parameters<typeof api.reservation.list.useQuery>[0]);

  const reservations: ReservationRecord[] =
    (reservationsData as { reservations?: ReservationRecord[] } | undefined)?.reservations ?? [];

  const rows = reservations
    .filter((r) => {
      const balance = r.balanceDue ?? r.totalAmount ?? 0;
      return balance > 0;
    })
    .map((r) => {
      const days = getDaysOutstanding(r.checkOutDate);
      const amount = r.balanceDue ?? r.totalAmount ?? 0;
      const guestName = r.guest
        ? `${r.guest.firstName ?? ""} ${r.guest.lastName ?? ""}`.trim()
        : r.guestName ?? "Unknown Guest";
      const company = r.guest?.company ?? r.companyName ?? null;

      return {
        id: r.id,
        displayName: company ? `${company} (${guestName})` : guestName,
        reservationNumber: r.reservationNumber ?? r.id.slice(0, 8).toUpperCase(),
        checkOutDate: r.checkOutDate,
        amount,
        days,
        bucket: getAgingBucket(days),
      };
    });

  const totalOutstanding = rows.reduce((sum, r) => sum + r.amount, 0);
  const currentAmount = rows
    .filter((r) => r.bucket === "current")
    .reduce((sum, r) => sum + r.amount, 0);
  const overdueAmount = rows
    .filter((r) => r.bucket === "overdue")
    .reduce((sum, r) => sum + r.amount, 0);
  const severeAmount = rows
    .filter((r) => r.bucket === "severe")
    .reduce((sum, r) => sum + r.amount, 0);

  function handleExportCSV() {
    const headers = [
      "Guest/Company",
      "Reservation #",
      "Check-out Date",
      "Amount",
      "Days Outstanding",
      "Status",
    ];
    const csvRows = rows.map((r) => [
      `"${r.displayName}"`,
      r.reservationNumber,
      formatDate(r.checkOutDate),
      r.amount.toFixed(2),
      r.days,
      r.bucket === "current"
        ? "Current"
        : r.bucket === "overdue"
          ? "Overdue"
          : "Severely Overdue",
    ]);

    const csvContent = [headers.join(","), ...csvRows.map((row) => row.join(","))].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `city-ledger-${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
    toast.success("CSV exported successfully");
  }

  function handleAddCreditNote() {
    toast.info("Feature coming soon");
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">City Ledger</h1>
          <p className="mt-1 text-sm text-gray-500">
            Corporate account receivables and aging
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={handleExportCSV}
            className="flex items-center gap-2"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button
            onClick={handleAddCreditNote}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            <FilePlus className="h-4 w-4" />
            Add Credit Note
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-100">
                <DollarSign className="h-5 w-5 text-indigo-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Total Outstanding</p>
                {isLoading ? (
                  <Skeleton className="mt-1 h-6 w-24" />
                ) : (
                  <p className="text-xl font-semibold text-gray-900">
                    {formatCurrency(totalOutstanding)}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100">
                <TrendingUp className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Current (0–30 days)</p>
                {isLoading ? (
                  <Skeleton className="mt-1 h-6 w-24" />
                ) : (
                  <p className="text-xl font-semibold text-gray-900">
                    {formatCurrency(currentAmount)}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-yellow-100">
                <Clock className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Overdue (31–60 days)</p>
                {isLoading ? (
                  <Skeleton className="mt-1 h-6 w-24" />
                ) : (
                  <p className="text-xl font-semibold text-gray-900">
                    {formatCurrency(overdueAmount)}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-100">
                <AlertTriangle className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Severely Overdue (60+ days)</p>
                {isLoading ? (
                  <Skeleton className="mt-1 h-6 w-24" />
                ) : (
                  <p className="text-xl font-semibold text-gray-900">
                    {formatCurrency(severeAmount)}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Receivables Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold text-gray-900">
            Outstanding Receivables
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Guest / Company
                </TableHead>
                <TableHead className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Reservation #
                </TableHead>
                <TableHead className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Check-out Date
                </TableHead>
                <TableHead className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider text-right">
                  Amount
                </TableHead>
                <TableHead className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider text-right">
                  Days Outstanding
                </TableHead>
                <TableHead className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell className="px-6 py-4">
                      <Skeleton className="h-4 w-40" />
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      <Skeleton className="h-4 w-24" />
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      <Skeleton className="h-4 w-28" />
                    </TableCell>
                    <TableCell className="px-6 py-4 text-right">
                      <Skeleton className="ml-auto h-4 w-20" />
                    </TableCell>
                    <TableCell className="px-6 py-4 text-right">
                      <Skeleton className="ml-auto h-4 w-12" />
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      <Skeleton className="h-5 w-24 rounded-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="px-6 py-12 text-center text-sm text-gray-500"
                  >
                    No outstanding receivables found.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((row) => (
                  <TableRow
                    key={row.id}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    <TableCell className="px-6 py-4 text-sm font-medium text-gray-900">
                      {row.displayName}
                    </TableCell>
                    <TableCell className="px-6 py-4 text-sm text-gray-600 font-mono">
                      {row.reservationNumber}
                    </TableCell>
                    <TableCell className="px-6 py-4 text-sm text-gray-600">
                      {formatDate(row.checkOutDate)}
                    </TableCell>
                    <TableCell className="px-6 py-4 text-sm font-medium text-gray-900 text-right">
                      {formatCurrency(row.amount)}
                    </TableCell>
                    <TableCell className="px-6 py-4 text-sm text-gray-600 text-right">
                      {row.days}
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      {getStatusBadge(row.days)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
