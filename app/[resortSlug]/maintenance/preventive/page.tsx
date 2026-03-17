"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ShieldCheck, Plus, Calendar } from "lucide-react";

const CATEGORIES = [
  { value: "ELECTRICAL", label: "Electrical" },
  { value: "PLUMBING", label: "Plumbing" },
  { value: "HVAC", label: "HVAC" },
  { value: "POOL", label: "Pool" },
  { value: "GENERATOR", label: "Generator" },
  { value: "FIRE_SAFETY", label: "Fire Safety" },
  { value: "GENERAL", label: "General" },
];

const CATEGORY_COLORS: Record<string, string> = {
  ELECTRICAL: "bg-yellow-100 text-yellow-800",
  PLUMBING: "bg-blue-100 text-blue-800",
  HVAC: "bg-cyan-100 text-cyan-800",
  POOL: "bg-teal-100 text-teal-800",
  GENERATOR: "bg-orange-100 text-orange-800",
  FIRE_SAFETY: "bg-red-100 text-red-800",
  GENERAL: "bg-gray-100 text-gray-700",
};

const STATUS_COLORS: Record<string, string> = {
  REPORTED: "bg-purple-100 text-purple-800",
  IN_PROGRESS: "bg-blue-100 text-blue-800",
  COMPLETED: "bg-green-100 text-green-800",
  ON_HOLD: "bg-yellow-100 text-yellow-800",
  CANCELLED: "bg-gray-100 text-gray-600",
};

export default function PreventiveMaintenancePage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");

  const [assignOpen, setAssignOpen] = useState(false);
  const [activeWOId, setActiveWOId] = useState("");
  const [selectedStaffId, setSelectedStaffId] = useState("");

  const { data: workOrders = [], refetch: refetchWOs } =
    api.maintenance.listWorkOrders.useQuery({ priority: "SCHEDULED" });

  const { data: staff = [] } = api.maintenance.getStaff.useQuery();

  const createMutation = api.maintenance.createWorkOrder.useMutation({
    onSuccess: () => {
      toast.success("PM task scheduled");
      refetchWOs();
      setOpen(false);
      resetForm();
    },
    onError: (err) => toast.error(err.message || "Failed to create task"),
  });

  const updateStatusMutation = api.maintenance.updateStatus.useMutation({
    onSuccess: () => {
      toast.success("Status updated");
      refetchWOs();
    },
    onError: (err) => toast.error(err.message || "Failed to update status"),
  });

  const assignMutation = api.maintenance.assignWorkOrder.useMutation({
    onSuccess: () => {
      toast.success("Task assigned");
      refetchWOs();
      setAssignOpen(false);
      setSelectedStaffId("");
    },
    onError: (err) => toast.error(err.message || "Failed to assign task"),
  });

  function resetForm() {
    setTitle("");
    setDescription("");
    setCategory("");
  }

  function handleCreate() {
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }
    if (!category) {
      toast.error("Category is required");
      return;
    }
    createMutation.mutate({
      title: title.trim(),
      description: description.trim() || undefined,
      priority: "SCHEDULED",
      category: category as
        | "ELECTRICAL"
        | "PLUMBING"
        | "HVAC"
        | "POOL"
        | "GENERATOR"
        | "FIRE_SAFETY"
        | "GENERAL",
    });
  }

  function handleStatusUpdate(
    workOrderId: string,
    currentStatus: string
  ) {
    type WOStatus = "REPORTED" | "ASSIGNED" | "IN_PROGRESS" | "ON_HOLD" | "COMPLETED" | "CANCELLED";
    let nextStatus: WOStatus;
    if (currentStatus === "REPORTED") {
      nextStatus = "IN_PROGRESS";
    } else if (currentStatus === "IN_PROGRESS") {
      nextStatus = "COMPLETED";
    } else {
      return;
    }
    updateStatusMutation.mutate({ workOrderId, status: nextStatus });
  }

  function openAssignDialog(workOrderId: string) {
    setActiveWOId(workOrderId);
    setSelectedStaffId("");
    setAssignOpen(true);
  }

  function handleAssign() {
    if (!selectedStaffId) {
      toast.error("Please select a staff member");
      return;
    }
    assignMutation.mutate({ workOrderId: activeWOId, staffId: selectedStaffId });
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-6 w-6 text-muted-foreground" />
          <h1 className="text-2xl font-semibold">Preventive Maintenance</h1>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Schedule PM Task
        </Button>
      </div>

      {workOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
          <Calendar className="h-10 w-10 text-muted-foreground/50" />
          <p className="text-muted-foreground">No scheduled PM tasks.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {workOrders.map((wo) => {
            const assignedName = wo.assignedTo
              ? `${wo.assignedTo.user?.firstName ?? ""} ${wo.assignedTo.user?.lastName ?? ""}`.trim()
              : null;

            return (
              <Card key={wo.id}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold leading-snug">
                    {wo.title}
                  </CardTitle>
                  <div className="flex gap-2 flex-wrap mt-1">
                    <Badge
                      className={
                        CATEGORY_COLORS[wo.category] ||
                        "bg-gray-100 text-gray-700"
                      }
                    >
                      {wo.category}
                    </Badge>
                    <Badge
                      className={
                        STATUS_COLORS[wo.status] || "bg-gray-100 text-gray-700"
                      }
                    >
                      {wo.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-muted-foreground">
                    {assignedName ? `Assigned: ${assignedName}` : "Unassigned"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Created: {new Date(wo.createdAt).toLocaleDateString()}
                  </p>
                  <div className="flex gap-2 flex-wrap">
                    {(wo.status === "REPORTED" || wo.status === "IN_PROGRESS") && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleStatusUpdate(wo.id, wo.status)}
                        disabled={updateStatusMutation.isPending}
                      >
                        {wo.status === "REPORTED" ? "Start" : "Complete"}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openAssignDialog(wo.id)}
                    >
                      Assign
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Schedule PM Task Dialog */}
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Schedule PM Task</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="pmTitle">Title *</Label>
              <Input
                id="pmTitle"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Monthly AC filter cleaning"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pmDesc">Description</Label>
              <Textarea
                id="pmDesc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Details about the task..."
                rows={3}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Category *</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-muted-foreground">
              Priority is automatically set to Scheduled.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setOpen(false); resetForm(); }}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending}>
              {createMutation.isPending ? "Scheduling..." : "Schedule Task"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Dialog */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Assign Task</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Label>Staff Member</Label>
            <Select value={selectedStaffId} onValueChange={setSelectedStaffId}>
              <SelectTrigger>
                <SelectValue placeholder="Select staff" />
              </SelectTrigger>
              <SelectContent>
                {staff.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.user?.firstName ?? ""} {s.user?.lastName ?? ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAssign} disabled={assignMutation.isPending}>
              {assignMutation.isPending ? "Assigning..." : "Assign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
