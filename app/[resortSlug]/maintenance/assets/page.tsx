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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Wrench, Plus, AlertCircle, AlertTriangle, CheckCircle2, ClipboardList } from "lucide-react";

const CATEGORIES = [
  { value: "ELECTRICAL", label: "Electrical" },
  { value: "PLUMBING", label: "Plumbing" },
  { value: "HVAC", label: "HVAC" },
  { value: "POOL", label: "Pool" },
  { value: "GENERATOR", label: "Generator" },
  { value: "FIRE_SAFETY", label: "Fire Safety" },
  { value: "GENERAL", label: "General" },
];

const PRIORITIES = [
  { value: "EMERGENCY", label: "Emergency" },
  { value: "URGENT", label: "Urgent" },
  { value: "NORMAL", label: "Normal" },
  { value: "SCHEDULED", label: "Scheduled" },
];

const PRIORITY_COLORS: Record<string, string> = {
  EMERGENCY: "bg-red-100 text-red-800",
  URGENT: "bg-orange-100 text-orange-800",
  NORMAL: "bg-blue-100 text-blue-800",
  SCHEDULED: "bg-purple-100 text-purple-800",
};

const STATUS_COLORS: Record<string, string> = {
  REPORTED: "bg-purple-100 text-purple-800",
  IN_PROGRESS: "bg-blue-100 text-blue-800",
  COMPLETED: "bg-green-100 text-green-800",
  ON_HOLD: "bg-yellow-100 text-yellow-800",
  CANCELLED: "bg-gray-100 text-gray-600",
};

const CATEGORY_COLORS: Record<string, string> = {
  ELECTRICAL: "bg-yellow-100 text-yellow-800",
  PLUMBING: "bg-blue-100 text-blue-800",
  HVAC: "bg-cyan-100 text-cyan-800",
  POOL: "bg-teal-100 text-teal-800",
  GENERATOR: "bg-orange-100 text-orange-800",
  FIRE_SAFETY: "bg-red-100 text-red-800",
  GENERAL: "bg-gray-100 text-gray-700",
};

export default function AssetRegisterPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [priority, setPriority] = useState("");

  const { data: stats } = api.maintenance.getDashboardStats.useQuery();
  const { data: workOrders = [], refetch } =
    api.maintenance.listWorkOrders.useQuery({ limit: 50 });

  const createMutation = api.maintenance.createWorkOrder.useMutation({
    onSuccess: () => {
      toast.success("Asset issue logged successfully");
      refetch();
      setOpen(false);
      resetForm();
    },
    onError: (err) => toast.error(err.message || "Failed to log issue"),
  });

  function resetForm() {
    setTitle("");
    setDescription("");
    setCategory("");
    setPriority("");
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
    if (!priority) {
      toast.error("Priority is required");
      return;
    }
    createMutation.mutate({
      title: title.trim(),
      description: description.trim() || undefined,
      priority: priority as "EMERGENCY" | "URGENT" | "NORMAL" | "SCHEDULED",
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

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Wrench className="h-6 w-6 text-muted-foreground" />
          <h1 className="text-2xl font-semibold">Asset Register</h1>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Log Asset Issue
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Open Issues
            </CardTitle>
            <ClipboardList className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats?.open ?? 0}</p>
          </CardContent>
        </Card>
        <Card className="border-red-200">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium text-red-600">
              Emergency
            </CardTitle>
            <AlertCircle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-red-700">
              {stats?.emergency ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card className="border-orange-200">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium text-orange-600">
              Urgent
            </CardTitle>
            <AlertTriangle className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-orange-700">
              {stats?.urgent ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card className="border-green-200">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium text-green-600">
              Completed
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-green-700">
              {stats?.completed ?? 0}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Work Orders Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Assigned To</TableHead>
              <TableHead>Created At</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {workOrders.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-10 text-muted-foreground">
                  No asset activity recorded.
                </TableCell>
              </TableRow>
            ) : (
              workOrders.map((wo) => {
                const assignedName = wo.assignedTo
                  ? `${wo.assignedTo.user?.firstName ?? ""} ${wo.assignedTo.user?.lastName ?? ""}`.trim()
                  : "-";
                return (
                  <TableRow key={wo.id}>
                    <TableCell className="font-medium max-w-[200px] truncate">
                      {wo.title}
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          CATEGORY_COLORS[wo.category] ||
                          "bg-gray-100 text-gray-700"
                        }
                      >
                        {wo.category}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          PRIORITY_COLORS[wo.priority] ||
                          "bg-gray-100 text-gray-700"
                        }
                      >
                        {wo.priority}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          STATUS_COLORS[wo.status] || "bg-gray-100 text-gray-700"
                        }
                      >
                        {wo.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {assignedName}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(wo.createdAt).toLocaleDateString()}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Log Asset Issue Dialog */}
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Log Asset Issue</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="assetTitle">Title / Asset *</Label>
              <Input
                id="assetTitle"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Generator Room 3 — oil leak"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="assetDesc">Description</Label>
              <Textarea
                id="assetDesc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the issue..."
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
            <div className="space-y-1.5">
              <Label>Priority *</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger>
                  <SelectValue placeholder="Select priority" />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map((p) => (
                    <SelectItem key={p.value} value={p.value}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setOpen(false); resetForm(); }}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending}>
              {createMutation.isPending ? "Logging..." : "Log Issue"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
