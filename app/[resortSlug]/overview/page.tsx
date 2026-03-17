"use client";

import { api } from "@/lib/trpc/client";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  BedDouble,
  Users,
  TrendingUp,
  CalendarCheck,
  CalendarX,
  Wrench,
  Layers,
  Moon,
  Plus,
  DoorOpen,
  BarChart3,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const iconBg: Record<string, string> = {
  blue: "bg-blue-50 text-blue-600",
  purple: "bg-purple-50 text-purple-600",
  violet: "bg-violet-50 text-violet-600",
  emerald: "bg-emerald-50 text-emerald-600",
  green: "bg-green-50 text-green-600",
  orange: "bg-orange-50 text-orange-600",
  red: "bg-red-50 text-red-600",
  yellow: "bg-yellow-50 text-yellow-600",
  indigo: "bg-indigo-50 text-indigo-600",
  slate: "bg-slate-100 text-slate-400",
};

interface KPICardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ElementType;
  color?: keyof typeof iconBg;
  bar?: number; // 0-100 progress bar
  barColor?: string;
}

function KPICard({ title, value, subtitle, icon: Icon, color = "indigo", bar, barColor }: KPICardProps) {
  const cls = iconBg[color] ?? iconBg.indigo;
  return (
    <Card className="overflow-hidden">
      <CardContent className="pt-5 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{title}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900 truncate">{value}</p>
            {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
          </div>
          <div className={cn("rounded-xl p-2.5 flex-shrink-0", cls.split(" ")[0])}>
            <Icon className={cn("h-5 w-5", cls.split(" ")[1])} />
          </div>
        </div>
        {bar !== undefined && (
          <div className="mt-3 h-1.5 rounded-full bg-slate-100">
            <div
              className={cn("h-1.5 rounded-full transition-all", barColor ?? "bg-indigo-500")}
              style={{ width: `${Math.min(100, Math.max(0, bar))}%` }}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function StatTile({
  label,
  value,
  icon: Icon,
  iconCls,
}: {
  label: string;
  value: number;
  icon: React.ElementType;
  iconCls: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className={cn("rounded-lg p-2", iconCls.split(" ")[0])}>
        <Icon className={cn("h-4 w-4", iconCls.split(" ")[1])} />
      </div>
      <div>
        <p className="text-xl font-bold text-slate-900">{value}</p>
        <p className="text-xs text-slate-500">{label}</p>
      </div>
    </div>
  );
}

export default function OverviewPage() {
  const params = useParams();
  const resortSlug = params.resortSlug as string;

  const { data: stats, isLoading } = api.resort.getDashboardStats.useQuery();

  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardContent className="pt-5 pb-4">
                <div className="h-20 animate-pulse bg-slate-100 rounded-lg" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardContent className="pt-5 pb-4">
                <div className="h-16 animate-pulse bg-slate-100 rounded-lg" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  const occupancyPct = stats?.occupancyRate ?? 0;
  const barColor =
    occupancyPct >= 80 ? "bg-emerald-500" : occupancyPct >= 50 ? "bg-yellow-500" : "bg-red-400";

  return (
    <div className="space-y-5">
      {/* Night audit badge */}
      {stats?.lastAudit && (
        <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-medium text-emerald-700">
          <Moon className="h-3.5 w-3.5" />
          Last night audit: {new Date(stats.lastAudit.businessDate).toLocaleDateString("en-IN", {
            weekday: "short", day: "numeric", month: "short",
          })}
        </div>
      )}

      {/* Primary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Occupancy"
          value={`${occupancyPct}%`}
          subtitle={`${stats?.occupiedRooms ?? 0} of ${stats?.totalRooms ?? 0} rooms`}
          icon={BedDouble}
          color="blue"
          bar={occupancyPct}
          barColor={barColor}
        />
        <KPICard
          title="ADR"
          value={stats?.adr ? `₹${Number(stats.adr).toLocaleString("en-IN")}` : "—"}
          subtitle="Average Daily Rate"
          icon={TrendingUp}
          color="purple"
        />
        <KPICard
          title="RevPAR"
          value={stats?.revPAR ? `₹${Number(stats.revPAR).toLocaleString("en-IN")}` : "—"}
          subtitle="Revenue Per Available Room"
          icon={TrendingUp}
          color="violet"
        />
        <KPICard
          title="In-House Guests"
          value={stats?.occupiedRooms ?? 0}
          subtitle="Currently checked in"
          icon={Users}
          color="emerald"
        />
      </div>

      {/* Today's activity */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold text-slate-700 uppercase tracking-wide">
            Today's Activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
            <StatTile
              label="Arrivals"
              value={stats?.todayArrivals ?? 0}
              icon={CalendarCheck}
              iconCls="bg-green-50 text-green-600"
            />
            <StatTile
              label="Departures"
              value={stats?.todayDepartures ?? 0}
              icon={CalendarX}
              iconCls="bg-orange-50 text-orange-600"
            />
            <StatTile
              label="Open Work Orders"
              value={stats?.openWorkOrders ?? 0}
              icon={Wrench}
              iconCls={(stats?.openWorkOrders ?? 0) > 0 ? "bg-red-50 text-red-600" : "bg-slate-100 text-slate-400"}
            />
            <StatTile
              label="Pending HK Tasks"
              value={stats?.pendingHKTasks ?? 0}
              icon={Layers}
              iconCls={(stats?.pendingHKTasks ?? 0) > 0 ? "bg-yellow-50 text-yellow-600" : "bg-slate-100 text-slate-400"}
            />
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold text-slate-700 uppercase tracking-wide">
            Quick Actions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              {
                label: "New Reservation",
                href: `/${resortSlug}/reservations/new`,
                icon: Plus,
                cls: "bg-indigo-600 text-white hover:bg-indigo-700",
              },
              {
                label: "Check In Guest",
                href: `/${resortSlug}/front-desk/arrivals`,
                icon: DoorOpen,
                cls: "bg-green-600 text-white hover:bg-green-700",
              },
              {
                label: "Room Rack",
                href: `/${resortSlug}/front-desk`,
                icon: BedDouble,
                cls: "bg-blue-600 text-white hover:bg-blue-700",
              },
              {
                label: "Night Audit",
                href: `/${resortSlug}/billing/night-audit`,
                icon: BarChart3,
                cls: "bg-purple-600 text-white hover:bg-purple-700",
              },
            ].map((action) => {
              const ActionIcon = action.icon;
              return (
                <Link
                  key={action.label}
                  href={action.href}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-colors shadow-sm",
                    action.cls
                  )}
                >
                  <ActionIcon className="h-4 w-4" />
                  {action.label}
                </Link>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
