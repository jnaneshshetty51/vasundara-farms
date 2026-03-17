"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from "recharts";
import { Lightbulb } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function addDays(d: Date, n: number) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
function fmtMoney(v: number) { return `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`; }
function fmtSource(s: string) { return s.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase()); }

const COLORS = ["#4f46e5", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#84cc16"];

export default function ChannelsPage() {
  const [tab, setTab] = useState<"channels" | "los">("channels");
  const [from, setFrom] = useState(() => addDays(new Date(), -90).toISOString().slice(0, 10));
  const [to,   setTo]   = useState(() => new Date().toISOString().slice(0, 10));

  const { data: channels = [], isLoading: loadingCh } = api.revenue.getChannelContribution.useQuery({ from: new Date(from), to: new Date(to) });
  const { data: los, isLoading: loadingLos }            = api.revenue.getLosAnalysis.useQuery({ from: new Date(from), to: new Date(to) });

  const pieData = channels.slice(0, 7).map(c => ({
    name:  fmtSource(c.source),
    value: Math.round(c.revenue),
  }));

  const losDist = los?.distribution ?? [];

  return (
    <div className="p-6 space-y-6 max-w-6xl">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Channel Contribution & LOS</h1>
          <p className="text-sm text-slate-500 mt-0.5">Revenue mix by booking source + length-of-stay analysis</p>
        </div>
        <div className="flex gap-3 items-end flex-wrap">
          <div><Label className="text-xs">From</Label><Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-36" /></div>
          <div><Label className="text-xs">To</Label><Input type="date" value={to}   onChange={e => setTo(e.target.value)}   className="w-36" /></div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200">
        {[
          { key: "channels", label: "Channel Contribution" },
          { key: "los",      label: "LOS Analysis" },
        ].map(t => (
          <button key={t.key} onClick={() => setTab(t.key as typeof tab)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === t.key ? "border-indigo-600 text-indigo-600" : "border-transparent text-slate-500 hover:text-slate-700"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "channels" && (
        <div className="space-y-5">
          {/* Charts row */}
          <div className="grid lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
              <h3 className="font-semibold text-slate-700 mb-4">Revenue Share by Channel</h3>
              {loadingCh ? <div className="h-48 flex items-center justify-center text-slate-400 text-sm">Loading…</div> : (
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" outerRadius={85} dataKey="value" nameKey="name" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false} fontSize={11}>
                      {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v: number) => fmtMoney(v)} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
              <h3 className="font-semibold text-slate-700 mb-4">Room Nights by Channel</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={channels.slice(0, 7)} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
                  <YAxis type="category" dataKey="source" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={120} tickFormatter={fmtSource} />
                  <Tooltip formatter={(v: number) => [v, "Room Nights"]} labelFormatter={fmtSource} />
                  <Bar dataKey="roomNights" fill="#10b981" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-100">
                <tr className="text-left text-xs text-slate-400 uppercase tracking-wide">
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3">Bookings</th>
                  <th className="px-4 py-3">Room Nights</th>
                  <th className="px-4 py-3">Revenue</th>
                  <th className="px-4 py-3">Avg ADR</th>
                  <th className="px-4 py-3">Share</th>
                  <th className="px-4 py-3">OTA Commission</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {channels.map((c, i) => (
                  <tr key={c.source} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-3 w-3 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                        <span className="font-medium text-slate-800">{fmtSource(c.source)}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">{c.bookings}</td>
                    <td className="px-4 py-3">{c.roomNights}</td>
                    <td className="px-4 py-3 font-semibold">{fmtMoney(c.revenue)}</td>
                    <td className="px-4 py-3">{fmtMoney(c.avgADR)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${c.sharePercent}%`, backgroundColor: COLORS[i % COLORS.length] }} />
                        </div>
                        <span className="text-xs text-slate-500">{c.sharePercent.toFixed(1)}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-red-500">{c.otaCommission > 0 ? fmtMoney(c.otaCommission) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "los" && (
        <div className="space-y-5">
          {/* LOS KPIs */}
          {los && (
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-white rounded-xl border border-slate-100 p-4 shadow-sm text-center">
                <p className="text-2xl font-bold text-indigo-600">{los.avgLos.toFixed(1)}</p>
                <p className="text-xs text-slate-500 mt-1">Average Length of Stay</p>
              </div>
              <div className="bg-white rounded-xl border border-slate-100 p-4 shadow-sm text-center">
                <p className="text-2xl font-bold text-slate-800">{losDist.reduce((s, d) => s + d.count, 0)}</p>
                <p className="text-xs text-slate-500 mt-1">Total Bookings Analyzed</p>
              </div>
              <div className="bg-white rounded-xl border border-slate-100 p-4 shadow-sm text-center">
                <p className="text-2xl font-bold text-emerald-600">
                  {losDist.sort((a, b) => b.avgRevenue - a.avgRevenue)[0]?.label ?? "—"}
                </p>
                <p className="text-xs text-slate-500 mt-1">Highest Avg Revenue LOS</p>
              </div>
            </div>
          )}

          {/* LOS chart */}
          <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
            <h3 className="font-semibold text-slate-700 mb-4">LOS Distribution</h3>
            {loadingLos ? <div className="h-52 flex items-center justify-center text-slate-400 text-sm">Loading…</div> : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={losDist}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                  <YAxis yAxisId="left"  tick={{ fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} tickLine={false} axisLine={false}
                    tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
                  <Tooltip />
                  <Legend />
                  <Bar yAxisId="left"  dataKey="count"      fill="#4f46e5" radius={[4, 4, 0, 0]} name="Bookings" />
                  <Bar yAxisId="right" dataKey="avgRevenue" fill="#10b981" radius={[4, 4, 0, 0]} name="Avg Revenue" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Suggestions */}
          {los?.suggestions && los.suggestions.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-semibold text-slate-700">LOS Optimization Suggestions</h3>
              {los.suggestions.map((s, i) => (
                <div key={i} className="flex items-start gap-3 bg-amber-50 border border-amber-100 rounded-xl p-4">
                  <Lightbulb className="h-5 w-5 text-amber-500 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-amber-800">{s}</p>
                </div>
              ))}
            </div>
          )}

          {/* LOS detail table */}
          <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-100">
                <tr className="text-left text-xs text-slate-400 uppercase tracking-wide">
                  <th className="px-4 py-3">LOS Bucket</th>
                  <th className="px-4 py-3">Bookings</th>
                  <th className="px-4 py-3">Revenue</th>
                  <th className="px-4 py-3">Avg Revenue</th>
                  <th className="px-4 py-3">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {losDist.map(d => (
                  <tr key={d.label} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium">{d.label}</td>
                    <td className="px-4 py-3">{d.count}</td>
                    <td className="px-4 py-3">{fmtMoney(d.revenue)}</td>
                    <td className="px-4 py-3 font-semibold">{fmtMoney(d.avgRevenue)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-20 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${d.sharePercent}%` }} />
                        </div>
                        <span className="text-xs text-slate-400">{d.sharePercent.toFixed(1)}%</span>
                      </div>
                    </td>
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
