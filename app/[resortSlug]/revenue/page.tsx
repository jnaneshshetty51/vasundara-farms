"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import {
  TrendingUp, TrendingDown, BedDouble, DollarSign, BarChart3,
  Users, ArrowRight,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

type Range = "7d" | "30d" | "90d";

const RANGE_DAYS: Record<Range, number> = { "7d": 7, "30d": 30, "90d": 90 };

function addDays(d: Date, n: number) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }

function KpiCard({ label, value, yoy, prefix = "", icon: Icon, color }: {
  label: string; value: number; yoy: number | null; prefix?: string; icon: React.ElementType; color: string;
}) {
  const up = yoy !== null && yoy >= 0;
  return (
    <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</p>
        <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${color}`}>
          <Icon className="h-4 w-4 text-white" />
        </div>
      </div>
      <p className="text-2xl font-bold text-slate-800">{prefix}{value.toLocaleString("en-IN", { maximumFractionDigits: 1 })}</p>
      {yoy !== null && (
        <div className={`flex items-center gap-1 mt-2 text-xs font-medium ${up ? "text-emerald-600" : "text-red-500"}`}>
          {up ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
          <span>{up ? "+" : ""}{yoy.toFixed(1)}% YoY</span>
        </div>
      )}
    </div>
  );
}

export default function RevenueDashboardPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();
  const [range, setRange] = useState<Range>("30d");

  const to   = new Date();
  const from = addDays(to, -RANGE_DAYS[range]);

  const { data, isLoading } = api.revenue.getDashboard.useQuery({ from, to });
  const { data: channelData = [] } = api.revenue.getChannelContribution.useQuery({ from, to });

  const sub = [
    { label: "Competitor Rates",  href: "competitors", desc: "Rate parity intelligence",  icon: BarChart3 },
    { label: "Dynamic Pricing",   href: "pricing",     desc: "AI-powered suggestions",    icon: TrendingUp },
    { label: "Demand Forecast",   href: "forecast",    desc: "90-day occupancy forecast", icon: TrendingUp },
    { label: "Rate Strategy",     href: "strategy",    desc: "Bulk rate calendar",        icon: BedDouble },
    { label: "Pickup Report",     href: "pickup",      desc: "Bookings vs. last year",    icon: Users },
    { label: "Pace Report",       href: "pace",        desc: "Booking curve analysis",    icon: BarChart3 },
    { label: "Channel & LOS",     href: "channels",    desc: "Source mix + LOS tips",     icon: DollarSign },
  ];

  const trend = data?.trend ?? [];
  const channelTop5 = channelData.slice(0, 5);

  return (
    <div className="p-6 space-y-6 max-w-7xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Revenue Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">Real-time performance & strategy</p>
        </div>
        <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
          {(["7d", "30d", "90d"] as Range[]).map(r => (
            <button key={r} onClick={() => setRange(r)}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${range === r ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}>
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="RevPAR"     value={data?.current.revPAR ?? 0}    yoy={data?.yoy.revPAR ?? null}    prefix="₹" icon={TrendingUp}  color="bg-indigo-500" />
        <KpiCard label="ADR"        value={data?.current.adr ?? 0}        yoy={data?.yoy.adr ?? null}        prefix="₹" icon={DollarSign}  color="bg-emerald-500" />
        <KpiCard label="Occupancy"  value={data?.current.occupancy ?? 0}  yoy={data?.yoy.occupancy ?? null}  prefix=""  icon={BedDouble}   color="bg-amber-500" />
        <KpiCard label="Room Revenue" value={data?.current.revenue ?? 0}  yoy={data?.yoy.revenue ?? null}    prefix="₹" icon={BarChart3}   color="bg-violet-500" />
      </div>

      {/* Pickup pills */}
      {data?.pickup && (
        <div className="flex gap-3">
          <div className="bg-indigo-50 rounded-xl px-4 py-3 text-center">
            <p className="text-2xl font-bold text-indigo-700">{data.pickup.next7Days}</p>
            <p className="text-xs text-indigo-500 font-medium">Arrivals next 7d</p>
          </div>
          <div className="bg-indigo-50 rounded-xl px-4 py-3 text-center">
            <p className="text-2xl font-bold text-indigo-700">{data.pickup.next30Days}</p>
            <p className="text-xs text-indigo-500 font-medium">Arrivals next 30d</p>
          </div>
        </div>
      )}

      {/* Charts row */}
      <div className="grid lg:grid-cols-2 gap-5">
        {/* RevPAR & Occupancy trend */}
        <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
          <h3 className="font-semibold text-slate-700 mb-4">RevPAR & Occupancy Trend</h3>
          {isLoading ? (
            <div className="h-48 flex items-center justify-center text-slate-400 text-sm">Loading…</div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false}
                  tickFormatter={v => v.slice(5)} />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} unit="%" />
                <Tooltip />
                <Legend />
                <Line yAxisId="left"  type="monotone" dataKey="revPAR"    stroke="#4f46e5" strokeWidth={2} dot={false} name="RevPAR (₹)" />
                <Line yAxisId="right" type="monotone" dataKey="occupancy" stroke="#10b981" strokeWidth={2} dot={false} name="Occupancy %" />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Channel revenue */}
        <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
          <h3 className="font-semibold text-slate-700 mb-4">Revenue by Channel</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={channelTop5} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
              <YAxis type="category" dataKey="source" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={110}
                tickFormatter={v => v.replace(/_/g, " ")} />
              <Tooltip formatter={(v: number) => [`₹${v.toLocaleString("en-IN")}`, "Revenue"]} />
              <Bar dataKey="revenue" fill="#4f46e5" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Quick-links grid */}
      <div>
        <h3 className="font-semibold text-slate-700 mb-3">Revenue Tools</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {sub.map(({ label, href, desc, icon: Icon }) => (
            <Link
              key={href}
              href={`/${resortSlug}/revenue/${href}`}
              className="bg-white border border-slate-100 rounded-xl p-4 hover:shadow-md hover:border-indigo-200 transition-all group"
            >
              <div className="h-9 w-9 rounded-lg bg-indigo-50 flex items-center justify-center mb-3 group-hover:bg-indigo-100 transition-colors">
                <Icon className="h-4.5 w-4.5 text-indigo-600" />
              </div>
              <p className="font-semibold text-slate-800 text-sm">{label}</p>
              <p className="text-xs text-slate-400 mt-0.5">{desc}</p>
              <div className="flex items-center gap-1 mt-2 text-xs text-indigo-600 font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                Open <ArrowRight className="h-3 w-3" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
