"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { ArrowLeft, Wrench, User, Clock, CheckCircle2, AlertCircle, Circle } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { useParams } from "next/navigation";

const PRIORITY_COLORS = {
  EMERGENCY: "bg-red-100 text-red-700 border-red-200",
  URGENT: "bg-orange-100 text-orange-700 border-orange-200",
  NORMAL: "bg-blue-100 text-blue-700 border-blue-200",
  SCHEDULED: "bg-slate-100 text-slate-600 border-slate-200",
} as const;

const STATUS_CONFIG = {
  REPORTED: { label: "Reported", icon: Circle, color: "text-yellow-500" },
  ASSIGNED: { label: "Assigned", icon: User, color: "text-blue-500" },
  IN_PROGRESS: { label: "In Progress", icon: Clock, color: "text-indigo-500" },
  ON_HOLD: { label: "On Hold", icon: AlertCircle, color: "text-slate-400" },
  COMPLETED: { label: "Completed", icon: CheckCircle2, color: "text-emerald-500" },
  CANCELLED: { label: "Cancelled", icon: AlertCircle, color: "text-red-400" },
} as const;

type WOStatus = keyof typeof STATUS_CONFIG;

function fmt(d: Date | string) {
  return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function WorkOrderDetailPage() {
  const params = useParams();
  const resortSlug = params.resortSlug as string;
  const id = params.id as string;

  const [statusForm, setStatusForm] = useState({ status: "" as WOStatus | "", notes: "", actualCost: "" });
  const [assignStaffId, setAssignStaffId] = useState("");

  const utils = api.useUtils();
  const { data: wo, isLoading } = api.maintenance.getWorkOrderById.useQuery({ id });
  const { data: staff = [] } = api.maintenance.getStaff.useQuery();

  const updateStatus = api.maintenance.updateStatus.useMutation({
    onSuccess: () => {
      utils.maintenance.getWorkOrderById.invalidate({ id });
      setStatusForm({ status: "", notes: "", actualCost: "" });
      toast.success("Status updated");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const assign = api.maintenance.assignWorkOrder.useMutation({
    onSuccess: () => {
      utils.maintenance.getWorkOrderById.invalidate({ id });
      setAssignStaffId("");
      toast.success("Assigned successfully");
    },
    onError: (e: any) => toast.error(e.message),
  });

  if (isLoading) return <div className="text-center py-16 text-slate-400">Loading…</div>;
  if (!wo) return <div className="text-center py-16 text-slate-400">Work order not found</div>;

  const priority = PRIORITY_COLORS[wo.priority as keyof typeof PRIORITY_COLORS];
  const statusCfg = STATUS_CONFIG[wo.status as WOStatus];
  const StatusIcon = statusCfg?.icon ?? Circle;
  const reportedName = wo.reportedBy?.user
    ? `${wo.reportedBy.user.firstName} ${wo.reportedBy.user.lastName}` : "—";
  const assignedName = wo.assignedTo?.user
    ? `${wo.assignedTo.user.firstName} ${wo.assignedTo.user.lastName}` : null;

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Back + header */}
      <div className="flex items-start gap-4">
        <Link href={`/${resortSlug}/maintenance/work-orders`}
          className="mt-1 flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
          <ArrowLeft className="h-4 w-4" /> Work Orders
        </Link>
      </div>

      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold border ${priority}`}>
              {wo.priority}
            </span>
            <span className={`inline-flex items-center gap-1 text-sm font-medium ${statusCfg?.color}`}>
              <StatusIcon className="h-4 w-4" />
              {statusCfg?.label ?? wo.status}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{wo.title}</h1>
          <p className="text-sm text-slate-500 mt-1">Work Order · {fmt(wo.createdAt)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Details */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-800">Details</h2>
            {wo.description && (
              <div>
                <p className="text-xs font-medium text-slate-500 mb-1">Description</p>
                <p className="text-sm text-slate-700 whitespace-pre-wrap">{wo.description}</p>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs font-medium text-slate-500">Category</p>
                <p className="text-slate-700 mt-0.5">{wo.category ?? "General"}</p>
              </div>
              {wo.room && (
                <div>
                  <p className="text-xs font-medium text-slate-500">Room</p>
                  <p className="text-slate-700 mt-0.5">
                    Room {wo.room.number} · {wo.room.roomType?.name}
                    {wo.room.building && ` · ${wo.room.building.name}`}
                  </p>
                </div>
              )}
              <div>
                <p className="text-xs font-medium text-slate-500">Reported By</p>
                <p className="text-slate-700 mt-0.5">{reportedName}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Assigned To</p>
                <p className="text-slate-700 mt-0.5">{assignedName ?? "Unassigned"}</p>
              </div>
              {wo.estimatedCost != null && (
                <div>
                  <p className="text-xs font-medium text-slate-500">Estimated Cost</p>
                  <p className="text-slate-700 mt-0.5">₹{Number(wo.estimatedCost).toLocaleString()}</p>
                </div>
              )}
              {wo.actualCost != null && (
                <div>
                  <p className="text-xs font-medium text-slate-500">Actual Cost</p>
                  <p className="text-emerald-700 font-semibold mt-0.5">₹{Number(wo.actualCost).toLocaleString()}</p>
                </div>
              )}
            </div>
            {wo.notes && (
              <div className="border-t border-slate-100 pt-4">
                <p className="text-xs font-medium text-slate-500 mb-1">Notes</p>
                <p className="text-sm text-slate-700 whitespace-pre-wrap">{wo.notes}</p>
              </div>
            )}
          </div>

          {/* Timeline */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-base font-semibold text-slate-800 mb-4">Timeline</h2>
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-full bg-yellow-100 flex items-center justify-center flex-shrink-0">
                  <Circle className="h-3.5 w-3.5 text-yellow-500" />
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-700">Reported</p>
                  <p className="text-xs text-slate-400">{fmt(wo.createdAt)}</p>
                </div>
              </div>
              {wo.assignedTo && (
                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                    <User className="h-3.5 w-3.5 text-blue-500" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-700">Assigned to {assignedName}</p>
                    <p className="text-xs text-slate-400">{fmt(wo.updatedAt)}</p>
                  </div>
                </div>
              )}
              {wo.completedAt && (
                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-700">Completed</p>
                    <p className="text-xs text-slate-400">{fmt(wo.completedAt)}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="space-y-4">
          {/* Update status */}
          {!["COMPLETED", "CANCELLED"].includes(wo.status) && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <h2 className="text-sm font-semibold text-slate-800">Update Status</h2>
              <div className="space-y-3">
                <Select
                  value={statusForm.status}
                  onValueChange={(v) => setStatusForm((f) => ({ ...f, status: v as WOStatus }))}
                >
                  <SelectTrigger><SelectValue placeholder="Select new status" /></SelectTrigger>
                  <SelectContent>
                    {(["ASSIGNED", "IN_PROGRESS", "ON_HOLD", "COMPLETED", "CANCELLED"] as WOStatus[]).map((s) => (
                      <SelectItem key={s} value={s}>{STATUS_CONFIG[s].label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Textarea
                  placeholder="Notes (optional)"
                  value={statusForm.notes}
                  onChange={(e) => setStatusForm((f) => ({ ...f, notes: e.target.value }))}
                  rows={2}
                />
                {statusForm.status === "COMPLETED" && (
                  <div className="space-y-1">
                    <Label className="text-xs">Actual Cost (₹)</Label>
                    <Input
                      type="number"
                      placeholder="0"
                      value={statusForm.actualCost}
                      onChange={(e) => setStatusForm((f) => ({ ...f, actualCost: e.target.value }))}
                    />
                  </div>
                )}
                <Button
                  className="w-full"
                  disabled={!statusForm.status || updateStatus.isPending}
                  onClick={() => updateStatus.mutate({
                    workOrderId: id,
                    status: statusForm.status as WOStatus,
                    notes: statusForm.notes || undefined,
                    actualCost: statusForm.actualCost ? Number(statusForm.actualCost) : undefined,
                  })}
                >
                  {updateStatus.isPending ? "Updating…" : "Update Status"}
                </Button>
              </div>
            </div>
          )}

          {/* Assign staff */}
          {!["COMPLETED", "CANCELLED"].includes(wo.status) && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-800">Assign Staff</h2>
              <Select value={assignStaffId || "none"} onValueChange={(v) => setAssignStaffId(v === "none" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Select staff member" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Choose staff…</SelectItem>
                  {(staff as any[]).map((s: any) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.user.firstName} {s.user.lastName} · {s.role.replace(/_/g, " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                className="w-full"
                disabled={!assignStaffId || assign.isPending}
                onClick={() => assign.mutate({ workOrderId: id, staffId: assignStaffId })}
              >
                {assign.isPending ? "Assigning…" : "Assign"}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
