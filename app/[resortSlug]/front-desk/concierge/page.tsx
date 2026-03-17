"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import { toast } from "sonner";
import { format } from "date-fns";
import { Plus, Star } from "lucide-react";

const PRIORITY_BADGE: Record<string, string> = {
  LOW: "bg-gray-100 text-gray-600",
  NORMAL: "bg-blue-100 text-blue-700",
  HIGH: "bg-orange-100 text-orange-700",
  URGENT: "bg-red-100 text-red-700",
};

const STATUS_CONFIG: Record<
  string,
  { label: string; bg: string; header: string }
> = {
  PENDING: {
    label: "Pending",
    bg: "bg-yellow-50 border-yellow-200",
    header: "bg-yellow-100 text-yellow-800",
  },
  IN_PROGRESS: {
    label: "In Progress",
    bg: "bg-blue-50 border-blue-200",
    header: "bg-blue-100 text-blue-800",
  },
  COMPLETED: {
    label: "Completed",
    bg: "bg-green-50 border-green-200",
    header: "bg-green-100 text-green-800",
  },
  CANCELLED: {
    label: "Cancelled",
    bg: "bg-gray-50 border-gray-200",
    header: "bg-gray-100 text-gray-600",
  },
};

const REQUEST_TYPES = [
  "ROOM_SERVICE",
  "TRANSPORT",
  "ACTIVITY",
  "AMENITY",
  "INFORMATION",
  "COMPLAINT",
  "OTHER",
] as const;

const KANBAN_COLUMNS = ["PENDING", "IN_PROGRESS", "COMPLETED"] as const;

type RequestType = (typeof REQUEST_TYPES)[number];

export default function ConciergePage() {
  useParams<{ resortSlug: string }>();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [roomNumber, setRoomNumber] = useState("");
  const [requestType, setRequestType] = useState<RequestType>("ROOM_SERVICE");
  const [description, setDescription] = useState("");

  const { data: _requests, refetch } =
    api.frontDesk.getConciergeRequests.useQuery();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const requests = (_requests ?? []) as any[];

  const createRequest = api.frontDesk.createConciergeRequest.useMutation({
    onSuccess: () => {
      toast.success("Concierge request created");
      setDialogOpen(false);
      resetForm();
      void refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const updateRequest = api.frontDesk.updateConciergeRequest.useMutation({
    onSuccess: () => {
      toast.success("Request updated");
      void refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const resetForm = () => {
    setRoomNumber("");
    setRequestType("ROOM_SERVICE");
    setDescription("");
  };

  const handleCreate = () => {
    if (!description.trim()) {
      toast.error("Description is required");
      return;
    }
    createRequest.mutate({
      category: requestType,
      description,
      roomNumber: roomNumber.trim() || undefined,
    });
  };

  const requestsByStatus = KANBAN_COLUMNS.reduce(
    (acc, status) => {
      acc[status] = requests.filter((r) => r.status === status);
      return acc;
    },
    {} as Record<string, typeof requests>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">
            Concierge Requests
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Manage and track all guest concierge requests
          </p>
        </div>
        <Button
          className="bg-indigo-600 hover:bg-indigo-700"
          onClick={() => setDialogOpen(true)}
        >
          <Plus className="h-4 w-4 mr-1.5" />
          New Request
        </Button>
      </div>

      {/* Kanban board */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {KANBAN_COLUMNS.map((status) => {
          const config = STATUS_CONFIG[status]!;
          const columnRequests = requestsByStatus[status] ?? [];
          return (
            <div key={status} className="space-y-2">
              <div
                className={`flex items-center justify-between px-3 py-2 rounded-lg ${config.header}`}
              >
                <span className="text-sm font-semibold">{config.label}</span>
                <span className="text-xs font-medium bg-white/60 px-1.5 py-0.5 rounded-full">
                  {columnRequests.length}
                </span>
              </div>

              <div className={`min-h-[200px] rounded-lg border p-2 space-y-2 ${config.bg}`}>
                {columnRequests.length === 0 ? (
                  <p className="text-xs text-center text-gray-400 py-8">
                    No {config.label.toLowerCase()} requests
                  </p>
                ) : (
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  columnRequests.map((req: any) => {
                    const guest = req.reservation?.guest;
                    const firstRoom = req.reservation?.reservationRooms?.[0];
                    return (
                      <div
                        key={req.id}
                        className="bg-white rounded-lg border border-gray-200 p-3 shadow-sm space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            {guest && (
                              <div className="flex items-center gap-1">
                                <p className="text-sm font-medium text-gray-900">
                                  {guest.firstName} {guest.lastName}
                                </p>
                                {guest.isVIP && (
                                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                )}
                              </div>
                            )}
                            {firstRoom?.room?.number && (
                              <p className="text-xs text-gray-400">
                                Room #{firstRoom.room.number}
                              </p>
                            )}
                          </div>
                          <span
                            className={`text-xs font-medium px-1.5 py-0.5 rounded ${PRIORITY_BADGE[req.priority] ?? ""}`}
                          >
                            {req.priority}
                          </span>
                        </div>

                        <div>
                          <span className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                            {req.requestType?.replace(/_/g, " ")}
                          </span>
                          <p className="text-xs text-gray-700 mt-1 line-clamp-2">
                            {req.description}
                          </p>
                        </div>

                        <p className="text-xs text-gray-400">
                          {format(new Date(req.createdAt), "dd MMM, HH:mm")}
                        </p>

                        {/* Status action buttons */}
                        <div className="flex gap-1.5">
                          {status === "PENDING" && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="flex-1 h-7 text-xs"
                              onClick={() =>
                                updateRequest.mutate({
                                  id: req.id,
                                  status: "IN_PROGRESS",
                                })
                              }
                              disabled={updateRequest.isPending}
                            >
                              Start
                            </Button>
                          )}
                          {status === "IN_PROGRESS" && (
                            <Button
                              size="sm"
                              className="flex-1 h-7 text-xs bg-green-600 hover:bg-green-700"
                              onClick={() =>
                                updateRequest.mutate({
                                  id: req.id,
                                  status: "COMPLETED",
                                })
                              }
                              disabled={updateRequest.isPending}
                            >
                              Complete
                            </Button>
                          )}
                          {(status === "PENDING" ||
                            status === "IN_PROGRESS") && (
                            <Button
                              size="sm"
                              variant="destructive"
                              className="h-7 text-xs"
                              onClick={() =>
                                updateRequest.mutate({
                                  id: req.id,
                                  status: "CANCELLED",
                                })
                              }
                              disabled={updateRequest.isPending}
                            >
                              Cancel
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* New Request Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>New Concierge Request</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-700">
                Room Number (optional)
              </label>
              <Input
                placeholder="e.g. 101"
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-700">
                Category
              </label>
              <Select
                value={requestType}
                onValueChange={(v) => setRequestType(v as RequestType)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REQUEST_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t.replace(/_/g, " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-700">
                Description *
              </label>
              <textarea
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 min-h-[80px] resize-none"
                placeholder="Describe the guest request..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-indigo-600 hover:bg-indigo-700"
              onClick={handleCreate}
              disabled={createRequest.isPending}
            >
              Create Request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
