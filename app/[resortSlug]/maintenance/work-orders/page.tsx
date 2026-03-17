"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Plus, Wrench, User, Calendar, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { useParams } from "next/navigation";

const PRIORITY_CONFIG = {
  EMERGENCY: { label: "Emergency", className: "bg-red-100 text-red-700 border-red-200" },
  URGENT: { label: "Urgent", className: "bg-orange-100 text-orange-700 border-orange-200" },
  NORMAL: { label: "Normal", className: "bg-blue-100 text-blue-700 border-blue-200" },
  SCHEDULED: { label: "Scheduled", className: "bg-slate-100 text-slate-600 border-slate-200" },
} as const;

const STATUS_CONFIG = {
  REPORTED: { label: "Reported", className: "bg-yellow-100 text-yellow-700" },
  ASSIGNED: { label: "Assigned", className: "bg-blue-100 text-blue-700" },
  IN_PROGRESS: { label: "In Progress", className: "bg-indigo-100 text-indigo-700" },
  ON_HOLD: { label: "On Hold", className: "bg-slate-100 text-slate-600" },
  COMPLETED: { label: "Completed", className: "bg-emerald-100 text-emerald-700" },
  CANCELLED: { label: "Cancelled", className: "bg-red-100 text-red-600" },
} as const;

type Priority = keyof typeof PRIORITY_CONFIG;
type WorkOrderStatus = keyof typeof STATUS_CONFIG;

const DEFAULT_FORM = { title: "", description: "", roomId: "", priority: "NORMAL" as Priority, category: "GENERAL" };

export default function WorkOrdersPage() {
  const params = useParams();
  const resortSlug = params.resortSlug as string;
  const [open, setOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<WorkOrderStatus | "ALL">("ALL");
  const [priorityFilter, setPriorityFilter] = useState<Priority | "ALL">("ALL");
  const [form, setForm] = useState({ ...DEFAULT_FORM });

  const utils = api.useUtils();
  const { data: workOrders = [], isLoading } = api.maintenance.listWorkOrders.useQuery({
    status: statusFilter !== "ALL" ? statusFilter : undefined,
    priority: priorityFilter !== "ALL" ? priorityFilter : undefined,
  });
  const { data: rooms = [] } = api.room.list.useQuery();

  const create = api.maintenance.createWorkOrder.useMutation({
    onSuccess: () => {
      utils.maintenance.listWorkOrders.invalidate();
      setOpen(false);
      setForm({ ...DEFAULT_FORM });
      toast.success("Work order created");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const statusTabs = ["ALL", "REPORTED", "ASSIGNED", "IN_PROGRESS", "ON_HOLD", "COMPLETED", "CANCELLED"] as const;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Work Orders</h1>
          <p className="text-sm text-slate-500 mt-1">Maintenance requests and repairs</p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4 mr-2" /> New Work Order
        </Button>
      </div>

      {/* Status tabs */}
      <div className="flex gap-1 flex-wrap">
        {statusTabs.map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              statusFilter === s
                ? "bg-indigo-600 text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {s === "ALL" ? "All" : STATUS_CONFIG[s as WorkOrderStatus]?.label ?? s}
          </button>
        ))}
      </div>

      {/* Priority filter */}
      <div className="flex gap-2 items-center">
        <span className="text-xs text-slate-500 font-medium">Priority:</span>
        {(["ALL", "EMERGENCY", "URGENT", "NORMAL", "SCHEDULED"] as const).map((p) => (
          <button
            key={p}
            onClick={() => setPriorityFilter(p)}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
              priorityFilter === p
                ? "bg-slate-900 text-white border-slate-900"
                : p === "ALL"
                ? "bg-white border-slate-200 text-slate-600"
                : PRIORITY_CONFIG[p as Priority]?.className ?? "bg-white border-slate-200 text-slate-600"
            }`}
          >
            {p === "ALL" ? "All" : PRIORITY_CONFIG[p as Priority]?.label}
          </button>
        ))}
      </div>

      {/* Work order list */}
      {isLoading ? (
        <div className="text-center py-16 text-slate-400">Loading…</div>
      ) : workOrders.length === 0 ? (
        <div className="text-center py-20 text-slate-400">
          <Wrench className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No work orders</p>
          <p className="text-sm mt-1">Create a work order to track maintenance tasks</p>
        </div>
      ) : (
        <div className="space-y-3">
          {workOrders.map((wo: any) => {
            const priority = PRIORITY_CONFIG[wo.priority as Priority];
            const status = STATUS_CONFIG[wo.status as WorkOrderStatus];
            const assignedName = wo.assignedTo?.user
              ? `${wo.assignedTo.user.firstName} ${wo.assignedTo.user.lastName}`
              : null;
            const reportedName = wo.reportedBy?.user
              ? `${wo.reportedBy.user.firstName} ${wo.reportedBy.user.lastName}`
              : null;

            return (
              <Link
                key={wo.id}
                href={`/${resortSlug}/maintenance/work-orders/${wo.id}`}
                className="block bg-white rounded-xl border border-slate-200 p-5 hover:border-indigo-200 hover:shadow-sm transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold border ${priority?.className}`}>
                        {priority?.label}
                      </span>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium ${status?.className}`}>
                        {status?.label}
                      </span>
                      {wo.category && wo.category !== "GENERAL" && (
                        <span className="text-xs text-slate-400">{wo.category}</span>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 truncate">{wo.title}</h3>
                    {wo.description && (
                      <p className="text-xs text-slate-500 mt-1 line-clamp-1">{wo.description}</p>
                    )}
                    <div className="flex items-center gap-4 mt-2 text-xs text-slate-400">
                      {wo.room && (
                        <span className="flex items-center gap-1">
                          <Wrench className="h-3 w-3" />
                          Room {wo.room.number}
                        </span>
                      )}
                      {reportedName && (
                        <span className="flex items-center gap-1">
                          <User className="h-3 w-3" />
                          {reportedName}
                        </span>
                      )}
                      {assignedName && (
                        <span className="flex items-center gap-1 text-indigo-500">
                          <User className="h-3 w-3" />
                          {assignedName}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {new Date(wo.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400 flex-shrink-0 mt-1" />
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Create dialog */}
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setForm({ ...DEFAULT_FORM }); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New Work Order</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Title *</Label>
              <Input
                placeholder="e.g. AC not working in Room 201"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea
                placeholder="Describe the issue in detail…"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                rows={3}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Priority</Label>
                <Select value={form.priority} onValueChange={(v) => setForm((f) => ({ ...f, priority: v as Priority }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(PRIORITY_CONFIG).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Input
                  placeholder="e.g. Electrical, Plumbing"
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Room (optional)</Label>
              <Select value={form.roomId || "none"} onValueChange={(v) => setForm((f) => ({ ...f, roomId: v === "none" ? "" : v }))}>
                <SelectTrigger><SelectValue placeholder="No specific room" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No specific room</SelectItem>
                  {(rooms as any[]).map((r: any) => (
                    <SelectItem key={r.id} value={r.id}>Room {r.number} — {r.roomType?.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              disabled={!form.title.trim() || create.isPending}
              onClick={() => create.mutate({
                title: form.title.trim(),
                description: form.description || undefined,
                roomId: form.roomId || undefined,
                priority: form.priority,
                category: form.category || "GENERAL",
              })}
            >
              {create.isPending ? "Creating…" : "Create Work Order"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
