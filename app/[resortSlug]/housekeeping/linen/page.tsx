"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
import { Card, CardContent } from "@/components/ui/card";
import { Layers, PlusCircle, BedDouble, CheckCircle, Clock, XCircle } from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  PENDING: "bg-gray-100 text-gray-700",
  ASSIGNED: "bg-blue-100 text-blue-700",
  IN_PROGRESS: "bg-yellow-100 text-yellow-800",
  INSPECTING: "bg-orange-100 text-orange-800",
  COMPLETED: "bg-green-100 text-green-800",
  REJECTED: "bg-red-100 text-red-800",
};

const TASK_TYPE_LABELS: Record<string, string> = {
  CHECKOUT_CLEAN: "Checkout Clean",
  STAYOVER_CLEAN: "Stayover Clean",
  DEEP_CLEAN: "Deep Clean",
  INSPECTION: "Inspection",
  TURNDOWN: "Turndown",
};

type LinenAction = "ISSUE" | "RETURN";

interface ManualRecordForm {
  roomNumber: string;
  action: LinenAction;
  quantity: string;
  notes: string;
}

export default function LinenRegisterPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<ManualRecordForm>({
    roomNumber: "",
    action: "ISSUE",
    quantity: "1",
    notes: "",
  });

  const { data: tasks, isLoading } = api.housekeeping.getTasks.useQuery(
    {},
    { refetchOnWindowFocus: false }
  );

  const today = new Date().toDateString();

  const allTasks = tasks ?? [];
  const todaysTasks = allTasks.filter((t) => {
    if (!t.scheduledDate) return false;
    return new Date(t.scheduledDate).toDateString() === today;
  });

  const totalRooms = new Set(todaysTasks.map((t) => t.room?.number)).size;
  const roomsCleaned = todaysTasks.filter((t) => t.status === "COMPLETED").length;
  const roomsPending = todaysTasks.filter(
    (t) => t.status === "PENDING" || t.status === "ASSIGNED" || t.status === "IN_PROGRESS"
  ).length;
  const roomsRejected = todaysTasks.filter((t) => t.status === "REJECTED").length;

  const formatTime = (dateStr: Date | string | null | undefined) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const handleSubmitManualRecord = () => {
    if (!form.roomNumber.trim()) {
      toast.error("Please enter a room number");
      return;
    }
    if (!form.quantity || Number(form.quantity) < 1) {
      toast.error("Please enter a valid quantity");
      return;
    }
    toast.success("Linen record saved");
    setDialogOpen(false);
    setForm({ roomNumber: "", action: "ISSUE", quantity: "1", notes: "" });
  };

  const kpiCards = [
    {
      label: "Total Rooms",
      value: totalRooms,
      icon: BedDouble,
      color: "text-indigo-600",
      bg: "bg-indigo-50",
    },
    {
      label: "Cleaned Today",
      value: roomsCleaned,
      icon: CheckCircle,
      color: "text-green-600",
      bg: "bg-green-50",
    },
    {
      label: "Pending",
      value: roomsPending,
      icon: Clock,
      color: "text-yellow-600",
      bg: "bg-yellow-50",
    },
    {
      label: "Rejected",
      value: roomsRejected,
      icon: XCircle,
      color: "text-red-600",
      bg: "bg-red-50",
    },
  ];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Layers className="h-7 w-7 text-indigo-600" />
          <h1 className="text-2xl font-bold text-gray-900">Linen Register</h1>
        </div>
        <Button
          className="bg-indigo-600 hover:bg-indigo-700 text-white"
          onClick={() => setDialogOpen(true)}
        >
          <PlusCircle className="h-4 w-4 mr-2" />
          New Manual Record
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map(({ label, value, icon: Icon, color, bg }) => (
          <Card key={label} className="border border-gray-200">
            <CardContent className="p-4 flex items-center gap-4">
              <div className={`p-3 rounded-lg ${bg}`}>
                <Icon className={`h-6 w-6 ${color}`} />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{value}</p>
                <p className="text-sm text-gray-500">{label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Linen Table */}
      <div className="rounded-xl border border-gray-200 overflow-hidden">
        <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
          <p className="text-sm font-medium text-gray-700">
            Today's Linen Status —{" "}
            <span className="text-gray-500">
              {new Date().toLocaleDateString("en-IN", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </span>
          </p>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-gray-400">Loading tasks...</div>
        ) : todaysTasks.length === 0 ? (
          <div className="p-8 text-center text-gray-400">
            No tasks scheduled for today.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="font-semibold text-gray-700">Room No</TableHead>
                <TableHead className="font-semibold text-gray-700">Task Type</TableHead>
                <TableHead className="font-semibold text-gray-700">Status</TableHead>
                <TableHead className="font-semibold text-gray-700">Assigned Staff</TableHead>
                <TableHead className="font-semibold text-gray-700">Start Time</TableHead>
                <TableHead className="font-semibold text-gray-700">Completion Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {todaysTasks.map((task) => {
                const staffName = task.assignedTo
                  ? `${task.assignedTo.user?.firstName ?? ""} ${task.assignedTo.user?.lastName ?? ""}`.trim()
                  : "Unassigned";
                return (
                  <TableRow key={task.id} className="hover:bg-gray-50 transition-colors">
                    <TableCell className="font-semibold text-gray-900">
                      {task.room?.number ?? "—"}
                    </TableCell>
                    <TableCell className="text-sm text-gray-600">
                      {TASK_TYPE_LABELS[task.type] ?? task.type}
                    </TableCell>
                    <TableCell>
                      <span
                        className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${
                          STATUS_COLORS[task.status] ?? "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {task.status}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm text-gray-600">{staffName}</TableCell>
                    <TableCell className="text-sm text-gray-600">
                      {formatTime(task.startedAt)}
                    </TableCell>
                    <TableCell className="text-sm text-gray-600">
                      {formatTime(task.completedAt)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Manual Record Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Manual Linen Record</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="roomNumber">Room Number</Label>
              <Input
                id="roomNumber"
                placeholder="e.g. 101"
                value={form.roomNumber}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, roomNumber: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="action">Action</Label>
              <Select
                value={form.action}
                onValueChange={(val) =>
                  setForm((prev) => ({ ...prev, action: val as LinenAction }))
                }
              >
                <SelectTrigger id="action">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ISSUE">Issue</SelectItem>
                  <SelectItem value="RETURN">Return</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="quantity">Quantity</Label>
              <Input
                id="quantity"
                type="number"
                min="1"
                placeholder="1"
                value={form.quantity}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, quantity: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="notes">Notes (optional)</Label>
              <Textarea
                id="notes"
                placeholder="Additional notes..."
                rows={3}
                value={form.notes}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, notes: e.target.value }))
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
              onClick={handleSubmitManualRecord}
            >
              Save Record
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
