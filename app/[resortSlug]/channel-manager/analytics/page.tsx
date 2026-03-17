"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, Cell, PieChart, Pie,
} from "recharts";
import { Layers, TrendingUp, BedDouble, XCircle } from "lucide-react";

const COLORS = ["#4f46e5","#f59e0b","#ef4444","#10b981","#3b82f6","#8b5cf6","#ec4899","#14b8a6","#f97316","#64748b"];

export default function ChannelAnalyticsPage() {
  const now = new Date();
  const thirtyAgo = new Date(now.getTime() - 30 * 86400000);

  const [from, setFrom] = useState(thirtyAgo.toISOString().split("T")[0]);
  const [to, setTo] = useState(now.toISOString().split("T")[0]);

  const { data: connections = [] } = api.channel.listConnections.useQuery();
  const { data: performanceRaw = [], isLoading } = api.channel.getPerformance.useQuery({
    from: new Date(from),
    to: new Date(to),
  });

  const performance = performanceRaw as any[];

  // Aggregate by channel
  const byChannel: Record<string, { channelName: string; revenue: number; roomNights: number; cancellations: number; adr: number }> = {};
  for (const p of performance) {
    const key = p.channelConnection?.channelName ?? "Unknown";
    if (!byChannel[key]) {
      byChannel[key] = { channelName: key, revenue: 0, roomNights: 0, cancellations: 0, adr: 0 };
    }
    byChannel[key].revenue += Number(p.revenue);
    byChannel[key].roomNights += p.roomNightsSold;
    byChannel[key].cancellations += p.cancellations;
  }
  // Compute ADR per channel
  for (const ch of Object.values(byChannel)) {
    ch.adr = ch.roomNights > 0 ? Math.round(ch.revenue / ch.roomNights) : 0;
  }
  const channelData = Object.values(byChannel).sort((a, b) => b.revenue - a.revenue);
  const totalRevenue = channelData.reduce((s, c) => s + c.revenue, 0);
  const totalNights = channelData.reduce((s, c) => s + c.roomNights, 0);

  // Aggregate by date for trend
  const byDate: Record<string, number> = {};
  for (const p of performance) {
    const date = new Date(p.date).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
    byDate[date] = (byDate[date] ?? 0) + Number(p.revenue);
  }
  const trendData = Object.entries(byDate).map(([date, revenue]) => ({ date, revenue }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const pieData = channelData.map((c, i) => ({
    name: c.channelName,
    value: c.revenue,
    color: COLORS[i % COLORS.length],
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Layers className="h-6 w-6 text-indigo-600" /> OTA Analytics
          </h1>
          <p className="text-sm text-slate-500 mt-1">Revenue, room nights, and cancellation rates by channel</p>
        </div>
        <div className="flex items-center gap-2">
          <input type="date" value={from} onChange={e => setFrom(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <span className="text-slate-400">→</span>
          <input type="date" value={to} min={from} onChange={e => setTo(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Total Revenue",    value: `₹${totalRevenue.toLocaleString()}`,   icon: TrendingUp, color: "text-emerald-600 bg-emerald-50" },
          { label: "Room Nights",      value: totalNights,                            icon: BedDouble,  color: "text-blue-600 bg-blue-50" },
          { label: "Active Channels",  value: (connections as any[]).filter((c: any) => c.isActive).length, icon: Layers, color: "text-indigo-600 bg-indigo-50" },
          { label: "Cancellations",    value: channelData.reduce((s, c) => s + c.cancellations, 0), icon: XCircle, color: "text-red-600 bg-red-50" },
        ].map(k => (
          <div key={k.label} className="bg-white rounded-xl border border-slate-200 p-4">
            <div className={`w-9 h-9 rounded-lg ${k.color} flex items-center justify-center mb-2`}>
              <k.icon className="h-4 w-4" />
            </div>
            <p className="text-2xl font-bold text-slate-900">{k.value}</p>
            <p className="text-xs text-slate-500 mt-0.5">{k.label}</p>
          </div>
        ))}
      </div>

      {isLoading ? (
        <div className="h-64 bg-slate-100 rounded-xl animate-pulse" />
      ) : performance.length === 0 ? (
        <div className="text-center py-16 text-slate-400 bg-white rounded-xl border border-slate-200">
          <Layers className="h-10 w-10 mx-auto mb-2 text-slate-300" />
          <p className="font-medium">No performance data yet</p>
          <p className="text-xs mt-1">Data appears as OTA bookings are received and tracked</p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Revenue by Channel Bar Chart */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="font-semibold text-slate-900 mb-4">Revenue by Channel</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={channelData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="channelName" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: number | undefined) => [`₹${(v ?? 0).toLocaleString()}`, "Revenue"]} />
                <Bar dataKey="revenue" radius={[6, 6, 0, 0]}>
                  {channelData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Revenue Share Pie Chart */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="font-semibold text-slate-900 mb-4">Revenue Share</h3>
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }: { name?: string; percent?: number }) => `${name ?? ""} ${((percent ?? 0) * 100).toFixed(0)}%`}>
                    {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                  <Tooltip formatter={(v: number | undefined) => `₹${(v ?? 0).toLocaleString()}`} />
                </PieChart>
              </ResponsiveContainer>
            ) : <div className="h-52 flex items-center justify-center text-slate-400 text-sm">No data</div>}
          </div>

          {/* Revenue Trend */}
          {trendData.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 lg:col-span-2">
              <h3 className="font-semibold text-slate-900 mb-4">Daily Revenue Trend</h3>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: number | undefined) => [`₹${(v ?? 0).toLocaleString()}`, "Revenue"]} />
                  <Bar dataKey="revenue" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}

      {/* Channel Table */}
      {channelData.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">Channel</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">Room Nights</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">Revenue</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">ADR</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">Cancellations</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {channelData.map((ch, i) => (
                <tr key={ch.channelName} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                      <span className="font-medium text-slate-900">{ch.channelName}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right text-slate-700">{ch.roomNights}</td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900">₹{ch.revenue.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-slate-700">₹{ch.adr.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-red-500">{ch.cancellations}</td>
                  <td className="px-4 py-3 text-right text-slate-500">
                    {totalRevenue > 0 ? `${((ch.revenue / totalRevenue) * 100).toFixed(1)}%` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
