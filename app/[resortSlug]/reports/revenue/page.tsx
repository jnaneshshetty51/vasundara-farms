"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { DollarSign, BedDouble, UtensilsCrossed, Package } from "lucide-react";
import { Button } from "@/components/ui/button";

type Range = "7d" | "30d" | "90d";
type GroupBy = "day" | "week" | "month";

function getDateRange(range: Range): { from: Date; to: Date } {
  const to = new Date();
  to.setHours(23, 59, 59, 999);
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  from.setDate(from.getDate() - days + 1);
  return { from, to };
}

function fmt(d: Date) {
  return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

const PIE_COLORS = ["#4f46e5", "#10b981", "#f59e0b"];

function KPICard({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string;
  value: string;
  icon: React.ElementType;
  color: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm text-slate-500">{label}</span>
        <div className={`w-8 h-8 rounded-lg ${color} flex items-center justify-center`}>
          <Icon className="h-4 w-4 text-white" />
        </div>
      </div>
      <p className="text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

export default function RevenueReportPage() {
  const [range, setRange] = useState<Range>("30d");
  const [groupBy, setGroupBy] = useState<GroupBy>("day");
  const { from, to } = getDateRange(range);

  const { data = [], isLoading } = api.report.getRevenue.useQuery({ from, to, groupBy });

  const totalRoom = data.reduce((s, d) => s + d.roomRevenue, 0);
  const totalFB = data.reduce((s, d) => s + d.fbRevenue, 0);
  const totalOther = data.reduce((s, d) => s + d.otherRevenue, 0);
  const grandTotal = data.reduce((s, d) => s + d.totalRevenue, 0);

  const chartData = data.map((d) => ({
    date: fmt(d.date),
    Room: Math.round(d.roomRevenue),
    "F&B": Math.round(d.fbRevenue),
    Other: Math.round(d.otherRevenue),
  }));

  const pieData = [
    { name: "Room", value: Math.round(totalRoom) },
    { name: "F&B", value: Math.round(totalFB) },
    { name: "Other", value: Math.round(totalOther) },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Revenue Report</h1>
          <p className="text-sm text-slate-500 mt-1">
            Revenue breakdown by room, F&amp;B, and other charges
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
            {(["day", "week", "month"] as GroupBy[]).map((g) => (
              <button
                key={g}
                onClick={() => setGroupBy(g)}
                className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                  groupBy === g
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {g}
              </button>
            ))}
          </div>
          <div className="flex gap-1">
            {(["7d", "30d", "90d"] as Range[]).map((r) => (
              <Button
                key={r}
                size="sm"
                variant={range === r ? "default" : "outline"}
                onClick={() => setRange(r)}
              >
                {r === "7d" ? "7 Days" : r === "30d" ? "30 Days" : "90 Days"}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          label="Total Revenue"
          value={`₹${Math.round(grandTotal).toLocaleString()}`}
          icon={DollarSign}
          color="bg-indigo-500"
        />
        <KPICard
          label="Room Revenue"
          value={`₹${Math.round(totalRoom).toLocaleString()}`}
          icon={BedDouble}
          color="bg-emerald-500"
        />
        <KPICard
          label="F&B Revenue"
          value={`₹${Math.round(totalFB).toLocaleString()}`}
          icon={UtensilsCrossed}
          color="bg-amber-500"
        />
        <KPICard
          label="Other Revenue"
          value={`₹${Math.round(totalOther).toLocaleString()}`}
          icon={Package}
          color="bg-violet-500"
        />
      </div>

      {/* Stacked bar chart */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h2 className="text-base font-semibold text-slate-800 mb-4">Revenue by Day (₹)</h2>
        {isLoading ? (
          <div className="h-64 flex items-center justify-center text-slate-400">Loading…</div>
        ) : chartData.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-slate-400">
            No data for this period
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={chartData} margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip
                contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
                formatter={(v: number | undefined) => [`₹${(v ?? 0).toLocaleString()}`, ""]}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Room" stackId="a" fill="#4f46e5" radius={[0, 0, 0, 0]} />
              <Bar dataKey="F&B" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} />
              <Bar dataKey="Other" stackId="a" fill="#f59e0b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Split: pie chart + table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pie */}
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h2 className="text-base font-semibold text-slate-800 mb-4">Revenue Mix</h2>
          {pieData.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-slate-400">No data</div>
          ) : (
            <div className="flex items-center gap-6">
              <PieChart width={160} height={160}>
                <Pie
                  data={pieData}
                  cx={75}
                  cy={75}
                  innerRadius={45}
                  outerRadius={70}
                  dataKey="value"
                  stroke="none"
                >
                  {pieData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
              </PieChart>
              <div className="space-y-2">
                {pieData.map((d, i) => (
                  <div key={d.name} className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-full flex-shrink-0"
                      style={{ background: PIE_COLORS[i] }}
                    />
                    <span className="text-sm text-slate-600">{d.name}</span>
                    <span className="text-sm font-semibold text-slate-900 ml-auto">
                      {grandTotal > 0 ? ((d.value / grandTotal) * 100).toFixed(1) : 0}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Daily table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-800">Recent Days</h2>
          </div>
          <div className="overflow-y-auto max-h-56">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 sticky top-0">
                <tr>
                  <th className="text-left px-4 py-2 text-xs font-medium text-slate-500">Date</th>
                  <th className="text-right px-3 py-2 text-xs font-medium text-slate-500">Room</th>
                  <th className="text-right px-3 py-2 text-xs font-medium text-slate-500">F&B</th>
                  <th className="text-right px-4 py-2 text-xs font-medium text-slate-500">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...data]
                  .reverse()
                  .slice(0, 15)
                  .map((d, i) => (
                    <tr key={i} className="hover:bg-slate-50">
                      <td className="px-4 py-2 text-slate-600">{fmt(d.date)}</td>
                      <td className="px-3 py-2 text-right text-slate-600">
                        ₹{Math.round(d.roomRevenue).toLocaleString()}
                      </td>
                      <td className="px-3 py-2 text-right text-slate-600">
                        ₹{Math.round(d.fbRevenue).toLocaleString()}
                      </td>
                      <td className="px-4 py-2 text-right font-medium text-slate-900">
                        ₹{Math.round(d.totalRevenue).toLocaleString()}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
