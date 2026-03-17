"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format, subDays } from "date-fns";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

const COLORS = ["#6366f1", "#8b5cf6", "#ec4899", "#f97316", "#eab308", "#22c55e", "#06b6d4", "#3b82f6"];

function KPICard({ label, value, sub, color = "text-gray-900" }: {
  label: string;
  value: string | number;
  sub?: string;
  color?: string;
}) {
  return (
    <Card>
      <CardContent className="pt-5 pb-5">
        <p className="text-xs text-gray-500 uppercase tracking-wide">{label}</p>
        <p className={`text-2xl font-bold mt-1 ${color}`}>{value}</p>
        {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      </CardContent>
    </Card>
  );
}

export default function ReportsPage() {
  const today = new Date();
  const thirtyDaysAgo = subDays(today, 30);

  const { data: occupancy } = api.report.getOccupancy.useQuery({
    from: thirtyDaysAgo,
    to: today,
  });

  const { data: revenue } = api.report.getRevenue.useQuery({
    from: thirtyDaysAgo,
    to: today,
  });

  const { data: dailySummary } = api.report.getDailySummary.useQuery({ date: today });
  const { data: guestStats } = api.report.getGuestStats.useQuery();
  const { data: resStats } = api.report.getReservationStats.useQuery({
    from: thirtyDaysAgo,
    to: today,
  });

  // Average KPIs over 30 days
  const avgOccupancy = occupancy?.length
    ? occupancy.reduce((s, d) => s + d.occupancyRate, 0) / occupancy.length
    : 0;
  const avgADR = occupancy?.length
    ? occupancy.reduce((s, d) => s + d.adr, 0) / occupancy.length
    : 0;
  const avgRevPAR = occupancy?.length
    ? occupancy.reduce((s, d) => s + d.revPAR, 0) / occupancy.length
    : 0;
  const totalRevenue30d = revenue?.reduce((s, d) => s + d.totalRevenue, 0) ?? 0;

  const occupancyChartData = occupancy?.map((d) => ({
    date: format(new Date(d.date), "dd MMM"),
    "Occupancy %": Number(d.occupancyRate.toFixed(1)),
    ADR: Number(d.adr.toFixed(0)),
    RevPAR: Number(d.revPAR.toFixed(0)),
  })) ?? [];

  const revenueChartData = revenue?.map((d) => ({
    date: format(new Date(d.date), "dd MMM"),
    "Room Revenue": Number(d.roomRevenue.toFixed(0)),
    "F&B Revenue": Number(d.fbRevenue.toFixed(0)),
    Other: Number(d.otherRevenue.toFixed(0)),
  })) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Reports</h2>
        <p className="text-sm text-gray-500 mt-1">Performance analytics for the last 30 days</p>
      </div>

      {/* Today's summary */}
      {dailySummary && (
        <div>
          <p className="text-sm font-semibold text-gray-500 mb-3 uppercase tracking-wide">Today — {format(today, "dd MMMM yyyy")}</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KPICard label="Arrivals" value={dailySummary.arrivals} />
            <KPICard label="Departures" value={dailySummary.departures} />
            <KPICard label="In-House" value={dailySummary.inHouse} />
            <KPICard label="Collected" value={`₹${dailySummary.totalCollected.toLocaleString("en-IN")}`} color="text-green-700" />
          </div>
          {dailySummary.auditLog && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 mt-3">
              <KPICard label="Total Revenue" value={`₹${dailySummary.auditLog.totalRevenue.toLocaleString("en-IN")}`} color="text-indigo-700" />
              <KPICard label="Occupancy" value={`${dailySummary.auditLog.occupancyRate.toFixed(1)}%`} />
              <KPICard label="ADR" value={`₹${dailySummary.auditLog.adr.toLocaleString("en-IN")}`} />
              <KPICard label="RevPAR" value={`₹${dailySummary.auditLog.revPAR.toLocaleString("en-IN")}`} />
            </div>
          )}
        </div>
      )}

      <Tabs defaultValue="occupancy">
        <TabsList>
          <TabsTrigger value="occupancy">Occupancy & KPIs</TabsTrigger>
          <TabsTrigger value="revenue">Revenue</TabsTrigger>
          <TabsTrigger value="guests">Guests</TabsTrigger>
          <TabsTrigger value="reservations">Reservations</TabsTrigger>
        </TabsList>

        {/* Occupancy tab */}
        <TabsContent value="occupancy" className="mt-4 space-y-4">
          {/* 30-day averages */}
          <div className="grid grid-cols-3 gap-3">
            <KPICard label="30-Day Avg Occupancy" value={`${avgOccupancy.toFixed(1)}%`} />
            <KPICard label="30-Day Avg ADR" value={`₹${avgADR.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`} />
            <KPICard label="30-Day Avg RevPAR" value={`₹${avgRevPAR.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`} />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Occupancy % — Last 30 Days</CardTitle>
            </CardHeader>
            <CardContent>
              {occupancyChartData.length === 0 ? (
                <div className="py-12 text-center text-gray-400 text-sm">
                  No audit data available. Run the night audit to populate reports.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={occupancyChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11 }} tickLine={false} domain={[0, 100]} />
                    <Tooltip formatter={(value) => [`${value}%`, "Occupancy"]} />
                    <Line
                      type="monotone"
                      dataKey="Occupancy %"
                      stroke="#6366f1"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">ADR & RevPAR — Last 30 Days</CardTitle>
            </CardHeader>
            <CardContent>
              {occupancyChartData.length === 0 ? (
                <div className="py-12 text-center text-gray-400 text-sm">No audit data yet</div>
              ) : (
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={occupancyChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11 }} tickLine={false} />
                    <Tooltip formatter={(value) => [`₹${Number(value).toLocaleString("en-IN")}`]} />
                    <Line type="monotone" dataKey="ADR" stroke="#8b5cf6" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="RevPAR" stroke="#06b6d4" strokeWidth={2} dot={false} />
                    <Legend />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Revenue tab */}
        <TabsContent value="revenue" className="mt-4 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <KPICard label="Total Revenue (30D)" value={`₹${totalRevenue30d.toLocaleString("en-IN")}`} color="text-indigo-700" />
            <KPICard
              label="Room Revenue (30D)"
              value={`₹${(revenue?.reduce((s, d) => s + d.roomRevenue, 0) ?? 0).toLocaleString("en-IN")}`}
            />
            <KPICard
              label="F&B Revenue (30D)"
              value={`₹${(revenue?.reduce((s, d) => s + d.fbRevenue, 0) ?? 0).toLocaleString("en-IN")}`}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Revenue Breakdown — Last 30 Days</CardTitle>
            </CardHeader>
            <CardContent>
              {revenueChartData.length === 0 ? (
                <div className="py-12 text-center text-gray-400 text-sm">No revenue data yet. Run night audits to see data.</div>
              ) : (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={revenueChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11 }} tickLine={false} />
                    <Tooltip formatter={(v) => [`₹${Number(v).toLocaleString("en-IN")}`]} />
                    <Legend />
                    <Bar dataKey="Room Revenue" fill="#6366f1" radius={[2, 2, 0, 0]} />
                    <Bar dataKey="F&B Revenue" fill="#f97316" radius={[2, 2, 0, 0]} />
                    <Bar dataKey="Other" fill="#22c55e" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Guests tab */}
        <TabsContent value="guests" className="mt-4 space-y-4">
          {guestStats && (
            <>
              <div className="grid grid-cols-3 gap-3">
                <KPICard label="Total Guests" value={guestStats.total} />
                <KPICard label="VIP Guests" value={guestStats.vip} color="text-amber-600" />
                <KPICard label="Blacklisted" value={guestStats.blacklisted} color="text-red-600" />
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Loyalty Tier Distribution</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={220}>
                      <PieChart>
                        <Pie
                          data={guestStats.byTier.map((t) => ({ name: t.tier, value: t.count }))}
                          cx="50%"
                          cy="50%"
                          outerRadius={80}
                          dataKey="value"
                          label={({ name, value }) => `${name} (${value})`}
                          labelLine={false}
                        >
                          {guestStats.byTier.map((_, i) => (
                            <Cell key={i} fill={COLORS[i % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Top Nationalities</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {guestStats.byNationality.length === 0 ? (
                      <p className="text-center text-gray-400 py-8 text-sm">No nationality data</p>
                    ) : (
                      <div className="space-y-2">
                        {guestStats.byNationality.map((n) => (
                          <div key={n.nationality} className="flex items-center justify-between">
                            <span className="text-sm text-gray-700">{n.nationality}</span>
                            <div className="flex items-center gap-3">
                              <div className="w-24 h-2 bg-gray-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-indigo-500 rounded-full"
                                  style={{ width: `${Math.min(100, (n.count / (guestStats.byNationality[0]?.count ?? 1)) * 100)}%` }}
                                />
                              </div>
                              <span className="text-sm font-medium text-gray-600 w-8 text-right">{n.count}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </TabsContent>

        {/* Reservations tab */}
        <TabsContent value="reservations" className="mt-4">
          {resStats && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">By Status (30 Days)</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {resStats.byStatus.map((s) => (
                      <div key={s.status} className="flex justify-between items-center py-1.5">
                        <span className="text-sm text-gray-600">{s.status.replace(/_/g, " ")}</span>
                        <span className="font-semibold text-gray-900">{s.count}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">By Booking Source (30 Days)</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {resStats.bySource.map((s) => (
                      <div key={s.source} className="flex items-center justify-between py-1.5">
                        <span className="text-sm text-gray-600">{s.source.replace(/_/g, " ")}</span>
                        <div className="flex items-center gap-3">
                          <div className="w-20 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-indigo-500 rounded-full"
                              style={{ width: `${Math.min(100, (s.count / (resStats.bySource[0]?.count ?? 1)) * 100)}%` }}
                            />
                          </div>
                          <span className="font-semibold text-gray-900 w-6 text-right">{s.count}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
