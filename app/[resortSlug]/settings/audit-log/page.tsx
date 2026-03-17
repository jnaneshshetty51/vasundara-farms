"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";
import { Activity, ChevronDown, ChevronRight, Search } from "lucide-react";

const ENTITY_TYPES = [
  "all", "reservation", "room", "guest", "folio", "payment",
  "housekeeping", "work_order", "inventory", "staff",
];

const ACTION_COLORS: Record<string, string> = {
  create: "bg-green-100 text-green-700",
  update: "bg-blue-100 text-blue-700",
  delete: "bg-red-100 text-red-700",
  check_in: "bg-indigo-100 text-indigo-700",
  check_out: "bg-purple-100 text-purple-700",
  cancel: "bg-orange-100 text-orange-700",
  payment: "bg-teal-100 text-teal-700",
  void: "bg-rose-100 text-rose-700",
};

function getActionColor(action: string) {
  const key = Object.keys(ACTION_COLORS).find((k) => action.toLowerCase().includes(k));
  return key ? ACTION_COLORS[key] : "bg-slate-100 text-slate-600";
}

function LogRow({ log }: { log: any }) {
  const [expanded, setExpanded] = useState(false);
  const hasDiff = log.before || log.after;

  return (
    <div className="border-b last:border-0">
      <button
        className="w-full text-left px-5 py-3 hover:bg-slate-50 flex items-center gap-4"
        onClick={() => hasDiff && setExpanded(!expanded)}
      >
        {hasDiff ? (
          expanded ? <ChevronDown className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                   : <ChevronRight className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
        ) : (
          <span className="h-3.5 w-3.5 flex-shrink-0" />
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${getActionColor(log.action)}`}>
              {log.action}
            </span>
            <span className="text-sm font-medium text-slate-700 capitalize">
              {log.entityType.replace(/_/g, " ")}
            </span>
            <span className="text-xs text-slate-400 font-mono truncate max-w-[120px]">{log.entityId}</span>
          </div>
        </div>

        <div className="flex items-center gap-4 flex-shrink-0">
          {log.actor && (
            <div className="flex items-center gap-1.5">
              <div className="h-5 w-5 rounded-full bg-indigo-100 flex items-center justify-center text-[10px] font-bold text-indigo-700">
                {(log.actor.firstName?.[0] ?? log.actor.email?.[0] ?? "?").toUpperCase()}
              </div>
              <span className="text-xs text-slate-500 hidden sm:block">
                {log.actor.firstName} {log.actor.lastName}
              </span>
            </div>
          )}
          <span className="text-xs text-slate-400 w-36 text-right">
            {format(new Date(log.createdAt), "dd MMM yyyy, HH:mm:ss")}
          </span>
        </div>
      </button>

      {expanded && hasDiff && (
        <div className="px-12 pb-3 grid grid-cols-2 gap-3">
          {log.before && (
            <div>
              <p className="text-[10px] font-semibold text-slate-400 mb-1">BEFORE</p>
              <pre className="text-[11px] bg-red-50 border border-red-100 rounded p-2 overflow-auto max-h-40 text-slate-700">
                {JSON.stringify(log.before, null, 2)}
              </pre>
            </div>
          )}
          {log.after && (
            <div>
              <p className="text-[10px] font-semibold text-slate-400 mb-1">AFTER</p>
              <pre className="text-[11px] bg-green-50 border border-green-100 rounded p-2 overflow-auto max-h-40 text-slate-700">
                {JSON.stringify(log.after, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function AuditLogPage() {
  const [entityType, setEntityType] = useState("all");
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [history, setHistory] = useState<(string | undefined)[]>([undefined]);
  const [historyIdx, setHistoryIdx] = useState(0);

  const { data, isLoading } = api.settings.getActivityLog.useQuery({
    entityType: entityType === "all" ? undefined : entityType,
    cursor,
    limit: 50,
  });

  const items = (data?.items ?? []) as any[];
  const nextCursor = data?.nextCursor;

  const goNext = () => {
    if (!nextCursor) return;
    const newHistory = [...history.slice(0, historyIdx + 1), nextCursor];
    setHistory(newHistory);
    setHistoryIdx(newHistory.length - 1);
    setCursor(nextCursor);
  };

  const goPrev = () => {
    if (historyIdx <= 0) return;
    const newIdx = historyIdx - 1;
    setHistoryIdx(newIdx);
    setCursor(history[newIdx]);
  };

  const handleEntityChange = (val: string) => {
    setEntityType(val);
    setCursor(undefined);
    setHistory([undefined]);
    setHistoryIdx(0);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Audit Log</h2>
        <p className="text-sm text-slate-500 mt-1">Track all system actions and data changes</p>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="flex gap-1.5 flex-wrap">
          {ENTITY_TYPES.map((et) => (
            <button
              key={et}
              onClick={() => handleEntityChange(et)}
              className={`text-xs px-3 py-1.5 rounded-full border transition-colors capitalize ${
                entityType === et
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300"
              }`}
            >
              {et === "all" ? "All Types" : et.replace(/_/g, " ")}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-xl border bg-white overflow-hidden">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="flex gap-4 items-center px-5 py-3 border-b last:border-0">
              <div className="h-3 w-3 bg-slate-100 rounded animate-pulse" />
              <div className="h-3 w-20 bg-slate-100 rounded animate-pulse" />
              <div className="h-3 w-32 bg-slate-100 rounded animate-pulse" />
              <div className="flex-1" />
              <div className="h-3 w-28 bg-slate-100 rounded animate-pulse" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Activity className="h-10 w-10 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 font-medium">No activity recorded yet</p>
            <p className="text-slate-400 text-sm mt-1">Actions taken in the system will appear here.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="rounded-xl border bg-white overflow-hidden">
          <div className="px-5 py-3 bg-slate-50 border-b flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              {items.length} entries
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="h-7 text-xs"
                disabled={historyIdx === 0} onClick={goPrev}>
                Previous
              </Button>
              <Button size="sm" variant="outline" className="h-7 text-xs"
                disabled={!nextCursor} onClick={goNext}>
                Next
              </Button>
            </div>
          </div>

          {items.map((log: any) => (
            <LogRow key={log.id} log={log} />
          ))}

          <div className="px-5 py-3 bg-slate-50 border-t flex justify-end gap-2">
            <Button size="sm" variant="outline" className="h-7 text-xs"
              disabled={historyIdx === 0} onClick={goPrev}>
              Previous
            </Button>
            <Button size="sm" variant="outline" className="h-7 text-xs"
              disabled={!nextCursor} onClick={goNext}>
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
