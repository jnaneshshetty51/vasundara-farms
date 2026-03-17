"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  CheckCircle,
  XCircle,
  ClipboardList,
  User,
  Calendar,
  Clock,
} from "lucide-react";

type FilterType = "all" | "INSPECTING" | "COMPLETED" | "REJECTED";

const TASK_TYPE_LABELS: Record<string, string> = {
  CHECKOUT_CLEAN: "Checkout Clean",
  STAYOVER_CLEAN: "Stayover Clean",
  DEEP_CLEAN: "Deep Clean",
  INSPECTION: "Inspection",
  TURNDOWN: "Turndown",
};

const TASK_TYPE_COLORS: Record<string, string> = {
  CHECKOUT_CLEAN: "bg-orange-100 text-orange-800",
  STAYOVER_CLEAN: "bg-blue-100 text-blue-800",
  DEEP_CLEAN: "bg-purple-100 text-purple-800",
  INSPECTION: "bg-indigo-100 text-indigo-800",
  TURNDOWN: "bg-teal-100 text-teal-800",
};

export default function InspectionQueuePage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();
  const [filter, setFilter] = useState<FilterType>("all");
  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>({});
  const [notesValues, setNotesValues] = useState<Record<string, string>>({});

  const { data: tasks, isLoading, refetch } = api.housekeeping.getTasks.useQuery(
    { status: "INSPECTING" },
    { refetchOnWindowFocus: false }
  );

  const { mutate: completeInspection, isPending: isCompletingInspection } =
    api.housekeeping.completeInspection.useMutation({
      onSuccess: (_, variables) => {
        toast.success(
          variables.passed ? "Room passed inspection" : "Room failed inspection"
        );
        refetch();
        setExpandedNotes((prev) => ({ ...prev, [variables.taskId]: false }));
        setNotesValues((prev) => ({ ...prev, [variables.taskId]: "" }));
      },
      onError: (error) => {
        toast.error(error.message || "Failed to update inspection status");
      },
    });

  const allTasks = tasks ?? [];

  const filteredTasks = allTasks.filter((task) => {
    if (filter === "all") return true;
    if (filter === "INSPECTING") return task.status === "INSPECTING";
    if (filter === "COMPLETED") return task.status === "COMPLETED";
    if (filter === "REJECTED") return task.status === "REJECTED";
    return true;
  });

  const counts = {
    all: allTasks.length,
    INSPECTING: allTasks.filter((t) => t.status === "INSPECTING").length,
    COMPLETED: allTasks.filter((t) => t.status === "COMPLETED").length,
    REJECTED: allTasks.filter((t) => t.status === "REJECTED").length,
  };

  const toggleNotes = (taskId: string) => {
    setExpandedNotes((prev) => ({ ...prev, [taskId]: !prev[taskId] }));
  };

  const handleInspection = (taskId: string, passed: boolean) => {
    completeInspection({
      taskId,
      passed,
      notes: notesValues[taskId] || undefined,
    });
  };

  const formatTime = (dateStr: Date | string | null | undefined) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const filterButtons: { label: string; value: FilterType }[] = [
    { label: "All", value: "all" },
    { label: "Awaiting Inspection", value: "INSPECTING" },
    { label: "Completed", value: "COMPLETED" },
    { label: "Rejected", value: "REJECTED" },
  ];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <ClipboardList className="h-7 w-7 text-indigo-600" />
        <h1 className="text-2xl font-bold text-gray-900">Inspection Queue</h1>
        <Badge className="bg-indigo-100 text-indigo-800 text-sm px-2.5 py-0.5">
          {counts.INSPECTING} awaiting
        </Badge>
      </div>

      {/* Filter Buttons */}
      <div className="flex flex-wrap gap-2">
        {filterButtons.map(({ label, value }) => (
          <Button
            key={value}
            variant={filter === value ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter(value)}
            className={
              filter === value
                ? "bg-indigo-600 hover:bg-indigo-700 text-white"
                : "text-gray-600"
            }
          >
            {label}
            <span className="ml-1.5 bg-white/20 text-xs px-1.5 py-0.5 rounded-full">
              {counts[value]}
            </span>
          </Button>
        ))}
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="h-48 bg-gray-100 rounded-xl animate-pulse"
            />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && filteredTasks.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-gray-500">
          <ClipboardList className="h-14 w-14 mb-4 text-gray-300" />
          <p className="text-lg font-medium">No tasks found</p>
          <p className="text-sm mt-1">
            {filter === "all"
              ? "No inspection tasks are currently queued."
              : `No tasks with status "${filter.toLowerCase()}".`}
          </p>
        </div>
      )}

      {/* Task Cards Grid */}
      {!isLoading && filteredTasks.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTasks.map((task) => {
            const isInspecting = task.status === "INSPECTING";
            const isPassed = task.status === "COMPLETED";
            const isFailed = task.status === "REJECTED";
            const noteExpanded = expandedNotes[task.id] ?? false;
            const staffName = task.assignedTo
              ? `${task.assignedTo.user?.firstName ?? ""} ${task.assignedTo.user?.lastName ?? ""}`.trim()
              : "Unassigned";

            return (
              <Card
                key={task.id}
                className={`border-2 transition-all ${
                  isInspecting
                    ? "border-yellow-400"
                    : isPassed
                    ? "border-green-400"
                    : isFailed
                    ? "border-red-400"
                    : "border-gray-200"
                }`}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-3xl font-bold text-gray-900">
                        {task.room?.number ?? "—"}
                      </p>
                      <p className="text-sm text-gray-500 mt-0.5">
                        {task.room?.roomType?.name ?? "Unknown Type"}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                          TASK_TYPE_COLORS[task.type] ??
                          "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {TASK_TYPE_LABELS[task.type] ?? task.type}
                      </span>
                      {isPassed && (
                        <Badge className="bg-green-100 text-green-800 text-xs">
                          Passed
                        </Badge>
                      )}
                      {isFailed && (
                        <Badge className="bg-red-100 text-red-800 text-xs">
                          Failed
                        </Badge>
                      )}
                      {isInspecting && (
                        <Badge className="bg-yellow-100 text-yellow-800 text-xs">
                          Awaiting
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3">
                  {/* Staff */}
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <User className="h-4 w-4 text-gray-400" />
                    <span>{staffName}</span>
                  </div>

                  {/* Dates */}
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Calendar className="h-4 w-4 text-gray-400" />
                    <span>
                      {task.scheduledDate
                        ? new Date(task.scheduledDate).toLocaleDateString()
                        : "No date"}
                    </span>
                  </div>

                  {/* Times */}
                  <div className="flex items-center gap-4 text-sm text-gray-600">
                    <div className="flex items-center gap-1">
                      <Clock className="h-4 w-4 text-gray-400" />
                      <span>Start: {formatTime(task.startedAt)}</span>
                    </div>
                    {task.completedAt && (
                      <span>End: {formatTime(task.completedAt)}</span>
                    )}
                  </div>

                  {/* Notes */}
                  {task.notes && (
                    <p className="text-xs text-gray-500 bg-gray-50 rounded p-2 italic">
                      {task.notes}
                    </p>
                  )}

                  {/* Action Buttons for INSPECTING tasks */}
                  {isInspecting && (
                    <div className="space-y-2 pt-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full text-xs text-gray-500 border border-dashed border-gray-300"
                        onClick={() => toggleNotes(task.id)}
                      >
                        {noteExpanded ? "Hide notes" : "Add inspection notes"}
                      </Button>

                      {noteExpanded && (
                        <Textarea
                          placeholder="Inspection notes (optional)..."
                          className="text-sm resize-none"
                          rows={2}
                          value={notesValues[task.id] ?? ""}
                          onChange={(e) =>
                            setNotesValues((prev) => ({
                              ...prev,
                              [task.id]: e.target.value,
                            }))
                          }
                        />
                      )}

                      <div className="flex gap-2">
                        <Button
                          className="flex-1 bg-green-600 hover:bg-green-700 text-white text-sm"
                          size="sm"
                          disabled={isCompletingInspection}
                          onClick={() => handleInspection(task.id, true)}
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Pass
                        </Button>
                        <Button
                          className="flex-1 bg-red-600 hover:bg-red-700 text-white text-sm"
                          size="sm"
                          disabled={isCompletingInspection}
                          onClick={() => handleInspection(task.id, false)}
                        >
                          <XCircle className="h-4 w-4 mr-1" />
                          Fail
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
