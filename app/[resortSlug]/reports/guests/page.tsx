"use client";

import { api } from "@/lib/trpc/client";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Users, Star, ShieldAlert, Globe, Award } from "lucide-react";

const TIER_COLORS: Record<string, string> = {
  STANDARD: "#94a3b8",
  SILVER: "#94a3b8",
  GOLD: "#f59e0b",
  PLATINUM: "#6366f1",
  DIAMOND: "#06b6d4",
};

const TIER_LABELS: Record<string, string> = {
  STANDARD: "Standard",
  SILVER: "Silver",
  GOLD: "Gold",
  PLATINUM: "Platinum",
  DIAMOND: "Diamond",
};

const NATIONALITY_COLORS = [
  "#4f46e5", "#10b981", "#f59e0b", "#ef4444",
  "#8b5cf6", "#06b6d4", "#ec4899", "#84cc16",
  "#f97316", "#6366f1",
];

function StatCard({
  label,
  value,
  icon: Icon,
  color,
  sub,
}: {
  label: string;
  value: number | string;
  icon: React.ElementType;
  color: string;
  sub?: string;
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

export default function GuestsReportPage() {
  const { data, isLoading } = api.report.getGuestStats.useQuery();

  if (isLoading) {
    return <div className="text-center py-16 text-slate-400">Loading…</div>;
  }

  if (!data) {
    return <div className="text-center py-16 text-slate-400">No data available</div>;
  }

  const vipPercent = data.total > 0 ? ((data.vip / data.total) * 100).toFixed(1) : "0";

  const tierChartData = data.byTier.map((t) => ({
    name: TIER_LABELS[t.tier] ?? t.tier,
    value: t.count,
    tier: t.tier,
  }));

  const nationalityData = data.byNationality.slice(0, 10).map((n, i) => ({
    nationality: n.nationality,
    count: n.count,
    fill: NATIONALITY_COLORS[i % NATIONALITY_COLORS.length],
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Guest Statistics</h1>
        <p className="text-sm text-slate-500 mt-1">
          Guest profile breakdown, loyalty tiers, and geographic distribution
        </p>
      </div>

      {/* Top KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Guests"
          value={data.total.toLocaleString()}
          icon={Users}
          color="bg-indigo-500"
        />
        <StatCard
          label="VIP Guests"
          value={data.vip.toLocaleString()}
          sub={`${vipPercent}% of all guests`}
          icon={Star}
          color="bg-amber-500"
        />
        <StatCard
          label="Blacklisted"
          value={data.blacklisted.toLocaleString()}
          sub="Blocked from bookings"
          icon={ShieldAlert}
          color="bg-red-500"
        />
        <StatCard
          label="Nationalities"
          value={data.byNationality.length}
          sub="Unique countries"
          icon={Globe}
          color="bg-emerald-500"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Loyalty tier distribution */}
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <div className="flex items-center gap-2 mb-5">
            <Award className="h-5 w-5 text-amber-500" />
            <h2 className="text-base font-semibold text-slate-800">Loyalty Tier Distribution</h2>
          </div>
          {tierChartData.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-slate-400">No data</div>
          ) : (
            <div className="flex items-center gap-6">
              <PieChart width={160} height={160}>
                <Pie
                  data={tierChartData}
                  cx={75}
                  cy={75}
                  innerRadius={45}
                  outerRadius={70}
                  dataKey="value"
                  stroke="none"
                >
                  {tierChartData.map((entry) => (
                    <Cell
                      key={entry.tier}
                      fill={TIER_COLORS[entry.tier] ?? "#94a3b8"}
                    />
                  ))}
                </Pie>
              </PieChart>
              <div className="space-y-2.5 flex-1">
                {tierChartData
                  .sort((a, b) => b.value - a.value)
                  .map((t) => (
                    <div key={t.tier} className="flex items-center gap-2">
                      <div
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ background: TIER_COLORS[t.tier] ?? "#94a3b8" }}
                      />
                      <span className="text-sm text-slate-600 flex-1">{t.name}</span>
                      <span className="text-sm font-semibold text-slate-900">{t.value}</span>
                      <span className="text-xs text-slate-400 w-10 text-right">
                        {data.total > 0 ? ((t.value / data.total) * 100).toFixed(0) : 0}%
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* Top nationalities */}
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <div className="flex items-center gap-2 mb-5">
            <Globe className="h-5 w-5 text-emerald-500" />
            <h2 className="text-base font-semibold text-slate-800">Top Nationalities</h2>
          </div>
          {nationalityData.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-slate-400">
              No nationality data
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={nationalityData}
                layout="vertical"
                margin={{ top: 0, right: 12, bottom: 0, left: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="nationality"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  tickLine={false}
                  axisLine={false}
                  width={70}
                />
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
                  formatter={(v: number | undefined) => [v ?? 0, "Guests"]}
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                  {nationalityData.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Full nationality table */}
      {data.byNationality.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-800">Guest Nationality Breakdown</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">
                    Rank
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">
                    Nationality
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">
                    Guests
                  </th>
                  <th className="text-right px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">
                    Share
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.byNationality.map((n, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="px-6 py-3 text-slate-400 text-xs">#{i + 1}</td>
                    <td className="px-4 py-3 text-slate-700 font-medium">{n.nationality}</td>
                    <td className="px-4 py-3 text-right text-slate-700">{n.count}</td>
                    <td className="px-6 py-3 text-right text-slate-500">
                      {data.total > 0 ? ((n.count / data.total) * 100).toFixed(1) : 0}%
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
