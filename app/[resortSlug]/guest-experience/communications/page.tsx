"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import {
  MessageSquare, Mail, Phone, Send, Filter,
  CheckCircle2, XCircle, Clock, RefreshCw, BellRing,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { format } from "date-fns";

const CHANNEL_CFG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  EMAIL:     { label: "Email",     color: "bg-blue-100 text-blue-700",    icon: Mail         },
  SMS:       { label: "SMS",       color: "bg-green-100 text-green-700",  icon: Phone        },
  WHATSAPP:  { label: "WhatsApp",  color: "bg-emerald-100 text-emerald-700", icon: MessageSquare },
  APP_PUSH:  { label: "App Push",  color: "bg-purple-100 text-purple-700", icon: BellRing    },
};

const TYPE_LABELS: Record<string, string> = {
  PRE_ARRIVAL: "Pre-Arrival",
  IN_STAY:     "In-Stay",
  POST_STAY:   "Post-Stay",
  MARKETING:   "Marketing",
  NPS:         "NPS Request",
};

const STATUS_CFG: Record<string, { color: string; icon: React.ElementType }> = {
  SENT:      { color: "bg-slate-100 text-slate-600",  icon: Clock        },
  DELIVERED: { color: "bg-blue-100 text-blue-700",    icon: CheckCircle2 },
  READ:      { color: "bg-green-100 text-green-700",  icon: CheckCircle2 },
  FAILED:    { color: "bg-red-100 text-red-700",      icon: XCircle      },
};

export default function CommunicationsPage() {
  const [channelFilter, setChannelFilter] = useState("ALL");
  const [typeFilter, setTypeFilter]       = useState("ALL");
  const [composeOpen, setComposeOpen]     = useState(false);
  const [preArrivalOpen, setPreArrivalOpen] = useState(false);

  const [form, setForm] = useState({
    reservationId: "", channel: "EMAIL" as const, type: "IN_STAY" as const,
    subject: "", body: "",
  });

  const { data: comms = [], isLoading, refetch } = api.loyalty.getCommunications.useQuery({
    channel: channelFilter !== "ALL" ? channelFilter : undefined,
    type:    typeFilter    !== "ALL" ? typeFilter    : undefined,
    limit: 100,
  }, { refetchInterval: 30_000 });

  const { data: preArrivalPending = [] } = api.spa.getPreArrivalPending.useQuery(undefined, {
    refetchInterval: 60_000,
  });

  const log = api.loyalty.logCommunication.useMutation({
    onSuccess: () => {
      void refetch();
      toast.success("Communication logged");
      setComposeOpen(false);
      setForm({ reservationId: "", channel: "EMAIL", type: "IN_STAY", subject: "", body: "" });
    },
    onError: (e) => toast.error(e.message),
  });

  const markSent = api.spa.sendPreArrivalPrompt.useMutation({
    onSuccess: () => toast.success("Pre-arrival prompt marked as sent"),
    onError: (e) => toast.error(e.message),
  });

  const stats = {
    total:     comms.length,
    delivered: comms.filter((c: any) => c.status === "DELIVERED").length,
    read:      comms.filter((c: any) => c.status === "READ").length,
    failed:    comms.filter((c: any) => c.status === "FAILED").length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <MessageSquare className="h-6 w-6 text-indigo-600" /> Guest Communications
          </h1>
          <p className="text-sm text-slate-500 mt-1">Pre-arrival, in-stay, and post-stay communication log</p>
        </div>
        <div className="flex gap-2">
          {(preArrivalPending as any[]).length > 0 && (
            <Button variant="outline" className="gap-2 h-9 border-amber-300 text-amber-700 bg-amber-50"
              onClick={() => setPreArrivalOpen(true)}>
              <BellRing className="h-4 w-4" />
              {(preArrivalPending as any[]).length} Pre-Arrival Pending
            </Button>
          )}
          <Button className="gap-2 h-9" onClick={() => setComposeOpen(true)}>
            <Send className="h-4 w-4" /> Log Communication
          </Button>
        </div>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Sent",  value: stats.total,     color: "text-slate-700" },
          { label: "Delivered",   value: stats.delivered, color: "text-blue-600"  },
          { label: "Read",        value: stats.read,      color: "text-green-600" },
          { label: "Failed",      value: stats.failed,    color: "text-red-600"   },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-white rounded-xl border border-slate-200 p-4">
            <p className={`text-3xl font-black ${color}`}>{value}</p>
            <p className="text-sm text-slate-500 mt-1">{label}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <Select value={channelFilter} onValueChange={setChannelFilter}>
          <SelectTrigger className="w-36 h-9">
            <SelectValue placeholder="Channel" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Channels</SelectItem>
            {Object.entries(CHANNEL_CFG).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-40 h-9">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Types</SelectItem>
            {Object.entries(TYPE_LABELS).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="ghost" size="sm" onClick={() => void refetch()}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      {/* List */}
      {isLoading ? (
        <div className="space-y-3">{[1,2,3,4,5].map((i) => (
          <div key={i} className="h-16 bg-slate-100 rounded-xl animate-pulse" />
        ))}</div>
      ) : (comms as any[]).length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <MessageSquare className="h-12 w-12 mx-auto mb-3 text-slate-300" />
          <p className="font-medium">No communications logged yet</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {(comms as any[]).map((c: any) => {
            const chCfg  = CHANNEL_CFG[c.channel]  ?? CHANNEL_CFG.EMAIL!;
            const stCfg  = STATUS_CFG[c.status]    ?? STATUS_CFG.SENT!;
            const ChIcon = chCfg.icon;
            const StIcon = stCfg.icon;
            return (
              <div key={c.id} className="flex items-start gap-4 px-5 py-3">
                <div className={`mt-0.5 flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${chCfg.color}`}>
                  <ChIcon className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-slate-900 text-sm">
                      {c.guest ? `${c.guest.firstName} ${c.guest.lastName}` : "Unknown Guest"}
                    </p>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${chCfg.color}`}>{chCfg.label}</span>
                    <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                      {TYPE_LABELS[c.type] ?? c.type}
                    </span>
                    <span className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${stCfg.color}`}>
                      <StIcon className="h-3 w-3" />
                      {c.status}
                    </span>
                  </div>
                  {c.subject && <p className="text-xs font-medium text-slate-700 mt-0.5">{c.subject}</p>}
                  <p className="text-xs text-slate-400 truncate">{c.body}</p>
                </div>
                <p className="text-xs text-slate-400 flex-shrink-0">
                  {format(new Date(c.sentAt), "dd MMM HH:mm")}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Compose dialog */}
      <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Log Communication</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Reservation ID (optional)</Label>
              <Input placeholder="cld..." value={form.reservationId}
                onChange={(e) => setForm((f) => ({ ...f, reservationId: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Channel</Label>
                <Select value={form.channel} onValueChange={(v: any) => setForm((f) => ({ ...f, channel: v }))}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(CHANNEL_CFG).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Type</Label>
                <Select value={form.type} onValueChange={(v: any) => setForm((f) => ({ ...f, type: v }))}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(TYPE_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Subject (Email only)</Label>
              <Input placeholder="Subject line" value={form.subject}
                onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Body *</Label>
              <Textarea rows={3} placeholder="Message content…" value={form.body}
                onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setComposeOpen(false)}>Cancel</Button>
            <Button
              disabled={!form.body.trim() || log.isPending}
              onClick={() => log.mutate({
                channel: form.channel,
                type: form.type,
                subject: form.subject || undefined,
                body: form.body,
                reservationId: form.reservationId || undefined,
              })}
            >
              {log.isPending ? "Saving…" : "Log"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pre-arrival pending dialog */}
      <Dialog open={preArrivalOpen} onOpenChange={setPreArrivalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BellRing className="h-5 w-5 text-amber-600" /> Pre-Arrival Spa Prompts
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {(preArrivalPending as any[]).map((a: any) => (
              <div key={a.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50">
                <div>
                  <p className="font-semibold text-sm text-slate-900">
                    {a.guest?.firstName} {a.guest?.lastName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {a.service?.name} — {format(new Date(a.startTime), "dd MMM HH:mm")}
                  </p>
                </div>
                <Button size="sm" variant="outline"
                  onClick={() => markSent.mutate({ id: a.id })}
                  disabled={markSent.isPending}
                >
                  Mark Sent
                </Button>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
