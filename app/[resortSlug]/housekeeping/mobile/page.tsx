"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import {
  BedDouble, CheckCircle2, Camera, Wrench, Package, ChevronDown,
  ChevronUp, Play, MoveRight, Leaf, ClipboardCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

const STATUS_COLORS: Record<string, string> = {
  PENDING:     "border-l-slate-400 bg-slate-50",
  ASSIGNED:    "border-l-blue-400 bg-blue-50",
  IN_PROGRESS: "border-l-yellow-400 bg-yellow-50",
  INSPECTING:  "border-l-purple-400 bg-purple-50",
  COMPLETED:   "border-l-green-400 bg-green-50",
  REJECTED:    "border-l-red-400 bg-red-50",
};

const TASK_LABELS: Record<string, string> = {
  CHECKOUT_CLEAN:   "Checkout Clean",
  STAYOVER_CLEAN:   "Stayover Clean",
  DEEP_CLEAN:       "Deep Clean",
  INSPECTION:       "Inspection",
  TURNDOWN:         "Turndown",
  SPECIAL_REQUEST:  "Special Request",
  MAINTENANCE_CLEAN:"Maintenance Clean",
};

const MINIBAR_ITEMS = [
  { name: "Water 500ml",  unitPrice: 50 },
  { name: "Juice",        unitPrice: 80 },
  { name: "Cola",         unitPrice: 60 },
  { name: "Beer",         unitPrice: 150 },
  { name: "Chips",        unitPrice: 70 },
  { name: "Chocolate",    unitPrice: 100 },
  { name: "Peanuts",      unitPrice: 60 },
  { name: "Energy Drink", unitPrice: 120 },
];

export default function MobileHousekeeperPage() {
  const today = new Date();
  const [expandedTask, setExpandedTask] = useState<string | null>(null);
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});
  const [minibarMap, setMinibarMap] = useState<Record<string, Record<string, number>>>({});
  const [ecoMap, setEcoMap] = useState<Record<string, { towelReused: boolean; linenReused: boolean }>>({});

  const { data: _tasks = [], refetch } = api.housekeeping.getTasks.useQuery({ date: today });
  const tasks = _tasks as any[];

  const updateStatus = api.housekeeping.updateStatus.useMutation({
    onSuccess: () => { toast.success("Updated"); void refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const updateMinibar = api.housekeeping.updateMinibar.useMutation({
    onSuccess: () => toast.success("Minibar saved"),
    onError: (e) => toast.error(e.message),
  });

  const recordEco = api.housekeeping.recordEcoStat.useMutation({
    onSuccess: () => toast.success("Eco data saved"),
    onError: (e) => toast.error(e.message),
  });

  const myTasks = tasks; // In production: filter by logged-in staff ID

  const activeTasks = myTasks.filter((t: any) =>
    ["ASSIGNED", "IN_PROGRESS", "PENDING"].includes(t.status)
  );
  const doneTasks = myTasks.filter((t: any) =>
    ["COMPLETED", "REJECTED", "INSPECTING"].includes(t.status)
  );

  const saveMinibar = (taskId: string, roomId: string) => {
    const items = minibarMap[taskId] ?? {};
    const formatted = Object.entries(items)
      .filter(([, qty]) => qty > 0)
      .map(([name, qty]) => ({
        name,
        qty,
        unitPrice: MINIBAR_ITEMS.find((i) => i.name === name)?.unitPrice ?? 0,
      }));
    if (formatted.length > 0) {
      updateMinibar.mutate({ taskId, items: formatted });
    }
  };

  const saveEco = (taskId: string, roomId: string) => {
    const eco = ecoMap[taskId] ?? { towelReused: false, linenReused: false };
    recordEco.mutate({
      roomId,
      date: today,
      towelReused: eco.towelReused,
      linenReused: eco.linenReused,
      waterSavedL: (eco.towelReused ? 30 : 0) + (eco.linenReused ? 60 : 0),
    });
  };

  return (
    <div className="max-w-md mx-auto space-y-4 pb-8">
      {/* Header */}
      <div className="sticky top-0 bg-white border-b border-slate-200 px-4 py-3 z-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-slate-900">My Tasks</h1>
            <p className="text-xs text-slate-500">{format(today, "EEEE, dd MMM")}</p>
          </div>
          <div className="flex gap-1.5">
            <span className="px-2 py-0.5 bg-amber-100 text-amber-700 text-xs font-bold rounded-full">
              {activeTasks.length} active
            </span>
            <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs font-bold rounded-full">
              {doneTasks.length} done
            </span>
          </div>
        </div>
      </div>

      {activeTasks.length === 0 && doneTasks.length === 0 && (
        <div className="text-center py-16 text-slate-400">
          <ClipboardCheck className="h-12 w-12 mx-auto mb-3 text-slate-300" />
          <p className="font-medium">No tasks assigned today</p>
        </div>
      )}

      {/* Active tasks */}
      {activeTasks.map((task: any) => {
        const isExpanded = expandedTask === task.id;
        const mini = minibarMap[task.id] ?? {};
        const eco = ecoMap[task.id] ?? { towelReused: false, linenReused: false };

        return (
          <div key={task.id} className={`rounded-xl border-l-4 border border-slate-200 overflow-hidden ${STATUS_COLORS[task.status] ?? ""}`}>
            {/* Task header */}
            <button
              className="w-full flex items-center gap-3 p-4 text-left"
              onClick={() => setExpandedTask(isExpanded ? null : task.id)}
            >
              <div className={`w-12 h-12 rounded-xl bg-white flex items-center justify-center flex-shrink-0 text-xl font-black text-slate-900 shadow-sm`}>
                {task.room?.number}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-900 text-sm">{task.room?.roomType?.name}</p>
                <p className="text-xs text-slate-500">{TASK_LABELS[task.type] ?? task.type}</p>
                {task.notes && <p className="text-xs text-amber-700 mt-0.5 truncate italic">{task.notes}</p>}
              </div>
              <div className="flex flex-col items-end gap-1">
                {task.priority === "HIGH" && (
                  <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded-full font-bold">HIGH</span>
                )}
                {isExpanded ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
              </div>
            </button>

            {isExpanded && (
              <div className="px-4 pb-4 space-y-4 border-t border-white/50">
                {/* Quick actions */}
                <div className="grid grid-cols-2 gap-2 pt-3">
                  {task.status === "ASSIGNED" && (
                    <Button
                      className="bg-yellow-500 hover:bg-yellow-600 text-white gap-1.5"
                      onClick={() => updateStatus.mutate({ taskId: task.id, status: "IN_PROGRESS", startedAt: new Date() })}
                      disabled={updateStatus.isPending}
                    >
                      <Play className="h-4 w-4" /> Start
                    </Button>
                  )}
                  {task.status === "IN_PROGRESS" && (
                    <Button
                      className="bg-purple-600 hover:bg-purple-700 text-white gap-1.5"
                      onClick={() => updateStatus.mutate({
                        taskId: task.id, status: "INSPECTING",
                        notes: notesMap[task.id],
                      })}
                      disabled={updateStatus.isPending}
                    >
                      <ClipboardCheck className="h-4 w-4" /> Send for Inspection
                    </Button>
                  )}
                  {task.status === "PENDING" && (
                    <Button
                      variant="outline"
                      className="gap-1.5"
                      onClick={() => updateStatus.mutate({ taskId: task.id, status: "IN_PROGRESS", startedAt: new Date() })}
                      disabled={updateStatus.isPending}
                    >
                      <Play className="h-4 w-4" /> Start Now
                    </Button>
                  )}
                </div>

                {/* Notes */}
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-700">Notes</p>
                  <Textarea
                    placeholder="Add cleaning notes, issues found…"
                    rows={2}
                    className="text-sm bg-white"
                    value={notesMap[task.id] ?? ""}
                    onChange={(e) => setNotesMap((m) => ({ ...m, [task.id]: e.target.value }))}
                  />
                </div>

                {/* Eco tracking (stayover only) */}
                {task.type === "STAYOVER_CLEAN" && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                      <Leaf className="h-3.5 w-3.5 text-emerald-600" /> Eco Tracking
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { key: "towelReused", label: "Towel Card Left", sub: "Guest reusing towels" },
                        { key: "linenReused", label: "Linen Not Changed", sub: "Stayover — skip linen" },
                      ].map(({ key, label, sub }) => (
                        <button
                          key={key}
                          onClick={() => setEcoMap((m) => ({
                            ...m,
                            [task.id]: { ...eco, [key]: !eco[key as keyof typeof eco] },
                          }))}
                          className={`p-2.5 rounded-lg border-2 text-left transition-all
                            ${eco[key as keyof typeof eco]
                              ? "border-emerald-400 bg-emerald-50"
                              : "border-slate-200 bg-white"}`}
                        >
                          <p className="text-xs font-semibold text-slate-800">{label}</p>
                          <p className="text-[10px] text-slate-500">{sub}</p>
                        </button>
                      ))}
                    </div>
                    <Button
                      variant="outline" size="sm" className="w-full text-xs h-8 gap-1 text-emerald-700 border-emerald-200"
                      onClick={() => saveEco(task.id, task.roomId)}
                      disabled={recordEco.isPending}
                    >
                      <Leaf className="h-3.5 w-3.5" /> Save Eco Data
                    </Button>
                  </div>
                )}

                {/* Minibar */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                    <Package className="h-3.5 w-3.5 text-indigo-600" /> Minibar Update
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {MINIBAR_ITEMS.map((item) => (
                      <div key={item.name} className="flex items-center gap-2 bg-white rounded-lg px-2 py-1.5 border border-slate-200">
                        <span className="text-xs text-slate-700 flex-1 truncate">{item.name}</span>
                        <div className="flex items-center gap-1">
                          <button
                            className="w-5 h-5 rounded text-slate-500 bg-slate-100 text-xs font-bold"
                            onClick={() => setMinibarMap((m) => ({
                              ...m,
                              [task.id]: { ...mini, [item.name]: Math.max(0, (mini[item.name] ?? 0) - 1) },
                            }))}
                          >−</button>
                          <span className="w-5 text-center text-xs font-bold text-slate-900">
                            {mini[item.name] ?? 0}
                          </span>
                          <button
                            className="w-5 h-5 rounded text-slate-500 bg-slate-100 text-xs font-bold"
                            onClick={() => setMinibarMap((m) => ({
                              ...m,
                              [task.id]: { ...mini, [item.name]: (mini[item.name] ?? 0) + 1 },
                            }))}
                          >+</button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <Button
                    variant="outline" size="sm" className="w-full text-xs h-8 gap-1"
                    onClick={() => saveMinibar(task.id, task.room?.id)}
                    disabled={updateMinibar.isPending}
                  >
                    <Package className="h-3.5 w-3.5" /> Save Minibar
                  </Button>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* Done tasks */}
      {doneTasks.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-1">Completed</p>
          {doneTasks.map((task: any) => (
            <div key={task.id} className={`rounded-xl border border-slate-200 px-4 py-3 flex items-center gap-3 ${STATUS_COLORS[task.status] ?? ""} border-l-4 opacity-70`}>
              <CheckCircle2 className="h-5 w-5 text-green-500 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-900">Room {task.room?.number}</p>
                <p className="text-xs text-slate-500">{TASK_LABELS[task.type] ?? task.type}</p>
              </div>
              <span className="text-[10px] text-slate-400">
                {task.completedAt ? format(new Date(task.completedAt), "HH:mm") : task.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
