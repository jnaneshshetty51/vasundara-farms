"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Package, AlertTriangle, TrendingDown, BarChart3 } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell,
} from "recharts";

type Range = "7d" | "30d" | "90d";

function getRange(r: Range) {
  const to = new Date(); to.setHours(23, 59, 59, 999);
  const from = new Date(); from.setHours(0, 0, 0, 0);
  from.setDate(from.getDate() - (r === "7d" ? 6 : r === "30d" ? 29 : 89));
  return { from, to };
}

const CONSUMPTION_COLORS = ["#4f46e5","#10b981","#f59e0b","#ef4444","#8b5cf6","#06b6d4","#84cc16","#f97316","#ec4899","#14b8a6"];

function KPI({ label, value, icon: Icon, color, danger }: { label: string; value: string | number; icon: React.ElementType; color: string; danger?: boolean }) {
  return (
    <div className={`bg-white rounded-xl border p-5 ${danger ? "border-red-200" : "border-slate-200"}`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm text-slate-500">{label}</span>
        <div className={`w-8 h-8 rounded-lg ${color} flex items-center justify-center`}>
          <Icon className="h-4 w-4 text-white" />
        </div>
      </div>
      <p className={`text-2xl font-bold ${danger ? "text-red-600" : "text-slate-900"}`}>{value}</p>
    </div>
  );
}

export default function InventoryReportPage() {
  const [range, setRange] = useState<Range>("30d");
  const { from, to } = getRange(range);
  const { data, isLoading } = api.report.getInventoryStats.useQuery({ from, to });

  const consumptionData = (data?.topConsumption ?? []).map((item, i) => ({
    name: item.name.length > 16 ? item.name.slice(0, 14) + "…" : item.name,
    consumed: Math.round(item.consumed),
    fill: CONSUMPTION_COLORS[i % CONSUMPTION_COLORS.length],
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Inventory Report</h1>
          <p className="text-sm text-slate-500 mt-1">Stock levels, consumption, and low-stock alerts</p>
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
        <KPI label="Total Items" value={data?.totalItems ?? 0} icon={Package} color="bg-indigo-500" />
        <KPI label="Low Stock Items" value={data?.lowStockCount ?? 0} icon={AlertTriangle} color="bg-red-500" danger={(data?.lowStockCount ?? 0) > 0} />
        <KPI label="Top Consumed" value={consumptionData[0]?.name ?? "—"} icon={TrendingDown} color="bg-amber-500" />
        <KPI label="Tracking Categories" value={consumptionData.length} icon={BarChart3} color="bg-violet-500" />
      </div>

      {isLoading ? (
        <div className="text-center py-16 text-slate-400">Loading…</div>
      ) : (
        <>
          {/* Top consumption chart */}
          {consumptionData.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <h2 className="text-base font-semibold text-slate-800 mb-4">Top Consumed Items</h2>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={consumptionData} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: "#94a3b8" }} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} width={100} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }} formatter={(v: number | undefined) => [v ?? 0, "Units consumed"]} />
                  <Bar dataKey="consumed" radius={[0, 4, 4, 0]}>
                    {consumptionData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Low stock table */}
          {(data?.lowStockItems ?? []).length > 0 && (
            <div className="bg-white rounded-xl border border-red-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-red-100 bg-red-50 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-red-500" />
                <h2 className="text-base font-semibold text-red-800">Low Stock Alerts</h2>
                <Badge variant="destructive" className="ml-auto">{data?.lowStockCount} items</Badge>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Item</th>
                      <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Current Stock</th>
                      <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Reorder Level</th>
                      <th className="text-right px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Unit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data?.lowStockItems ?? []).map((item) => (
                      <tr key={item.id} className="hover:bg-red-50">
                        <td className="px-6 py-3 font-medium text-slate-800">{item.name}</td>
                        <td className="px-4 py-3 text-right font-bold text-red-600">{item.currentStock}</td>
                        <td className="px-4 py-3 text-right text-slate-500">{item.reorderLevel}</td>
                        <td className="px-6 py-3 text-right text-slate-500">{item.unit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {consumptionData.length === 0 && (data?.lowStockItems ?? []).length === 0 && (
            <div className="text-center py-16 text-slate-400">
              <Package className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>No inventory activity recorded for this period</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
