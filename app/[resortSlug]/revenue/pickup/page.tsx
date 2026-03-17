"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer,
} from "recharts";
import { TrendingUp, TrendingDown, BedDouble, DollarSign, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function addDays(d: Date, n: number) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
function fmtMoney(v: number) { return `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`; }

type Window = 7 | 14 | 30;

function VarBadge({ pct }: { pct: number | null }) {
  if (pct === null) return <span className="text-xs text-slate-400">—</span>;
  const up = pct >= 0;
  return (
    <span className={`flex items-center gap-1 text-xs font-semibold ${up ? "text-emerald-600" : "text-red-500"}`}>
      {up ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
      {up ? "+" : ""}{pct.toFixed(1)}%
    </span>
  );
}

export default function PickupReportPage() {
  const [windowDays, setWindowDays] = useState<Window>(7);
  const [targetFrom, setTargetFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [targetTo,   setTargetTo]   = useState(() => addDays(new Date(), 90).toISOString().slice(0, 10));

  const { data, isLoading } = api.revenue.getPickupReport.useQuery({
    windowDays,
    targetFrom: new Date(targetFrom),
    targetTo:   new Date(targetTo),
  });

  const ty = data?.thisYear  ?? { bookings: 0, revenue: 0, roomNights: 0 };
  const ly = data?.lastYear  ?? { bookings: 0, revenue: 0, roomNights: 0 };
  const vr = data?.variance  ?? { bookings: null, revenue: null, roomNights: null };
  const daily = data?.daily  ?? [];

  return (
    <div className="p-6 space-y-6 max-w-6xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Pickup Report</h1>
        <p className="text-sm text-slate-500 mt-0.5">Bookings made in the last N days vs. the same window last year</p>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap gap-4 items-end">
        <div>
          <Label className="text-xs">Booking window</Label>
          <div className="flex gap-1 bg-slate-100 rounded-lg p-1 mt-1">
            {([7, 14, 30] as Window[]).map(w => (
              <button key={w} onClick={() => setWindowDays(w)}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${windowDays === w ? "bg-white text-slate-800 shadow-sm" : "text-slate-500"}`}>
                {w}d
              </button>
            ))}
          </div>
        </div>
        <div><Label className="text-xs">Arrival from</Label><Input type="date" value={targetFrom} onChange={e => setTargetFrom(e.target.value)} className="w-36 mt-1" /></div>
        <div><Label className="text-xs">Arrival to</Label><Input type="date" value={targetTo} onChange={e => setTargetTo(e.target.value)} className="w-36 mt-1" /></div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Bookings",     ty: ty.bookings,    ly: ly.bookings,    vr: vr.bookings,    prefix: "",  icon: Users },
          { label: "Revenue",      ty: ty.revenue,     ly: ly.revenue,     vr: vr.revenue,     prefix: "₹", icon: DollarSign },
          { label: "Room Nights",  ty: ty.roomNights,  ly: ly.roomNights,  vr: vr.roomNights,  prefix: "",  icon: BedDouble },
        ].map(({ label, ty: tVal, ly: lVal, vr: vVal, prefix, icon: Icon }) => (
          <div key={label} className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs text-slate-500 uppercase tracking-wide font-medium">{label}</p>
              <Icon className="h-4 w-4 text-slate-400" />
            </div>
            <p className="text-2xl font-bold text-slate-800">{prefix}{tVal.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</p>
            <p className="text-xs text-slate-400 mt-1">vs. {prefix}{lVal.toLocaleString("en-IN", { maximumFractionDigits: 0 })} LY</p>
            <div className="mt-2"><VarBadge pct={vVal} /></div>
          </div>
        ))}
      </div>

      {/* Chart */}
      <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
        <h3 className="font-semibold text-slate-700 mb-4">Daily Bookings — This Year vs. Last Year</h3>
        {isLoading ? (
          <div className="h-52 flex items-center justify-center text-slate-400 text-sm">Loading…</div>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={daily}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false}
                tickFormatter={v => v.slice(5)} interval={Math.max(0, Math.floor(daily.length / 10) - 1)} />
              <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="thisYear" fill="#4f46e5" radius={[3, 3, 0, 0]} name="This Year" />
              <Bar dataKey="lastYear" fill="#94a3b8" radius={[3, 3, 0, 0]} name="Last Year" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Daily table */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100"><h3 className="font-semibold text-slate-700">Daily Breakdown</h3></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr className="text-left text-xs text-slate-400 uppercase tracking-wide">
                <th className="px-4 py-3">Date Booked</th>
                <th className="px-4 py-3">This Year</th>
                <th className="px-4 py-3">Last Year</th>
                <th className="px-4 py-3">Revenue (TY)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {daily.slice(0, 30).map(d => (
                <tr key={d.date} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-medium">{d.date}</td>
                  <td className="px-4 py-2.5">{d.thisYear}</td>
                  <td className="px-4 py-2.5 text-slate-400">{d.lastYear}</td>
                  <td className="px-4 py-2.5">{fmtMoney(d.revenueThisYear)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
