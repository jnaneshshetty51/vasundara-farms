"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, LineChart, Line,
} from "recharts";
import { BarChart2, TrendingUp, Users, DollarSign, Calendar, Utensils } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { subDays, format, startOfDay, endOfDay } from "date-fns";

const COLORS = ["#4f46e5", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];

const OUTLET_TYPE_LABELS: Record<string, string> = {
  RESTAURANT: "Restaurant", BAR: "Bar", POOL_BAR: "Pool Bar",
  ROOM_SERVICE: "Room Service", BANQUET: "Banquet", CAFE: "Café",
};

export default function FBReportsPage() {
  const [range, setRange] = useState("7");
  const [outletFilter, setOutletFilter] = useState("ALL");

  const from = startOfDay(subDays(new Date(), parseInt(range) - 1));
  const to = endOfDay(new Date());

  const { data: outlets = [] } = api.fb.getOutlets.useQuery();
  const { data: reports = [], isLoading } = api.fb.getOutletReport.useQuery({
    from,
    to,
    outletId: outletFilter === "ALL" ? undefined : outletFilter,
  });

  const totalRevenue = (reports as any[]).reduce((s, r) => s + r.totalRevenue, 0);
  const totalCovers = (reports as any[]).reduce((s, r) => s + r.totalCovers, 0);
  const totalOrders = (reports as any[]).reduce((s, r) => s + r.totalOrders, 0);
  const totalRoomCharge = (reports as any[]).reduce((s, r) => s + r.roomCharge, 0);
  const avgCheck = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  const revenueByOutlet = (reports as any[]).map((r, i) => ({
    name: r.outlet.name,
    revenue: Math.round(r.totalRevenue),
    covers: r.totalCovers,
    orders: r.totalOrders,
    color: COLORS[i % COLORS.length]!,
  }));

  const paymentSplit = [
    { name: "Room Charge", value: Math.round(totalRoomCharge) },
    { name: "Cash / Card", value: Math.round(totalRevenue - totalRoomCharge) },
  ].filter((d) => d.value > 0);

  // Hourly data (merge all outlets)
  const hourlyMap: Record<number, number> = {};
  (reports as any[]).forEach((r) => {
    Object.entries(r.hourly as Record<string, number>).forEach(([h, v]) => {
      const hour = parseInt(h);
      hourlyMap[hour] = (hourlyMap[hour] ?? 0) + v;
    });
  });
  const hourlyData = Array.from({ length: 24 }, (_, h) => ({
    hour: h < 12 ? `${h === 0 ? 12 : h}am` : h === 12 ? "12pm" : `${h - 12}pm`,
    revenue: Math.round(hourlyMap[h] ?? 0),
  })).filter((d, i) => i >= 6 && i <= 23);

  const kpis = [
    { label: "Total Revenue", value: `₹${totalRevenue.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`, icon: DollarSign, color: "text-indigo-600", bg: "bg-indigo-50" },
    { label: "Total Orders",  value: totalOrders.toString(), icon: Utensils, color: "text-emerald-600", bg: "bg-emerald-50" },
    { label: "Covers",        value: totalCovers.toString(), icon: Users, color: "text-amber-600", bg: "bg-amber-50" },
    { label: "Avg Check",     value: `₹${Math.round(avgCheck).toLocaleString()}`, icon: TrendingUp, color: "text-purple-600", bg: "bg-purple-50" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BarChart2 className="h-6 w-6 text-indigo-600" /> F&B Reports
          </h1>
          <p className="text-sm text-slate-500 mt-1">Revenue, covers and outlet performance</p>
        </div>
        <div className="flex gap-2">
          <Select value={outletFilter} onValueChange={setOutletFilter}>
            <SelectTrigger className="w-44 h-9">
              <SelectValue placeholder="All Outlets" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Outlets</SelectItem>
              {(outlets as any[]).map((o: any) => (
                <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={range} onValueChange={setRange}>
            <SelectTrigger className="w-36 h-9">
              <Calendar className="h-4 w-4 mr-1" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">Today</SelectItem>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="14">Last 14 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="bg-white rounded-xl border border-slate-200 p-4">
            <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center mb-3`}>
              <Icon className={`h-5 w-5 ${color}`} />
            </div>
            <p className={`text-3xl font-black ${color}`}>{value}</p>
            <p className="text-sm font-medium text-slate-600 mt-1">{label}</p>
          </div>
        ))}
      </div>

      {isLoading ? (
        <div className="h-64 bg-slate-100 rounded-xl animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

          {/* Revenue by Outlet */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="font-semibold text-slate-900 mb-4">Revenue by Outlet</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={revenueByOutlet}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: number | undefined) => [`₹${(v ?? 0).toLocaleString()}`, "Revenue"]} />
                <Bar dataKey="revenue" radius={[6, 6, 0, 0]}>
                  {revenueByOutlet.map((entry, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Payment mix */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="font-semibold text-slate-900 mb-4">Payment Split</h3>
            {paymentSplit.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={paymentSplit} dataKey="value" nameKey="name"
                    cx="50%" cy="50%" outerRadius={80}
                    label={({ name, percent }: { name?: string; percent?: number }) =>
                      `${name ?? ""} ${((percent ?? 0) * 100).toFixed(0)}%`}>
                    {paymentSplit.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number | undefined) => `₹${(v ?? 0).toLocaleString()}`} />
                </PieChart>
              </ResponsiveContainer>
            ) : <div className="h-52 flex items-center justify-center text-slate-400 text-sm">No data</div>}
          </div>

          {/* Hourly revenue heatmap */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 lg:col-span-2">
            <h3 className="font-semibold text-slate-900 mb-4">Revenue by Hour of Day</h3>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={hourlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="hour" tick={{ fontSize: 10 }} interval={1} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: number | undefined) => [`₹${(v ?? 0).toLocaleString()}`, "Revenue"]} />
                <Bar dataKey="revenue" fill="#4f46e5" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Outlet table */}
          {revenueByOutlet.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden lg:col-span-2">
              <div className="px-5 py-3 border-b border-slate-100 bg-slate-50">
                <h3 className="font-semibold text-slate-900">Outlet Breakdown</h3>
              </div>
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-2.5 text-left font-semibold">Outlet</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Orders</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Covers</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Avg Check</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Revenue</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Room Charge</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(reports as any[]).map((r: any) => (
                    <tr key={r.outlet.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-medium text-slate-900">{r.outlet.name}
                        <span className="ml-2 text-xs text-slate-400">{OUTLET_TYPE_LABELS[r.outlet.type] ?? r.outlet.type}</span>
                      </td>
                      <td className="px-5 py-3 text-right">{r.totalOrders}</td>
                      <td className="px-5 py-3 text-right">{r.totalCovers}</td>
                      <td className="px-5 py-3 text-right">₹{Math.round(r.avgCheck).toLocaleString()}</td>
                      <td className="px-5 py-3 text-right font-semibold text-slate-900">₹{Math.round(r.totalRevenue).toLocaleString()}</td>
                      <td className="px-5 py-3 text-right text-indigo-600">₹{Math.round(r.roomCharge).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50 font-semibold text-slate-900 border-t-2 border-slate-200">
                  <tr>
                    <td className="px-5 py-3">Total</td>
                    <td className="px-5 py-3 text-right">{totalOrders}</td>
                    <td className="px-5 py-3 text-right">{totalCovers}</td>
                    <td className="px-5 py-3 text-right">₹{Math.round(avgCheck).toLocaleString()}</td>
                    <td className="px-5 py-3 text-right">₹{Math.round(totalRevenue).toLocaleString()}</td>
                    <td className="px-5 py-3 text-right text-indigo-600">₹{Math.round(totalRoomCharge).toLocaleString()}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}

      {!isLoading && (reports as any[]).length === 0 && (
        <div className="text-center py-16 text-slate-400">
          <BarChart2 className="h-12 w-12 mx-auto mb-3 text-slate-300" />
          <p className="font-medium">No sales data for this period</p>
        </div>
      )}
    </div>
  );
}
