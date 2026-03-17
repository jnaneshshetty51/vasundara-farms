"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import {
  Plug, Plus, Trash2, RefreshCw, CheckCircle2, XCircle, AlertCircle,
  Clock, Eye, EyeOff, Globe,
} from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const OTA_CHANNELS = [
  { code: "BOOKING_COM",  name: "Booking.com",   color: "bg-blue-600",    description: "World's largest OTA" },
  { code: "EXPEDIA",      name: "Expedia",        color: "bg-yellow-500",  description: "Expedia Group (Hotels.com, Vrbo)" },
  { code: "AIRBNB",       name: "Airbnb",         color: "bg-rose-500",    description: "Home & hotel sharing" },
  { code: "AGODA",        name: "Agoda",          color: "bg-red-600",     description: "Strong in Asia-Pacific" },
  { code: "MAKEMYTRIP",   name: "MakeMyTrip",     color: "bg-orange-500",  description: "India's leading OTA" },
  { code: "HOTELS_COM",   name: "Hotels.com",     color: "bg-blue-800",    description: "Expedia group property" },
  { code: "TRIVAGO",      name: "Trivago",        color: "bg-cyan-500",    description: "Meta-search engine" },
  { code: "GOIBIBO",      name: "Goibibo",        color: "bg-purple-600",  description: "India travel OTA" },
  { code: "CLEARTRIP",    name: "Cleartrip",      color: "bg-teal-600",    description: "India & Middle East" },
  { code: "GDS_SABRE",    name: "Sabre GDS",      color: "bg-slate-700",   description: "Global Distribution System" },
  { code: "GDS_AMADEUS",  name: "Amadeus GDS",    color: "bg-indigo-700",  description: "Global Distribution System" },
  { code: "CUSTOM",       name: "Custom Channel", color: "bg-slate-500",   description: "Custom API integration" },
];

function SyncBadge({ status }: { status: string }) {
  const map: Record<string, { icon: React.ElementType; color: string; label: string }> = {
    IDLE:    { icon: Clock,        color: "text-slate-400",   label: "Not synced" },
    SYNCING: { icon: RefreshCw,    color: "text-blue-500",    label: "Syncing…" },
    SUCCESS: { icon: CheckCircle2, color: "text-emerald-600", label: "Synced" },
    FAILED:  { icon: XCircle,      color: "text-red-500",     label: "Failed" },
    PARTIAL: { icon: AlertCircle,  color: "text-amber-500",   label: "Partial" },
  };
  const s = map[status] ?? map.IDLE;
  const Icon = s.icon;
  return <span className={`flex items-center gap-1 text-xs ${s.color}`}><Icon className="h-3.5 w-3.5" />{s.label}</span>;
}

export default function ConnectionsPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();
  const utils = api.useUtils();

  const { data: connections = [], isLoading } = api.channel.listConnections.useQuery();
  const [addOpen, setAddOpen] = useState(false);
  const [showCreds, setShowCreds] = useState<Record<string, boolean>>({});
  const [form, setForm] = useState({
    channelCode: "BOOKING_COM",
    channelName: "Booking.com",
    hotelId: "",
    propertyId: "",
    apiKey: "",
    apiSecret: "",
    autoSync: true,
  });

  const createConn = api.channel.createConnection.useMutation({
    onSuccess: () => {
      utils.channel.listConnections.invalidate();
      setAddOpen(false);
      setForm({ channelCode: "BOOKING_COM", channelName: "Booking.com", hotelId: "", propertyId: "", apiKey: "", apiSecret: "", autoSync: true });
      toast.success("Channel connected");
    },
    onError: (e) => toast.error(e.message),
  });

  const updateConn = api.channel.updateConnection.useMutation({
    onSuccess: () => { utils.channel.listConnections.invalidate(); toast.success("Updated"); },
    onError: (e) => toast.error(e.message),
  });

  const deleteConn = api.channel.deleteConnection.useMutation({
    onSuccess: () => { utils.channel.listConnections.invalidate(); toast.success("Channel removed"); },
    onError: (e) => toast.error(e.message),
  });

  const triggerSync = api.channel.triggerSync.useMutation({
    onSuccess: (log) => {
      utils.channel.listConnections.invalidate();
      toast.success(`${log.syncType} sync: ${log.status}`);
    },
    onError: (e) => toast.error(e.message),
  });

  const connectedCodes = new Set((connections as any[]).map((c: any) => c.channelCode));
  const availableChannels = OTA_CHANNELS.filter(ch => !connectedCodes.has(ch.code));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Channel Connections</h1>
          <p className="text-sm text-slate-500 mt-1">Connect your property to OTAs and distribution channels</p>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2"><Plus className="h-4 w-4" /> Add Channel</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader><DialogTitle>Connect New Channel</DialogTitle></DialogHeader>
            <div className="space-y-4 mt-2">
              <div className="space-y-1.5">
                <Label className="text-xs">OTA / Channel *</Label>
                <select
                  value={form.channelCode}
                  onChange={(e) => {
                    const ch = OTA_CHANNELS.find(c => c.code === e.target.value);
                    setForm(f => ({ ...f, channelCode: e.target.value, channelName: ch?.name ?? e.target.value }));
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {availableChannels.map(ch => (
                    <option key={ch.code} value={ch.code}>{ch.name}</option>
                  ))}
                </select>
              </div>
              {form.channelCode === "CUSTOM" && (
                <div className="space-y-1.5">
                  <Label className="text-xs">Channel Name *</Label>
                  <Input placeholder="My Custom Channel" value={form.channelName}
                    onChange={e => setForm(f => ({ ...f, channelName: e.target.value }))} />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Hotel ID</Label>
                  <Input placeholder="12345678" value={form.hotelId}
                    onChange={e => setForm(f => ({ ...f, hotelId: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Property ID</Label>
                  <Input placeholder="PROP-001" value={form.propertyId}
                    onChange={e => setForm(f => ({ ...f, propertyId: e.target.value }))} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">API Key / Username</Label>
                <Input type="password" placeholder="••••••••" value={form.apiKey}
                  onChange={e => setForm(f => ({ ...f, apiKey: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">API Secret / Password</Label>
                <Input type="password" placeholder="••••••••" value={form.apiSecret}
                  onChange={e => setForm(f => ({ ...f, apiSecret: e.target.value }))} />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.autoSync}
                  onChange={e => setForm(f => ({ ...f, autoSync: e.target.checked }))}
                  className="rounded" />
                Enable automatic sync
              </label>
              <div className="bg-amber-50 border border-amber-100 rounded-lg p-3 text-xs text-amber-700">
                🔒 Credentials are stored encrypted. Configure room & rate mappings after connecting.
              </div>
              <Button className="w-full" onClick={() => createConn.mutate({
                channelCode: form.channelCode as any,
                channelName: form.channelName,
                hotelId: form.hotelId || undefined,
                propertyId: form.propertyId || undefined,
                credentials: { apiKey: form.apiKey, apiSecret: form.apiSecret },
                autoSync: form.autoSync,
              })} disabled={createConn.isPending}>
                {createConn.isPending ? "Connecting…" : "Connect Channel"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1,2,3].map(i => <div key={i} className="h-32 bg-slate-100 rounded-xl animate-pulse" />)}
        </div>
      ) : (connections as any[]).length === 0 ? (
        <div className="text-center py-20 text-slate-400">
          <Plug className="h-10 w-10 mx-auto mb-3 text-slate-300" />
          <p className="font-medium">No channels connected</p>
          <p className="text-xs mt-1">Click "Add Channel" to start distributing your inventory</p>
        </div>
      ) : (
        <div className="space-y-4">
          {(connections as any[]).map((conn: any) => {
            const meta = OTA_CHANNELS.find(c => c.code === conn.channelCode);
            return (
              <div key={conn.id} className="bg-white rounded-xl border border-slate-200 p-5">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-xl ${meta?.color ?? "bg-slate-500"} flex items-center justify-center text-white font-bold text-sm`}>
                      {conn.channelName.substring(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-slate-900">{conn.channelName}</p>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${conn.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                          {conn.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <div className="flex gap-3 mt-0.5 text-xs text-slate-400">
                        {conn.hotelId && <span>Hotel ID: {conn.hotelId}</span>}
                        {conn.propertyId && <span>Property: {conn.propertyId}</span>}
                        <span>{conn._count?.roomMappings ?? 0} room maps</span>
                        <span>{conn._count?.rateMappings ?? 0} rate maps</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <SyncBadge status={conn.lastSyncStatus} />
                    <Button size="sm" variant="outline" className="gap-1 text-xs"
                      onClick={() => triggerSync.mutate({ channelConnectionId: conn.id, syncType: "FULL" })}
                      disabled={triggerSync.isPending}>
                      <RefreshCw className="h-3.5 w-3.5" /> Sync All
                    </Button>
                    <Button size="sm" variant="outline"
                      onClick={() => updateConn.mutate({ id: conn.id, isActive: !conn.isActive })}
                      disabled={updateConn.isPending}>
                      {conn.isActive ? "Deactivate" : "Activate"}
                    </Button>
                    <Button size="sm" variant="outline" className="text-red-500 hover:text-red-600"
                      onClick={() => {
                        if (!confirm(`Remove ${conn.channelName}?`)) return;
                        deleteConn.mutate({ id: conn.id });
                      }}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                {conn.lastSyncMessage && (
                  <p className="mt-3 text-xs text-slate-400 border-t border-slate-50 pt-2">{conn.lastSyncMessage}</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Available Channels to Connect */}
      {availableChannels.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wider mb-3">Available Channels</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {availableChannels.map(ch => (
              <button key={ch.code}
                onClick={() => {
                  setForm(f => ({ ...f, channelCode: ch.code, channelName: ch.name }));
                  setAddOpen(true);
                }}
                className="bg-white rounded-xl border border-slate-200 hover:border-indigo-300 p-4 text-left transition-all hover:shadow-sm">
                <div className={`w-8 h-8 rounded-lg ${ch.color} text-white text-xs font-bold flex items-center justify-center mb-2`}>
                  {ch.name.substring(0, 2)}
                </div>
                <p className="font-medium text-xs text-slate-900">{ch.name}</p>
                <p className="text-xs text-slate-400 mt-0.5">{ch.description}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
