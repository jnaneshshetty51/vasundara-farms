"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import {
  Globe, RefreshCw, CheckCircle2, XCircle, AlertCircle, Clock,
  BarChart3, Settings, Map, Lock, Layers, ArrowRight, Plug,
} from "lucide-react";

const CHANNEL_LOGOS: Record<string, string> = {
  BOOKING_COM: "B.",
  EXPEDIA: "E.",
  AIRBNB: "A.",
  AGODA: "AG.",
  MAKEMYTRIP: "MMT",
  HOTELS_COM: "H.",
  TRIVAGO: "TV.",
  GOIBIBO: "GI.",
  CLEARTRIP: "CT.",
  GDS_SABRE: "SB.",
  GDS_AMADEUS: "AM.",
  CUSTOM: "C.",
};

const CHANNEL_COLORS: Record<string, string> = {
  BOOKING_COM: "bg-blue-600",
  EXPEDIA: "bg-yellow-500",
  AIRBNB: "bg-rose-500",
  AGODA: "bg-red-600",
  MAKEMYTRIP: "bg-orange-500",
  HOTELS_COM: "bg-blue-800",
  TRIVAGO: "bg-cyan-500",
  GOIBIBO: "bg-purple-600",
  CLEARTRIP: "bg-teal-600",
  GDS_SABRE: "bg-slate-700",
  GDS_AMADEUS: "bg-indigo-700",
  CUSTOM: "bg-slate-500",
};

function SyncBadge({ status }: { status: string }) {
  const map: Record<string, { icon: React.ElementType; color: string; label: string }> = {
    IDLE:    { icon: Clock,          color: "text-slate-400",   label: "Not synced" },
    SYNCING: { icon: RefreshCw,      color: "text-blue-500 animate-spin", label: "Syncing…" },
    SUCCESS: { icon: CheckCircle2,   color: "text-emerald-600", label: "Synced" },
    FAILED:  { icon: XCircle,        color: "text-red-500",     label: "Failed" },
    PARTIAL: { icon: AlertCircle,    color: "text-amber-500",   label: "Partial" },
  };
  const s = map[status] ?? map.IDLE;
  const Icon = s.icon;
  return (
    <span className={`flex items-center gap-1 text-xs font-medium ${s.color}`}>
      <Icon className="h-3.5 w-3.5" />{s.label}
    </span>
  );
}

export default function ChannelManagerDashboard() {
  const { resortSlug } = useParams<{ resortSlug: string }>();
  const utils = api.useUtils();

  const { data: connections = [], isLoading } = api.channel.listConnections.useQuery();
  const { data: syncLogs = [] } = api.channel.getSyncLogs.useQuery({ limit: 10 });

  const triggerSync = api.channel.triggerSync.useMutation({
    onSuccess: (log) => {
      utils.channel.listConnections.invalidate();
      utils.channel.getSyncLogs.invalidate();
      toast.success(`${log.syncType} sync completed`);
    },
    onError: (e) => toast.error(e.message),
  });

  const activeConnections = (connections as any[]).filter((c: any) => c.isActive);
  const totalMappedRooms = (connections as any[]).reduce((s: number, c: any) => s + (c._count?.roomMappings ?? 0), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Globe className="h-6 w-6 text-indigo-600" /> Channel Manager
          </h1>
          <p className="text-sm text-slate-500 mt-1">Manage OTA connections, rates, availability, and restrictions</p>
        </div>
        <Link href={`/${resortSlug}/channel-manager/connections`}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-colors">
          <Plug className="h-4 w-4" /> Add Channel
        </Link>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Connected Channels", value: activeConnections.length, icon: Globe, color: "text-indigo-600 bg-indigo-50" },
          { label: "Room Mappings", value: totalMappedRooms, icon: Map, color: "text-emerald-600 bg-emerald-50" },
          { label: "Last 24h Syncs", value: (syncLogs as any[]).filter((l: any) => new Date(l.createdAt) > new Date(Date.now() - 86400000)).length, icon: RefreshCw, color: "text-blue-600 bg-blue-50" },
          { label: "Failed Syncs", value: (syncLogs as any[]).filter((l: any) => l.status === "FAILED").length, icon: XCircle, color: "text-red-600 bg-red-50" },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white rounded-xl border border-slate-200 p-4">
            <div className={`w-9 h-9 rounded-lg ${kpi.color} flex items-center justify-center mb-2`}>
              <kpi.icon className="h-4 w-4" />
            </div>
            <p className="text-2xl font-bold text-slate-900">{kpi.value}</p>
            <p className="text-xs text-slate-500 mt-0.5">{kpi.label}</p>
          </div>
        ))}
      </div>

      {/* Quick Links */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: "Connections", href: "connections", icon: Plug },
          { label: "Room Mapping", href: "mapping", icon: Map },
          { label: "Rate Parity", href: "rates", icon: BarChart3 },
          { label: "Restrictions", href: "restrictions", icon: Lock },
          { label: "Analytics", href: "analytics", icon: Layers },
          { label: "Overbooking", href: "overbooking", icon: Settings },
        ].map((item) => (
          <Link key={item.href}
            href={`/${resortSlug}/channel-manager/${item.href}`}
            className="bg-white rounded-xl border border-slate-200 hover:border-indigo-300 hover:shadow-sm p-4 flex flex-col items-center gap-2 text-center transition-all group">
            <item.icon className="h-5 w-5 text-slate-400 group-hover:text-indigo-600 transition-colors" />
            <span className="text-xs font-medium text-slate-600 group-hover:text-indigo-700">{item.label}</span>
          </Link>
        ))}
      </div>

      {/* Connected Channels */}
      <div>
        <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wider mb-3">Connected Channels</h2>
        {isLoading ? (
          <div className="space-y-3">
            {[1,2,3].map(i => <div key={i} className="h-20 bg-slate-100 rounded-xl animate-pulse" />)}
          </div>
        ) : (connections as any[]).length === 0 ? (
          <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-400">
            <Globe className="h-8 w-8 mx-auto mb-2 text-slate-300" />
            <p className="font-medium text-sm">No channels connected yet</p>
            <p className="text-xs mt-1">Connect Booking.com, Expedia, Airbnb and more to distribute inventory</p>
            <Link href={`/${resortSlug}/channel-manager/connections`}
              className="mt-4 inline-flex items-center gap-1.5 bg-indigo-600 text-white text-xs font-semibold px-4 py-2 rounded-lg hover:bg-indigo-700">
              <Plug className="h-3.5 w-3.5" /> Get Started
            </Link>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(connections as any[]).map((conn: any) => (
              <div key={conn.id} className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-lg ${CHANNEL_COLORS[conn.channelCode] ?? "bg-slate-500"} flex items-center justify-center text-white text-xs font-bold`}>
                      {CHANNEL_LOGOS[conn.channelCode] ?? "?"}
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-slate-900">{conn.channelName}</p>
                      <p className="text-xs text-slate-400">
                        {conn._count?.roomMappings ?? 0} room{conn._count?.roomMappings !== 1 ? "s" : ""} mapped
                      </p>
                    </div>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                    conn.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
                  }`}>
                    {conn.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <SyncBadge status={conn.lastSyncStatus} />
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => triggerSync.mutate({ channelConnectionId: conn.id, syncType: "FULL" })}
                      disabled={triggerSync.isPending || conn.lastSyncStatus === "SYNCING"}
                      className="text-xs text-slate-500 hover:text-indigo-600 disabled:opacity-40 flex items-center gap-1"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Sync
                    </button>
                    <Link href={`/${resortSlug}/channel-manager/connections`}
                      className="text-xs text-indigo-600 hover:underline flex items-center gap-0.5">
                      Manage <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
                {conn.lastSyncAt && (
                  <p className="text-[10px] text-slate-400 mt-2">
                    Last: {new Date(conn.lastSyncAt).toLocaleString()}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Sync Logs */}
      {(syncLogs as any[]).length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wider mb-3">Recent Sync Activity</h2>
          <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-50">
            {(syncLogs as any[]).slice(0, 8).map((log: any) => (
              <div key={log.id} className="flex items-center gap-3 px-4 py-3">
                <SyncBadge status={log.status} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-slate-700 truncate">
                    {log.channelConnection?.channelName} — {log.syncType}
                  </p>
                  {log.message && <p className="text-xs text-slate-400 truncate">{log.message}</p>}
                </div>
                <span className="text-[10px] text-slate-400 flex-shrink-0">
                  {new Date(log.createdAt).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
