"use client";

import { api } from "@/lib/trpc/client";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";
import { TrendingUp, BedDouble, Calendar, Percent } from "lucide-react";

function KPI({ label, value, icon: Icon, color, sub }: {
  label: string; value: string; icon: React.ElementType; color: string; sub?: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="flex items-center justify-between mb-2">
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

function fmt(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

export default function ForecastPage() {
  const { data, isLoading } = api.report.getForecast.useQuery();

  const today = new Date().toISOString().split("T")[0];

  const chartData = (data?.days ?? []).map((d) => ({
    date: fmt(d.date),
    raw: d.date,
    occupied: d.occupiedRooms,
    occupancy: d.occupancyRate,
    available: (data?.totalRooms ?? 0) - d.occupiedRooms,
  }));

  const next7 = (data?.days ?? []).slice(0, 7);
  const next30 = (data?.days ?? []).slice(0, 30);
  const next7Avg = next7.length > 0 ? Math.round(next7.reduce((s, d) => s + d.occupancyRate, 0) / next7.length) : 0;
  const next30Avg = next30.length > 0 ? Math.round(next30.reduce((s, d) => s + d.occupancyRate, 0) / next30.length) : 0;

  const peakDay = [...(data?.days ?? [])].sort((a, b) => b.occupancyRate - a.occupancyRate)[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">60-Day Occupancy Forecast</h1>
        <p className="text-sm text-slate-500 mt-1">
          Projected occupancy based on confirmed and checked-in reservations
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPI label="Total Rooms" value={String(data?.totalRooms ?? 0)} icon={BedDouble} color="bg-indigo-500" />
        <KPI label="Next 7-Day Avg" value={`${next7Avg}%`} icon={TrendingUp} color="bg-emerald-500" sub="Avg occupancy" />
        <KPI label="Next 30-Day Avg" value={`${next30Avg}%`} icon={Percent} color="bg-violet-500" sub="Avg occupancy" />
        <KPI
          label="Peak Day"
          value={peakDay ? fmt(peakDay.date) : "—"}
          icon={Calendar}
          color="bg-amber-500"
          sub={peakDay ? `${peakDay.occupancyRate}% occupancy` : ""}
        />
      </div>

      {isLoading ? (
        <div className="text-center py-16 text-slate-400">Loading…</div>
      ) : (
        <>
          {/* Main forecast chart */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-base font-semibold text-slate-800 mb-1">Occupancy Forecast (%)</h2>
            <p className="text-xs text-slate-400 mb-5">Based on current bookings — actual occupancy may vary</p>
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={chartData} margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="occGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: "#94a3b8" }}
                  tickLine={false}
                  axisLine={false}
                  interval={6}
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
                  formatter={(v: number | undefined, name: string | number | undefined) => {
                    if (name === "occupancy") return [`${v ?? 0}%`, "Occupancy"];
                    if (name === "occupied") return [v ?? 0, "Occupied Rooms"];
                    return [v, name];
                  }}
                />
                <ReferenceLine
                  x={fmt(today)}
                  stroke="#ef4444"
                  strokeDasharray="4 4"
                  label={{ value: "Today", fill: "#ef4444", fontSize: 11, position: "top" }}
                />
                <Area
                  type="monotone"
                  dataKey="occupancy"
                  stroke="#4f46e5"
                  strokeWidth={2}
                  fill="url(#occGrad)"
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Occupied rooms chart */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-base font-semibold text-slate-800 mb-1">Occupied Rooms (count)</h2>
            <p className="text-xs text-slate-400 mb-5">Out of {data?.totalRooms ?? 0} total rooms</p>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={chartData} margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="roomGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#94a3b8" }} tickLine={false} axisLine={false} interval={6} />
                <YAxis
                  domain={[0, data?.totalRooms ?? 10]}
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
                  formatter={(v: number | undefined) => [v ?? 0, "Rooms occupied"]}
                />
                <Area
                  type="monotone"
                  dataKey="occupied"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#roomGrad)"
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* 60-day table (next 14 shown) */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-800">Next 14 Days — Detailed View</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Date</th>
                    <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Occupied</th>
                    <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Available</th>
                    <th className="text-right px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Occupancy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {chartData.slice(0, 14).map((d, i) => (
                    <tr key={i} className={`hover:bg-slate-50 ${d.raw === today ? "bg-indigo-50" : ""}`}>
                      <td className="px-6 py-3 text-slate-700">
                        {d.date}
                        {d.raw === today && <span className="ml-2 text-xs text-indigo-500 font-medium">Today</span>}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-800">{d.occupied}</td>
                      <td className="px-4 py-3 text-right text-slate-500">{d.available}</td>
                      <td className="px-6 py-3 text-right">
                        <span
                          className={`font-semibold ${
                            d.occupancy >= 80
                              ? "text-emerald-600"
                              : d.occupancy >= 50
                              ? "text-indigo-600"
                              : "text-slate-500"
                          }`}
                        >
                          {d.occupancy}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
