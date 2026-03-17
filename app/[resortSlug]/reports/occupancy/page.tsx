"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { TrendingUp, BedDouble, DollarSign, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";

type Range = "7d" | "30d" | "90d";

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

function KPICard({
  label,
  value,
  sub,
  icon: Icon,
  color,
}: {
  label: string;
  value: string;
  sub?: string;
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
      {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
    </div>
  );
}

export default function OccupancyReportPage() {
  const [range, setRange] = useState<Range>("30d");
  const { from, to } = getDateRange(range);

  const { data = [], isLoading } = api.report.getOccupancy.useQuery({ from, to });

  const avgOccupancy =
    data.length > 0
      ? (data.reduce((s, d) => s + d.occupancyRate, 0) / data.length).toFixed(1)
      : "—";
  const avgADR =
    data.length > 0
      ? Math.round(data.reduce((s, d) => s + d.adr, 0) / data.length)
      : 0;
  const avgRevPAR =
    data.length > 0
      ? Math.round(data.reduce((s, d) => s + d.revPAR, 0) / data.length)
      : 0;
  const totalRoomRevenue = data.reduce((s, d) => s + d.roomRevenue, 0);

  const chartData = data.map((d) => ({
    date: fmt(d.date),
    "Occupancy %": d.occupancyRate,
    ADR: d.adr,
    RevPAR: d.revPAR,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Occupancy Report</h1>
          <p className="text-sm text-slate-500 mt-1">
            Occupancy rate, ADR, and RevPAR trends
          </p>
        </div>
        <div className="flex gap-2">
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

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          label="Avg Occupancy"
          value={`${avgOccupancy}%`}
          sub={`Last ${range === "7d" ? 7 : range === "30d" ? 30 : 90} days`}
          icon={BedDouble}
          color="bg-indigo-500"
        />
        <KPICard
          label="Avg ADR"
          value={`₹${avgADR.toLocaleString()}`}
          sub="Average daily rate"
          icon={DollarSign}
          color="bg-emerald-500"
        />
        <KPICard
          label="Avg RevPAR"
          value={`₹${avgRevPAR.toLocaleString()}`}
          sub="Revenue per available room"
          icon={TrendingUp}
          color="bg-violet-500"
        />
        <KPICard
          label="Total Room Revenue"
          value={`₹${Math.round(totalRoomRevenue).toLocaleString()}`}
          sub="Period total"
          icon={BarChart3}
          color="bg-amber-500"
        />
      </div>

      {/* Occupancy % chart */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h2 className="text-base font-semibold text-slate-800 mb-4">Occupancy Rate (%)</h2>
        {isLoading ? (
          <div className="h-60 flex items-center justify-center text-slate-400">Loading…</div>
        ) : chartData.length === 0 ? (
          <div className="h-60 flex items-center justify-center text-slate-400">
            No audit data for this period
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={chartData} margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `${v}%`}
              />
              <Tooltip
                contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
                formatter={(v: number | undefined) => [`${(v ?? 0).toFixed(1)}%`, "Occupancy"]}
              />
              <Line
                type="monotone"
                dataKey="Occupancy %"
                stroke="#4f46e5"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* ADR + RevPAR chart */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h2 className="text-base font-semibold text-slate-800 mb-4">ADR vs RevPAR (₹)</h2>
        {isLoading ? (
          <div className="h-60 flex items-center justify-center text-slate-400">Loading…</div>
        ) : chartData.length === 0 ? (
          <div className="h-60 flex items-center justify-center text-slate-400">
            No audit data for this period
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={chartData} margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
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
                tickFormatter={(v) => `₹${v}`}
              />
              <Tooltip
                contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
                formatter={(v: number | undefined) => [`₹${(v ?? 0).toLocaleString()}`, ""]}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line
                type="monotone"
                dataKey="ADR"
                stroke="#10b981"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="RevPAR"
                stroke="#8b5cf6"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Data table */}
      {data.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-800">Daily Breakdown</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Date</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Occupied</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Total</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Occupancy</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">ADR</th>
                  <th className="text-right px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">RevPAR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...data].reverse().map((d, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="px-6 py-3 text-slate-700">{fmt(d.date)}</td>
                    <td className="px-4 py-3 text-right text-slate-700">{d.occupiedRooms}</td>
                    <td className="px-4 py-3 text-right text-slate-500">{d.totalRooms}</td>
                    <td className="px-4 py-3 text-right font-medium text-indigo-600">{d.occupancyRate.toFixed(1)}%</td>
                    <td className="px-4 py-3 text-right text-slate-700">₹{d.adr.toLocaleString()}</td>
                    <td className="px-6 py-3 text-right text-slate-700">₹{d.revPAR.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
