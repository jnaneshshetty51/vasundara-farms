"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Moon,
  AlertTriangle,
  RefreshCw,
  DollarSign,
  Percent,
  BedDouble,
} from "lucide-react";

interface NightAuditLog {
  id: string;
  businessDate: string | Date;
  status: "COMPLETED" | "FAILED" | "IN_PROGRESS" | "ROLLED_BACK";
  roomChargesPosted?: number | null;
  taxesPosted?: number | null;
  totalRoomRevenue?: number | null;
  totalFBRevenue?: number | null;
  totalOtherRevenue?: number | null;
  occupancyPercent?: number | null;
  adr?: number | null;
  revPAR?: number | null;
  createdAt?: string | Date | null;
  completedAt?: string | Date | null;
}

interface AuditStatus {
  status?: string;
  businessDate?: string | Date | null;
  lastAudit?: NightAuditLog | null;
}

function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return "—";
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

function formatDateTime(date: string | Date | null | undefined): string {
  if (!date) return "—";
  return new Date(date).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatPercent(value: number | null | undefined): string {
  if (value == null) return "—";
  return `${value.toFixed(1)}%`;
}

function getStatusBadge(status: string) {
  switch (status) {
    case "COMPLETED":
      return <Badge className="bg-green-100 text-green-800 border-green-200">Completed</Badge>;
    case "FAILED":
      return <Badge className="bg-red-100 text-red-800 border-red-200">Failed</Badge>;
    case "IN_PROGRESS":
      return <Badge className="bg-blue-100 text-blue-800 border-blue-200">In Progress</Badge>;
    case "ROLLED_BACK":
      return <Badge className="bg-orange-100 text-orange-800 border-orange-200">Rolled Back</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

function RollbackDialog({
  auditId,
  businessDate,
  onRollback,
  isPending,
}: {
  auditId: string;
  businessDate: string | Date;
  onRollback: (auditId: string) => void;
  isPending: boolean;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="text-orange-600 border-orange-300 hover:bg-orange-50"
          disabled={isPending}
        >
          Rollback
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-orange-500" />
            Rollback Night Audit
          </AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to roll back the night audit for{" "}
            <strong>{formatDate(businessDate)}</strong>? This action will reverse
            all room charges and postings made during this audit and cannot be
            easily undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => onRollback(auditId)}
            className="bg-orange-600 hover:bg-orange-700 text-white"
          >
            Yes, Rollback Audit
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export default function NightAuditPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();
  const [rollbackPendingId, setRollbackPendingId] = useState<string | null>(null);

  const {
    data: auditStatus,
    isLoading: statusLoading,
    refetch: refetchStatus,
  } = api.nightAudit.getStatus.useQuery({}, {
    refetchInterval: 10000,
  });

  const {
    data: historyData,
    isLoading: historyLoading,
    refetch: refetchHistory,
  } = api.nightAudit.getHistory.useQuery({ limit: 20 });

  const runAudit = api.nightAudit.runAudit.useMutation({
    onSuccess: () => {
      toast.success("Night audit started successfully");
      void refetchStatus();
      void refetchHistory();
    },
    onError: (err) => {
      toast.error(`Failed to run audit: ${err.message}`);
    },
  });

  const rollbackAudit = api.nightAudit.rollbackAudit.useMutation({
    onSuccess: () => {
      toast.success("Audit rolled back successfully");
      setRollbackPendingId(null);
      void refetchStatus();
      void refetchHistory();
    },
    onError: (err) => {
      toast.error(`Rollback failed: ${err.message}`);
      setRollbackPendingId(null);
    },
  });

  function handleRollback(auditId: string) {
    setRollbackPendingId(auditId);
    rollbackAudit.mutate({ auditLogId: auditId });
  }

  const status = auditStatus as AuditStatus | undefined;
  const history = (historyData as NightAuditLog[] | undefined) ?? [];

  const isAuditInProgress = status?.status === "IN_PROGRESS" || runAudit.isPending;

  const lastCompleted = history.find((h) => h.status === "COMPLETED");

  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Page Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-100">
          <Moon className="h-5 w-5 text-indigo-600" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Night Audit</h1>
          <p className="mt-0.5 text-sm text-gray-500">
            End-of-day audit control panel
          </p>
        </div>
      </div>

      {/* Status Header Card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-8">
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Business Date
                </p>
                {statusLoading ? (
                  <Skeleton className="mt-1 h-7 w-32" />
                ) : (
                  <p className="mt-1 text-xl font-semibold text-gray-900">
                    {formatDate(status?.businessDate)}
                  </p>
                )}
              </div>

              <div className="hidden sm:block h-10 w-px bg-gray-200" />

              <div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Last Audit Status
                </p>
                {statusLoading ? (
                  <Skeleton className="mt-1 h-6 w-24 rounded-full" />
                ) : status?.lastAudit ? (
                  <div className="mt-1">
                    {getStatusBadge(status.lastAudit.status)}
                  </div>
                ) : (
                  <p className="mt-1 text-sm text-gray-400">No audits run yet</p>
                )}
              </div>

              <div className="hidden sm:block h-10 w-px bg-gray-200" />

              <div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Last Audit Time
                </p>
                {statusLoading ? (
                  <Skeleton className="mt-1 h-5 w-40" />
                ) : (
                  <p className="mt-1 text-sm text-gray-700">
                    {formatDateTime(status?.lastAudit?.completedAt ?? status?.lastAudit?.createdAt)}
                  </p>
                )}
              </div>
            </div>

            {/* Run Audit Button */}
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 text-sm font-medium"
                  disabled={isAuditInProgress}
                >
                  {runAudit.isPending ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <Moon className="h-4 w-4" />
                  )}
                  {runAudit.isPending ? "Running Audit..." : "Run Night Audit"}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle className="flex items-center gap-2">
                    <Moon className="h-5 w-5 text-indigo-600" />
                    Run Night Audit
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    This will post room charges, taxes, and other fees for all
                    in-house guests for the business date{" "}
                    <strong>{formatDate(status?.businessDate)}</strong>. This
                    process may take a few minutes to complete. Do you want to
                    proceed?
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => runAudit.mutate({ businessDate: new Date() })}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    Yes, Run Audit
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </CardContent>
      </Card>

      {/* KPI Cards from Last Completed Audit */}
      {lastCompleted && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100">
                  <BedDouble className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Rooms Charged</p>
                  <p className="text-xl font-semibold text-gray-900">
                    {lastCompleted.roomChargesPosted ?? "—"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100">
                  <DollarSign className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Room Revenue</p>
                  <p className="text-xl font-semibold text-gray-900">
                    {formatCurrency(lastCompleted.totalRoomRevenue)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-100">
                  <Percent className="h-5 w-5 text-indigo-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Occupancy %</p>
                  <p className="text-xl font-semibold text-gray-900">
                    {formatPercent(lastCompleted.occupancyPercent)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-100">
                  <DollarSign className="h-5 w-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">ADR</p>
                  <p className="text-xl font-semibold text-gray-900">
                    {formatCurrency(lastCompleted.adr)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Audit History Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold text-gray-900">
            Audit History
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Business Date
                </TableHead>
                <TableHead className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </TableHead>
                <TableHead className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider text-right">
                  Room Charges Posted
                </TableHead>
                <TableHead className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider text-right">
                  Tax Posted
                </TableHead>
                <TableHead className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Started At
                </TableHead>
                <TableHead className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Completed At
                </TableHead>
                <TableHead className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {historyLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 7 }).map((__, j) => (
                      <TableCell key={j} className="px-6 py-4">
                        <Skeleton className="h-4 w-full max-w-[100px]" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : history.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="px-6 py-12 text-center text-sm text-gray-500"
                  >
                    No audit history found. Run your first night audit to get started.
                  </TableCell>
                </TableRow>
              ) : (
                history.map((audit) => (
                  <TableRow
                    key={audit.id}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    <TableCell className="px-6 py-4 text-sm font-medium text-gray-900">
                      {formatDate(audit.businessDate)}
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      {getStatusBadge(audit.status)}
                    </TableCell>
                    <TableCell className="px-6 py-4 text-sm text-gray-600 text-right">
                      {audit.roomChargesPosted ?? "—"}
                    </TableCell>
                    <TableCell className="px-6 py-4 text-sm text-gray-600 text-right">
                      {audit.taxesPosted != null ? formatCurrency(audit.taxesPosted) : "—"}
                    </TableCell>
                    <TableCell className="px-6 py-4 text-sm text-gray-600">
                      {formatDateTime(audit.createdAt)}
                    </TableCell>
                    <TableCell className="px-6 py-4 text-sm text-gray-600">
                      {formatDateTime(audit.completedAt)}
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      {audit.status === "COMPLETED" && (
                        <RollbackDialog
                          auditId={audit.id}
                          businessDate={audit.businessDate}
                          onRollback={handleRollback}
                          isPending={
                            rollbackAudit.isPending &&
                            rollbackPendingId === audit.id
                          }
                        />
                      )}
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
