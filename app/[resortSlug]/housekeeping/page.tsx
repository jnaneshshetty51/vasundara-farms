"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  CheckCircle, Circle, Clock, Loader2, XCircle, BedDouble,
  Zap, Plus, Camera, Wrench, AlertTriangle, Filter,
} from "lucide-react";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { format } from "date-fns";
import { type HousekeepingStatus } from "@prisma/client";

const STATUS_CONFIG: Record<HousekeepingStatus, {
  label: string; color: string; bg: string; icon: React.ElementType;
}> = {
  PENDING:    { label: "Pending",    color: "text-gray-600",   bg: "bg-gray-50 border-gray-200",   icon: Circle },
  ASSIGNED:   { label: "Assigned",   color: "text-blue-600",   bg: "bg-blue-50 border-blue-200",   icon: Clock },
  IN_PROGRESS:{ label: "In Progress",color: "text-yellow-600", bg: "bg-yellow-50 border-yellow-200",icon: Loader2 },
  INSPECTING: { label: "Inspecting", color: "text-purple-600", bg: "bg-purple-50 border-purple-200",icon: Clock },
  COMPLETED:  { label: "Completed",  color: "text-green-600",  bg: "bg-green-50 border-green-200",  icon: CheckCircle },
  REJECTED:   { label: "Rejected",   color: "text-red-600",    bg: "bg-red-50 border-red-200",      icon: XCircle },
  SKIPPED:    { label: "Skipped",    color: "text-orange-600", bg: "bg-orange-50 border-orange-200",icon: XCircle },
};

const TASK_TYPE_LABELS: Record<string, string> = {
  CHECKOUT_CLEAN:   "Checkout",
  STAYOVER_CLEAN:   "Stayover",
  DEEP_CLEAN:       "Deep Clean",
  INSPECTION:       "Inspection",
  TURNDOWN:         "Turndown",
  SPECIAL_REQUEST:  "Special",
  MAINTENANCE_CLEAN:"Maint Clean",
};

const PRIORITY_COLORS: Record<string, string> = {
  HIGH:   "bg-red-100 text-red-700",
  NORMAL: "bg-slate-100 text-slate-600",
  LOW:    "bg-green-100 text-green-700",
};

const KANBAN_COLUMNS: HousekeepingStatus[] = [
  "PENDING", "ASSIGNED", "IN_PROGRESS", "INSPECTING", "COMPLETED",
];

const NEXT_STATUS: Partial<Record<HousekeepingStatus, HousekeepingStatus>> = {
  PENDING:   "IN_PROGRESS",
  ASSIGNED:  "IN_PROGRESS",
  IN_PROGRESS: "INSPECTING",
};

export default function HousekeepingPage() {
  const today = new Date();
  const [zoneFilter, setZoneFilter] = useState("ALL");
  const [maintDialog, setMaintDialog] = useState<string | null>(null);
  const [maintForm, setMaintForm] = useState({ title: "", description: "", priority: "NORMAL" });

  const { data: summary } = api.housekeeping.getDailySummary.useQuery({ date: today });
  const { data: _tasks, refetch } = api.housekeeping.getTasks.useQuery({
    date: today,
    zone: zoneFilter === "ALL" ? undefined : zoneFilter,
  });
  const { data: staff = [] } = api.housekeeping.getStaff.useQuery();
  const { data: zones = [] } = api.housekeeping.getZones.useQuery();

  const tasks = (_tasks ?? []) as any[];

  const updateStatus = api.housekeeping.updateStatus.useMutation({
    onSuccess: () => { toast.success("Task updated"); void refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const assignTask = api.housekeeping.assignTask.useMutation({
    onSuccess: () => { toast.success("Task assigned"); void refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const autoAssign = api.housekeeping.autoAssignByZone.useMutation({
    onSuccess: (data) => {
      toast.success(`Auto-assigned ${data.assigned} task${data.assigned !== 1 ? "s" : ""}`);
      void refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const createMaintenance = api.housekeeping.createMaintenanceRequest.useMutation({
    onSuccess: () => {
      toast.success("Maintenance request created");
      setMaintDialog(null);
      setMaintForm({ title: "", description: "", priority: "NORMAL" });
    },
    onError: (e) => toast.error(e.message),
  });

  const tasksByStatus = KANBAN_COLUMNS.reduce((acc, status) => {
    acc[status] = tasks.filter((t: any) => t.status === status);
    return acc;
  }, {} as Record<HousekeepingStatus, any[]>);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Housekeeping Board</h2>
          <p className="text-sm text-gray-500 mt-0.5">{format(today, "EEEE, dd MMMM yyyy")}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {zones.length > 0 && (
            <Select value={zoneFilter} onValueChange={setZoneFilter}>
              <SelectTrigger className="w-36 h-9">
                <Filter className="h-3.5 w-3.5 mr-1" />
                <SelectValue placeholder="Zone" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Zones</SelectItem>
                {zones.map((z) => <SelectItem key={z} value={z}>{z}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 h-9"
            onClick={() => autoAssign.mutate({
              date: today,
              zone: zoneFilter === "ALL" ? undefined : zoneFilter,
            })}
            disabled={autoAssign.isPending}
          >
            <Zap className="h-3.5 w-3.5" />
            {autoAssign.isPending ? "Assigning…" : "Auto-Assign"}
          </Button>
        </div>
      </div>

      {/* Stats row */}
      {summary && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-7">
          {[
            { label: "Total",       value: summary.total,       color: "text-gray-900" },
            { label: "Pending",     value: summary.pending,     color: "text-gray-500" },
            { label: "Assigned",    value: summary.assigned,    color: "text-blue-600" },
            { label: "In Progress", value: summary.inProgress,  color: "text-yellow-600" },
            { label: "Inspecting",  value: summary.inspecting,  color: "text-purple-600" },
            { label: "Done",        value: summary.completed,   color: "text-green-600" },
            { label: "Rejected",    value: summary.rejected,    color: "text-red-600" },
          ].map(({ label, value, color }) => (
            <Card key={label} className="border-slate-100">
              <CardContent className="pt-2.5 pb-2.5 text-center">
                <p className={`text-2xl font-bold ${color}`}>{value}</p>
                <p className="text-[11px] text-gray-400">{label}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Room status summary */}
      {summary?.roomStatus && (
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full font-medium">
            {summary.roomStatus.available} Available
          </span>
          <span className="px-3 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded-full font-medium">
            {summary.roomStatus.dirty} Dirty
          </span>
          <span className="px-3 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-full font-medium">
            {summary.roomStatus.cleaning} Cleaning
          </span>
          <span className="px-3 py-1 bg-purple-50 text-purple-700 border border-purple-200 rounded-full font-medium">
            {summary.roomStatus.inspecting} Inspecting
          </span>
          {summary.roomStatus.outOfOrder > 0 && (
            <span className="px-3 py-1 bg-red-50 text-red-700 border border-red-200 rounded-full font-medium">
              {summary.roomStatus.outOfOrder} OOO
            </span>
          )}
        </div>
      )}

      {/* Kanban board */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-5 overflow-x-auto">
        {KANBAN_COLUMNS.map((status) => {
          const config = STATUS_CONFIG[status];
          const columnTasks = tasksByStatus[status] ?? [];
          const Icon = config.icon;

          return (
            <div key={status} className="min-w-[200px]">
              <div className={`flex items-center gap-2 px-3 py-2 rounded-t-lg border border-b-0 ${config.bg}`}>
                <Icon className={`h-4 w-4 ${config.color}`} />
                <span className={`text-sm font-semibold ${config.color}`}>{config.label}</span>
                <span className={`ml-auto text-xs font-medium px-1.5 py-0.5 rounded-full bg-white/60 ${config.color}`}>
                  {columnTasks.length}
                </span>
              </div>

              <div className={`border rounded-b-lg rounded-tr-lg min-h-[300px] p-2 space-y-2 ${config.bg}`}>
                {columnTasks.length === 0 ? (
                  <div className="py-8 text-center">
                    <BedDouble className={`h-8 w-8 mx-auto mb-2 opacity-30 ${config.color}`} />
                    <p className="text-xs text-gray-400">No tasks</p>
                  </div>
                ) : (
                  columnTasks.map((task: any) => (
                    <div
                      key={task.id}
                      className={`bg-white rounded-lg border p-3 shadow-sm space-y-2
                        ${task.priority === "HIGH" ? "border-red-300 ring-1 ring-red-200" : "border-gray-200"}`}
                    >
                      {/* Room info */}
                      <div className="flex items-start justify-between gap-1">
                        <div>
                          <p className="font-bold text-gray-900 text-sm">
                            Room #{task.room.number}
                          </p>
                          <p className="text-xs text-gray-400">
                            {task.room.building?.name} · {task.room.roomType.name}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-0.5">
                          <span className="text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded shrink-0">
                            {TASK_TYPE_LABELS[task.type] ?? task.type}
                          </span>
                          {task.priority !== "NORMAL" && (
                            <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${PRIORITY_COLORS[task.priority]}`}>
                              {task.priority}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Assignee */}
                      {task.assignedTo ? (
                        <p className="text-xs text-blue-600 font-medium">
                          {task.assignedTo.user.firstName} {task.assignedTo.user.lastName}
                        </p>
                      ) : (
                        staff.length > 0 && status === "PENDING" && (
                          <Select onValueChange={(staffId) => assignTask.mutate({ taskId: task.id, staffId })}>
                            <SelectTrigger className="h-7 text-xs">
                              <SelectValue placeholder="Assign to…" />
                            </SelectTrigger>
                            <SelectContent>
                              {staff.map((s: any) => (
                                <SelectItem key={s.id} value={s.id} className="text-xs">
                                  {s.user.firstName} {s.user.lastName}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )
                      )}

                      {task.notes && (
                        <p className="text-xs text-gray-500 italic truncate">{task.notes}</p>
                      )}

                      {/* Photo indicator */}
                      {task.photoUrls?.length > 0 && (
                        <div className="flex items-center gap-1 text-xs text-slate-500">
                          <Camera className="h-3 w-3" />
                          {task.photoUrls.length} photo{task.photoUrls.length > 1 ? "s" : ""}
                        </div>
                      )}

                      {/* Actions */}
                      <div className="flex gap-1.5">
                        {NEXT_STATUS[status] && (
                          <Button
                            size="sm" variant="outline" className="flex-1 h-7 text-xs"
                            onClick={() => updateStatus.mutate({
                              taskId: task.id,
                              status: NEXT_STATUS[status]!,
                              ...(NEXT_STATUS[status] === "IN_PROGRESS" && { startedAt: new Date() }),
                            })}
                            disabled={updateStatus.isPending}
                          >
                            Start
                          </Button>
                        )}
                        {status === "INSPECTING" && (
                          <>
                            <Button
                              size="sm"
                              className="flex-1 h-7 text-xs bg-green-600 hover:bg-green-700"
                              onClick={() => updateStatus.mutate({ taskId: task.id, status: "COMPLETED", completedAt: new Date() })}
                              disabled={updateStatus.isPending}
                            >Pass</Button>
                            <Button
                              size="sm" variant="destructive" className="flex-1 h-7 text-xs"
                              onClick={() => updateStatus.mutate({ taskId: task.id, status: "REJECTED" })}
                              disabled={updateStatus.isPending}
                            >Fail</Button>
                          </>
                        )}
                        {(status === "IN_PROGRESS" || status === "ASSIGNED") && (
                          <Button
                            size="sm" variant="ghost" className="h-7 w-7 p-0 text-orange-500"
                            title="Raise maintenance request"
                            onClick={() => setMaintDialog(task.id)}
                          >
                            <Wrench className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Maintenance Dialog */}
      <Dialog open={!!maintDialog} onOpenChange={(o) => !o && setMaintDialog(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wrench className="h-5 w-5 text-orange-500" /> Create Maintenance Request
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Title *</Label>
              <Input placeholder="e.g. Leaking tap in bathroom" value={maintForm.title}
                onChange={(e) => setMaintForm((f) => ({ ...f, title: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Description</Label>
              <Textarea placeholder="Describe the issue…" rows={3} value={maintForm.description}
                onChange={(e) => setMaintForm((f) => ({ ...f, description: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Priority</Label>
              <Select value={maintForm.priority} onValueChange={(v) => setMaintForm((f) => ({ ...f, priority: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="EMERGENCY">Emergency</SelectItem>
                  <SelectItem value="URGENT">Urgent</SelectItem>
                  <SelectItem value="NORMAL">Normal</SelectItem>
                  <SelectItem value="SCHEDULED">Scheduled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMaintDialog(null)}>Cancel</Button>
            <Button
              className="bg-orange-500 hover:bg-orange-600"
              disabled={!maintForm.title.trim() || createMaintenance.isPending}
              onClick={() => maintDialog && createMaintenance.mutate({
                taskId: maintDialog,
                title: maintForm.title,
                description: maintForm.description || undefined,
                priority: maintForm.priority as any,
              })}
            >
              {createMaintenance.isPending ? "Creating…" : "Create Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
