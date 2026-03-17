"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import { TrendingUp, TrendingDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function addDays(d: Date, n: number) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
function fmtMoney(v: number) { return `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`; }

export default function PaceReportPage() {
  const now = new Date();
  const [targetFrom, setTargetFrom] = useState(() => now.toISOString().slice(0, 10));
  const [targetTo,   setTargetTo]   = useState(() => addDays(now, 90).toISOString().slice(0, 10));
  const [horizon, setHorizon]       = useState<30 | 60 | 90>(90);

  const computedFrom = new Date(targetFrom);
  const computedTo   = addDays(now, horizon);

  const { data = [], isLoading } = api.revenue.getPaceReport.useQuery({
    targetFrom: computedFrom,
    targetTo:   computedTo,
  });

  const total = data.reduce((s, b) => s + b.thisYear, 0) || 1;
  const earlyBookings = data.filter(b => ["0-7d", "8-14d"].includes(b.bucket)).reduce((s, b) => s + b.thisYear, 0);
  const earlyPct = (earlyBookings / total) * 100;

  const insight =
    earlyPct > 60 ? "Most guests book within 14 days — focus on last-minute promotions." :
    earlyPct < 20 ? "Strong advance booking pace — consider early-bird discounts to capture more." :
    "Healthy mix of advance and last-minute bookings.";

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Pace Report</h1>
        <p className="text-sm text-slate-500 mt-0.5">Booking curve — how far in advance guests book</p>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap gap-4 items-end">
        <div>
          <Label className="text-xs">Arrival window</Label>
          <div className="flex gap-1 bg-slate-100 rounded-lg p-1 mt-1">
            {([30, 60, 90] as const).map(h => (
              <button key={h} onClick={() => setHorizon(h)}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${horizon === h ? "bg-white text-slate-800 shadow-sm" : "text-slate-500"}`}>
                Next {h}d
              </button>
            ))}
          </div>
        </div>
        <div><Label className="text-xs">Override from</Label><Input type="date" value={targetFrom} onChange={e => setTargetFrom(e.target.value)} className="w-36 mt-1" /></div>
      </div>

      {/* Insight banner */}
      <div className="bg-indigo-50 border border-indigo-100 rounded-xl px-5 py-3 text-sm text-indigo-800 font-medium flex items-start gap-2">
        <TrendingUp className="h-4 w-4 mt-0.5 flex-shrink-0" />
        <span><strong>{earlyPct.toFixed(0)}%</strong> of bookings arrive within 14 days. {insight}</span>
      </div>

      {/* Chart */}
      <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
        <h3 className="font-semibold text-slate-700 mb-4">Booking Pace by Days-in-Advance</h3>
        {isLoading ? (
          <div className="h-52 flex items-center justify-center text-slate-400 text-sm">Loading…</div>
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="bucket" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="thisYear" fill="#4f46e5" radius={[4, 4, 0, 0]} name="This Year" />
              <Bar dataKey="lastYear" fill="#94a3b8" radius={[4, 4, 0, 0]} name="Last Year" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100"><h3 className="font-semibold text-slate-700">Bucket Breakdown</h3></div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-100">
            <tr className="text-left text-xs text-slate-400 uppercase tracking-wide">
              <th className="px-4 py-3">Days in Advance</th>
              <th className="px-4 py-3">This Year</th>
              <th className="px-4 py-3">Last Year</th>
              <th className="px-4 py-3">Revenue</th>
              <th className="px-4 py-3">Share</th>
              <th className="px-4 py-3">YoY</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {data.map(b => {
              const yoy = b.lastYear > 0 ? ((b.thisYear - b.lastYear) / b.lastYear) * 100 : null;
              return (
                <tr key={b.bucket} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium">{b.bucket}</td>
                  <td className="px-4 py-3 font-semibold">{b.thisYear}</td>
                  <td className="px-4 py-3 text-slate-400">{b.lastYear}</td>
                  <td className="px-4 py-3">{fmtMoney(b.revenue)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${b.sharePercent}%` }} />
                      </div>
                      <span className="text-xs text-slate-500">{b.sharePercent.toFixed(1)}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {yoy !== null ? (
                      <span className={`flex items-center gap-1 text-xs font-semibold ${yoy >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                        {yoy >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                        {yoy >= 0 ? "+" : ""}{yoy.toFixed(1)}%
                      </span>
                    ) : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
