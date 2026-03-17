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
import { toast } from "sonner";
import { format } from "date-fns";
import { Plus, AlarmClock, CheckCircle } from "lucide-react";

const STATUS_BADGE: Record<string, string> = {
  SCHEDULED: "bg-blue-100 text-blue-700",
  COMPLETED: "bg-green-100 text-green-700",
  MISSED: "bg-red-100 text-red-700",
  CANCELLED: "bg-gray-100 text-gray-500",
};

export default function WakeUpPage() {
  useParams<{ resortSlug: string }>();
  const today = new Date();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [reservationId, setReservationId] = useState("");
  const [roomNumber, setRoomNumber] = useState("");
  const [scheduledTime, setScheduledTime] = useState("");
  const [notes, setNotes] = useState("");

  const { data: _calls, refetch } = api.frontDesk.getWakeUpCalls.useQuery({
    date: today,
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const calls = (_calls ?? []) as any[];

  const createCall = api.frontDesk.createWakeUpCall.useMutation({
    onSuccess: () => {
      toast.success("Wake-up call scheduled");
      setDialogOpen(false);
      resetForm();
      void refetch();
    },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  const completeCall = api.frontDesk.completeWakeUpCall.useMutation({
    onSuccess: () => {
      toast.success("Wake-up call completed");
      void refetch();
    },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  const resetForm = () => {
    setReservationId("");
    setRoomNumber("");
    setScheduledTime("");
    setNotes("");
  };

  const handleCreate = () => {
    if (!reservationId.trim()) {
      toast.error("Reservation ID is required");
      return;
    }
    if (!roomNumber.trim()) {
      toast.error("Room number is required");
      return;
    }
    if (!scheduledTime) {
      toast.error("Scheduled time is required");
      return;
    }
    // Build full datetime from today + chosen time
    const [hours, minutes] = scheduledTime.split(":").map(Number);
    const dt = new Date(today);
    dt.setHours(hours!, minutes!, 0, 0);

    createCall.mutate({
      reservationId,
      roomNumber: roomNumber.trim(),
      scheduledAt: dt,
      ...(notes.trim() && { notes }),
    });
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const scheduled = calls.filter((c: any) => !c.isCompleted);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const done = calls.filter((c: any) => c.isCompleted);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Wake-Up Calls</h2>
          <p className="text-sm text-gray-500 mt-1">
            Wake-up call scheduler for {format(today, "EEEE, dd MMMM yyyy")}
          </p>
        </div>
        <Button
          className="bg-indigo-600 hover:bg-indigo-700"
          onClick={() => setDialogOpen(true)}
        >
          <Plus className="h-4 w-4 mr-1.5" />
          New Wake-Up Call
        </Button>
      </div>

      {/* Scheduled calls */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <AlarmClock className="h-4 w-4 text-blue-600" />
              Scheduled Today
            </CardTitle>
            <Badge className="bg-blue-100 text-blue-700">
              {scheduled.length}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {scheduled.length === 0 ? (
            <p className="text-center text-gray-400 py-10 text-sm">
              No scheduled wake-up calls
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Room No
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Guest
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Scheduled Time
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Notes
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Status
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {scheduled.map((call: any) => {
                    const guest = call.reservation?.guest;
                    const firstRoom = call.reservation?.reservationRooms?.[0];
                    return (
                      <tr
                        key={call.id}
                        className="border-b last:border-0 hover:bg-gray-50"
                      >
                        <td className="px-4 py-3 font-medium text-gray-900">
                          {firstRoom?.room?.number
                            ? `#${firstRoom.room.number}`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-gray-700">
                          {guest
                            ? `${guest.firstName} ${guest.lastName}`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 font-medium text-indigo-700">
                          {format(new Date(call.scheduledAt), "HH:mm")}
                        </td>
                        <td className="px-4 py-3 text-gray-500 text-xs max-w-[200px] truncate">
                          {call.notes ?? "—"}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-xs font-medium px-2 py-1 rounded-full ${STATUS_BADGE[call.status] ?? ""}`}
                          >
                            {call.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex gap-1.5">
                            <Button
                              size="sm"
                              className="h-7 text-xs bg-green-600 hover:bg-green-700"
                              onClick={() => completeCall.mutate({ id: call.id })}
                              disabled={completeCall.isPending}
                            >
                              <CheckCircle className="h-3.5 w-3.5 mr-1" />
                              Done
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Completed / past calls */}
      {done.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base text-gray-500">
              Completed / Missed / Cancelled
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Room No
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Guest
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Scheduled Time
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {done.map((call: any) => {
                    const guest = call.reservation?.guest;
                    const firstRoom = call.reservation?.reservationRooms?.[0];
                    return (
                      <tr
                        key={call.id}
                        className="border-b last:border-0 opacity-70"
                      >
                        <td className="px-4 py-3 text-gray-700">
                          {firstRoom?.room?.number
                            ? `#${firstRoom.room.number}`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-gray-700">
                          {guest
                            ? `${guest.firstName} ${guest.lastName}`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-gray-700">
                          {format(new Date(call.scheduledAt), "HH:mm")}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-xs font-medium px-2 py-1 rounded-full ${STATUS_BADGE[call.status] ?? ""}`}
                          >
                            {call.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* New Wake-Up Call Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Schedule Wake-Up Call</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-700">
                Reservation ID
              </label>
              <Input
                placeholder="Enter reservation ID..."
                value={reservationId}
                onChange={(e) => setReservationId(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-700">
                Room Number
              </label>
              <Input
                placeholder="e.g. 101"
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-700">
                Wake-Up Time
              </label>
              <Input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-700">
                Notes (optional)
              </label>
              <Input
                placeholder="Any special instructions..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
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
              disabled={createCall.isPending}
            >
              Schedule
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
