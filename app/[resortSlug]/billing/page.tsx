"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format } from "date-fns";
import { Search, Moon, Play, RotateCcw, CheckCircle, XCircle, Clock } from "lucide-react";

// ─── Night Audit Panel ────────────────────────────────────────
function NightAuditPanel() {
  const today = new Date();
  const { data: status, refetch } = api.nightAudit.getStatus.useQuery({ date: today });
  const { data: _history } = api.nightAudit.getHistory.useQuery({ limit: 10 });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const history = (_history ?? []) as any[];

  const runAudit = api.nightAudit.runAudit.useMutation({
    onSuccess: (result) => {
      toast.success(
        `Night audit completed! ${result.roomChargesPosted} room charges posted, ${result.noShows} no-shows marked.`
      );
      void refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const rollbackAudit = api.nightAudit.rollbackAudit.useMutation({
    onSuccess: () => { toast.success("Audit rolled back"); void refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const auditLog = status?.auditLog as any;
  const canRun = status?.preflightChecks.canRun;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Moon className="h-4 w-4" />
            Night Audit — {format(today, "dd MMMM yyyy")}
          </CardTitle>
          <CardDescription>
            The night audit posts room charges, marks no-shows, and generates housekeeping tasks for tomorrow.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Preflight checks */}
          {status && (
            <div className="rounded-lg border border-gray-200 divide-y">
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-sm text-gray-600">Checked-in guests</span>
                <span className="font-semibold text-gray-900">{status.preflightChecks.checkedInGuests}</span>
              </div>
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-sm text-gray-600">Unsettled folios</span>
                <span className={`font-semibold ${status.preflightChecks.unsettledFolios > 0 ? "text-orange-600" : "text-green-600"}`}>
                  {status.preflightChecks.unsettledFolios}
                  {status.preflightChecks.unsettledFolios > 0 && " ⚠️"}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-sm text-gray-600">Audit status</span>
                <span>
                  {!auditLog && <Badge variant="secondary">Not run</Badge>}
                  {auditLog?.status === "IN_PROGRESS" && <Badge className="bg-yellow-100 text-yellow-700">In Progress</Badge>}
                  {auditLog?.status === "COMPLETED" && <Badge className="bg-green-100 text-green-700">Completed</Badge>}
                  {auditLog?.status === "FAILED" && <Badge variant="destructive">Failed</Badge>}
                  {auditLog?.status === "ROLLED_BACK" && <Badge variant="outline">Rolled Back</Badge>}
                </span>
              </div>
            </div>
          )}

          {/* Results if completed */}
          {auditLog?.status === "COMPLETED" && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Room Charges", value: auditLog.roomChargesPosted ?? 0 },
                { label: "No-Shows Marked", value: auditLog.noShows ?? 0 },
                { label: "Occupancy %", value: `${Number(auditLog.occupancyRate ?? 0).toFixed(1)}%` },
                { label: "RevPAR", value: `₹${Number(auditLog.revPAR ?? 0).toLocaleString("en-IN")}` },
                { label: "Room Revenue", value: `₹${Number(auditLog.roomRevenue ?? 0).toLocaleString("en-IN")}` },
                { label: "F&B Revenue", value: `₹${Number(auditLog.fbRevenue ?? 0).toLocaleString("en-IN")}` },
                { label: "Total Revenue", value: `₹${Number(auditLog.totalRevenue ?? 0).toLocaleString("en-IN")}` },
                { label: "ADR", value: `₹${Number(auditLog.adr ?? 0).toLocaleString("en-IN")}` },
              ].map(({ label, value }) => (
                <div key={label}>
                  <p className="text-xs text-green-600">{label}</p>
                  <p className="font-semibold text-green-900">{value}</p>
                </div>
              ))}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3">
            {canRun && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button className="bg-indigo-600 hover:bg-indigo-700">
                    <Play className="h-4 w-4 mr-2" />
                    Run Night Audit
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Run Night Audit for {format(today, "dd MMM yyyy")}?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will post room charges for all checked-in guests, mark no-shows, generate tomorrow&apos;s housekeeping tasks, and calculate revenue KPIs. This action can be rolled back if needed.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      className="bg-indigo-600 hover:bg-indigo-700"
                      onClick={() => runAudit.mutate({ businessDate: today })}
                    >
                      {runAudit.isPending ? "Running..." : "Run Audit"}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
            {auditLog?.status === "COMPLETED" && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" className="text-red-600 border-red-200 hover:bg-red-50">
                    <RotateCcw className="h-4 w-4 mr-2" />
                    Rollback Audit
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Rollback Night Audit?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will delete all room charges posted during tonight&apos;s audit. You can then re-run the audit if needed.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      className="bg-red-600 hover:bg-red-700"
                      onClick={() => rollbackAudit.mutate({ auditLogId: auditLog.id })}
                    >
                      Rollback
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Audit history */}
      {history.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Audit History</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1">
              {history.map((log: any) => (
                <div key={log.id} className="flex items-center justify-between py-2.5 border-b last:border-0">
                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      {format(new Date(log.businessDate), "dd MMM yyyy")}
                    </p>
                    <p className="text-xs text-gray-400">
                      {log.runBy ? `Run by ${log.runBy}` : ""}
                      {log.completedAt && ` · ${format(new Date(log.completedAt), "hh:mm a")}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-sm">
                    <span className="text-gray-600">
                      ₹{Number(log.totalRevenue ?? 0).toLocaleString("en-IN")}
                    </span>
                    <span className="text-gray-400">
                      {Number(log.occupancyRate ?? 0).toFixed(0)}% occ.
                    </span>
                    {log.status === "COMPLETED" && <CheckCircle className="h-4 w-4 text-green-500" />}
                    {log.status === "FAILED" && <XCircle className="h-4 w-4 text-red-500" />}
                    {log.status === "ROLLED_BACK" && <RotateCcw className="h-4 w-4 text-orange-500" />}
                    {log.status === "IN_PROGRESS" && <Clock className="h-4 w-4 text-yellow-500 animate-spin" />}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function BillingPage() {
  const params = useParams();
  const resortSlug = params.resortSlug as string;
  const [search, setSearch] = useState("");

  const { data } = api.reservation.list.useQuery({
    status: "CHECKED_IN",
    limit: 50,
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const reservations = (data?.reservations ?? []) as any[];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Billing</h2>
        <p className="text-sm text-gray-500 mt-1">Folio management and night audit</p>
      </div>

      <Tabs defaultValue="folios">
        <TabsList>
          <TabsTrigger value="folios">Open Folios</TabsTrigger>
          <TabsTrigger value="night-audit">Night Audit</TabsTrigger>
        </TabsList>

        <TabsContent value="folios" className="mt-4 space-y-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search reservations..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">In-House Folios</CardTitle>
              <CardDescription>Open folios for currently checked-in guests</CardDescription>
            </CardHeader>
            <CardContent>
              {reservations.length === 0 ? (
                <p className="text-center text-gray-400 py-8 text-sm">No in-house guests with open folios</p>
              ) : (
                <div className="space-y-2">
                  {reservations
                    .filter((r: any) =>
                      search
                        ? `${r.guest.firstName} ${r.guest.lastName} ${r.confirmationNo}`
                            .toLowerCase()
                            .includes(search.toLowerCase())
                        : true
                    )
                    .map((res: any) => {
                      const firstRoom = res.reservationRooms[0];
                      return (
                        <Link
                          key={res.id}
                          href={`/${resortSlug}/reservations/${res.id}`}
                          className="flex items-center justify-between py-3 px-4 rounded-lg border hover:bg-gray-50 transition-colors"
                        >
                          <div>
                            <p className="font-medium text-gray-900 text-sm">
                              {res.guest.firstName} {res.guest.lastName}
                            </p>
                            <p className="text-xs text-gray-400">
                              {firstRoom?.room ? `Room #${firstRoom.room.number}` : "No room"} ·{" "}
                              {firstRoom ? format(new Date(firstRoom.checkOutDate), "Out dd MMM") : ""}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-gray-900">
                              ₹{Number(res.totalAmount).toLocaleString("en-IN")}
                            </p>
                            <p className="text-xs font-mono text-indigo-600">{res.confirmationNo}</p>
                          </div>
                        </Link>
                      );
                    })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="night-audit" className="mt-4">
          <NightAuditPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
