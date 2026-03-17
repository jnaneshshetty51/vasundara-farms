"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Wrench, AlertTriangle, Clock, CheckCircle } from "lucide-react";
import { format } from "date-fns";
import { type WorkOrderPriority, type WorkOrderStatus } from "@prisma/client";

const PRIORITY_CONFIG: Record<WorkOrderPriority, { label: string; color: string; bg: string }> = {
  EMERGENCY: { label: "Emergency", color: "text-red-700", bg: "bg-red-100" },
  URGENT: { label: "Urgent", color: "text-orange-700", bg: "bg-orange-100" },
  NORMAL: { label: "Normal", color: "text-blue-700", bg: "bg-blue-100" },
  SCHEDULED: { label: "Scheduled", color: "text-gray-700", bg: "bg-gray-100" },
};

const STATUS_CONFIG: Record<WorkOrderStatus, { label: string; color: string }> = {
  REPORTED: { label: "Reported", color: "text-gray-600" },
  ASSIGNED: { label: "Assigned", color: "text-blue-600" },
  IN_PROGRESS: { label: "In Progress", color: "text-yellow-600" },
  ON_HOLD: { label: "On Hold", color: "text-orange-600" },
  COMPLETED: { label: "Completed", color: "text-green-600" },
  CANCELLED: { label: "Cancelled", color: "text-gray-400" },
};

function NewWorkOrderDialog({ refetch }: { refetch: () => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<WorkOrderPriority>("NORMAL");
  const [roomId, setRoomId] = useState("");

  const { data: rooms } = api.room.list.useQuery();

  const createWO = api.maintenance.createWorkOrder.useMutation({
    onSuccess: () => {
      toast.success("Work order created");
      setOpen(false);
      setTitle("");
      setDescription("");
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-indigo-600 hover:bg-indigo-700">
          <Plus className="h-4 w-4 mr-2" />
          New Work Order
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Create Work Order</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div>
            <Label>Title *</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. AC not working in Room 101"
              className="mt-1"
            />
          </div>
          <div>
            <Label>Description</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Details about the issue..."
              rows={3}
              className="mt-1"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as WorkOrderPriority)}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="EMERGENCY">🔴 Emergency</SelectItem>
                  <SelectItem value="URGENT">🟠 Urgent</SelectItem>
                  <SelectItem value="NORMAL">🔵 Normal</SelectItem>
                  <SelectItem value="SCHEDULED">⚪ Scheduled</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Room (optional)</Label>
              <Select value={roomId} onValueChange={setRoomId}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">No specific room</SelectItem>
                  {rooms?.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      #{r.number} — {r.roomType.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              className="bg-indigo-600 hover:bg-indigo-700"
              onClick={() => {
                if (!title.trim()) { toast.error("Title is required"); return; }
                createWO.mutate({ title, description: description || undefined, priority, roomId: roomId || undefined });
              }}
              disabled={createWO.isPending}
            >
              {createWO.isPending ? "Creating..." : "Create"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function MaintenancePage() {
  const [statusFilter, setStatusFilter] = useState<WorkOrderStatus | "ALL">("ALL");
  const [priorityFilter, setPriorityFilter] = useState<WorkOrderPriority | "ALL">("ALL");

  const { data: stats } = api.maintenance.getDashboardStats.useQuery();
  const { data: workOrders, refetch } = api.maintenance.listWorkOrders.useQuery({
    status: statusFilter !== "ALL" ? statusFilter : undefined,
    priority: priorityFilter !== "ALL" ? priorityFilter : undefined,
  });

  const updateStatus = api.maintenance.updateStatus.useMutation({
    onSuccess: () => { toast.success("Work order updated"); void refetch(); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Maintenance</h2>
          <p className="text-sm text-gray-500 mt-1">Work orders and asset management</p>
        </div>
        <NewWorkOrderDialog refetch={() => void refetch()} />
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { label: "Emergency", value: stats.emergency, color: "text-red-600", icon: AlertTriangle },
            { label: "Urgent", value: stats.urgent, color: "text-orange-600", icon: Wrench },
            { label: "Open", value: stats.open, color: "text-blue-600", icon: Clock },
            { label: "Completed", value: stats.completed, color: "text-green-600", icon: CheckCircle },
          ].map(({ label, value, color, icon: Icon }) => (
            <Card key={label}>
              <CardContent className="pt-4 pb-4 flex items-center gap-3">
                <Icon className={`h-6 w-6 ${color}`} />
                <div>
                  <p className={`text-2xl font-bold ${color}`}>{value}</p>
                  <p className="text-xs text-gray-400">{label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3">
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as WorkOrderStatus | "ALL")}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            {Object.entries(STATUS_CONFIG).map(([s, c]) => (
              <SelectItem key={s} value={s}>{c.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={(v) => setPriorityFilter(v as WorkOrderPriority | "ALL")}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Priorities</SelectItem>
            {Object.entries(PRIORITY_CONFIG).map(([p, c]) => (
              <SelectItem key={p} value={p}>{c.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Work orders list */}
      <div className="space-y-3">
        {workOrders?.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Wrench className="h-12 w-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No work orders found</p>
            </CardContent>
          </Card>
        ) : (
          workOrders?.map((wo) => {
            const priorityCfg = PRIORITY_CONFIG[wo.priority];
            const statusCfg = STATUS_CONFIG[wo.status];
            const isOpen = !["COMPLETED", "CANCELLED"].includes(wo.status);

            return (
              <Card key={wo.id} className="border-l-4" style={{
                borderLeftColor:
                  wo.priority === "EMERGENCY" ? "#dc2626" :
                  wo.priority === "URGENT" ? "#ea580c" :
                  wo.priority === "NORMAL" ? "#2563eb" : "#9ca3af",
              }}>
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-gray-900">{wo.title}</p>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${priorityCfg.bg} ${priorityCfg.color}`}>
                          {priorityCfg.label}
                        </span>
                        <span className={`text-xs font-medium ${statusCfg.color}`}>
                          {statusCfg.label}
                        </span>
                      </div>
                      {wo.description && (
                        <p className="text-sm text-gray-500 mt-1">{wo.description}</p>
                      )}
                      <div className="flex items-center gap-4 mt-2 text-xs text-gray-400 flex-wrap">
                        {wo.room && <span>Room #{wo.room.number} · {wo.room.roomType.name}</span>}
                        {wo.assignedTo && (
                          <span>Assigned: {wo.assignedTo.user.firstName} {wo.assignedTo.user.lastName}</span>
                        )}
                        <span>Reported: {format(new Date(wo.createdAt), "dd MMM yyyy")}</span>
                        {wo.completedAt && (
                          <span>Completed: {format(new Date(wo.completedAt), "dd MMM yyyy")}</span>
                        )}
                      </div>
                    </div>

                    {isOpen && (
                      <div className="flex gap-2 shrink-0">
                        {wo.status === "REPORTED" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs h-8"
                            onClick={() => updateStatus.mutate({ workOrderId: wo.id, status: "IN_PROGRESS" })}
                          >
                            Start
                          </Button>
                        )}
                        {["ASSIGNED", "IN_PROGRESS"].includes(wo.status) && (
                          <Button
                            size="sm"
                            className="text-xs h-8 bg-green-600 hover:bg-green-700"
                            onClick={() => updateStatus.mutate({ workOrderId: wo.id, status: "COMPLETED" })}
                          >
                            Complete
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
