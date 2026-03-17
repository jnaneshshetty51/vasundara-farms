"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { Button } from "@/components/ui/button";
import { ClipboardList, CheckCircle2, Clock, User } from "lucide-react";

type Range = "7d" | "30d" | "90d";

function getRange(r: Range) {
  const to = new Date(); to.setHours(23, 59, 59, 999);
  const from = new Date(); from.setHours(0, 0, 0, 0);
  from.setDate(from.getDate() - (r === "7d" ? 6 : r === "30d" ? 29 : 89));
  return { from, to };
}

const STATUS_COLORS: Record<string, string> = {
  COMPLETED: "#10b981", IN_PROGRESS: "#4f46e5", PENDING: "#f59e0b",
  ASSIGNED: "#06b6d4", INSPECTING: "#8b5cf6", REJECTED: "#ef4444", SKIPPED: "#94a3b8",
};
const TYPE_COLORS = ["#4f46e5","#10b981","#f59e0b","#ef4444","#8b5cf6","#06b6d4","#84cc16"];

function KPI({ label, value, icon: Icon, color }: { label: string; value: string | number; icon: React.ElementType; color: string }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm text-slate-500">{label}</span>
        <div className={`w-8 h-8 rounded-lg ${color} flex items-center justify-center`}>
          <Icon className="h-4 w-4 text-white" />
        </div>
      </div>
      <p className="text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

export default function HousekeepingReportPage() {
  const [range, setRange] = useState<Range>("30d");
  const { from, to } = getRange(range);
  const { data, isLoading } = api.report.getHousekeepingStats.useQuery({ from, to });

  const total = data?.byStatus.reduce((s, b) => s + b.count, 0) ?? 0;
  const completed = data?.byStatus.find((b) => b.status === "COMPLETED")?.count ?? 0;
  const completionRate = total > 0 ? ((completed / total) * 100).toFixed(1) : "—";

  const statusChartData = (data?.byStatus ?? []).map((s) => ({
    status: s.status.replace(/_/g, " "),
    count: s.count,
    fill: STATUS_COLORS[s.status] ?? "#94a3b8",
  }));

  const typeChartData = (data?.byType ?? []).map((t, i) => ({
    type: t.type.replace(/_/g, " "),
    count: t.count,
    fill: TYPE_COLORS[i % TYPE_COLORS.length],
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Housekeeping Report</h1>
          <p className="text-sm text-slate-500 mt-1">Task completion, productivity, and staff performance</p>
        </div>
        <div className="flex gap-2">
          {(["7d", "30d", "90d"] as Range[]).map((r) => (
            <Button key={r} size="sm" variant={range === r ? "default" : "outline"} onClick={() => setRange(r)}>
              {r === "7d" ? "7 Days" : r === "30d" ? "30 Days" : "90 Days"}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPI label="Total Tasks" value={total} icon={ClipboardList} color="bg-indigo-500" />
        <KPI label="Completed" value={completed} icon={CheckCircle2} color="bg-emerald-500" />
        <KPI label="Completion Rate" value={`${completionRate}%`} icon={CheckCircle2} color="bg-violet-500" />
        <KPI label="Staff Assigned" value={data?.byStaff.length ?? 0} icon={User} color="bg-amber-500" />
      </div>

      {isLoading ? (
        <div className="text-center py-16 text-slate-400">Loading…</div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Tasks by Status */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <h2 className="text-base font-semibold text-slate-800 mb-4">Tasks by Status</h2>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={statusChartData} margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="status" tick={{ fontSize: 10, fill: "#94a3b8" }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }} />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {statusChartData.map((entry, i) => (
                      <rect key={i} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Tasks by Type */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <h2 className="text-base font-semibold text-slate-800 mb-4">Tasks by Type</h2>
              <div className="space-y-2">
                {typeChartData.map((t, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: t.fill }} />
                    <span className="text-sm text-slate-600 flex-1 capitalize">{t.type.toLowerCase()}</span>
                    <span className="text-sm font-semibold text-slate-900 w-10 text-right">{t.count}</span>
                    <div className="w-24 bg-slate-100 rounded-full h-1.5">
                      <div
                        className="h-1.5 rounded-full"
                        style={{ width: `${total > 0 ? (t.count / total) * 100 : 0}%`, background: t.fill }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Staff leaderboard */}
          {(data?.byStaff ?? []).length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-slate-400" />
                  <h2 className="text-base font-semibold text-slate-800">Staff Productivity</h2>
                </div>
              </div>
              <div className="divide-y divide-slate-100">
                {(data?.byStaff ?? []).map((s, i) => (
                  <div key={i} className="px-6 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-slate-400 w-5">#{i + 1}</span>
                      <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center">
                        <User className="h-3.5 w-3.5 text-indigo-600" />
                      </div>
                      <span className="text-sm font-medium text-slate-800">{s.staffName}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-32 bg-slate-100 rounded-full h-2">
                        <div
                          className="h-2 rounded-full bg-indigo-500"
                          style={{
                            width: `${data?.byStaff[0]?.count ? (s.count / data.byStaff[0].count) * 100 : 0}%`,
                          }}
                        />
                      </div>
                      <span className="text-sm font-semibold text-slate-900 w-8 text-right">{s.count}</span>
                      <span className="text-xs text-slate-400">tasks</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
