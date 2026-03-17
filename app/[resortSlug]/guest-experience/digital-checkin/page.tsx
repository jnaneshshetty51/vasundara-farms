"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import {
  Smartphone, Plus, CheckCircle2, Clock, FileText,
  PenLine, CreditCard, AlertCircle, Copy, RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { format } from "date-fns";

const STATUS_CFG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  PENDING:      { label: "Pending",       color: "bg-slate-100 text-slate-600",   icon: Clock        },
  ID_UPLOADED:  { label: "ID Uploaded",   color: "bg-blue-100 text-blue-700",     icon: FileText     },
  SIGNED:       { label: "Signed",        color: "bg-purple-100 text-purple-700", icon: PenLine      },
  PAYMENT_DONE: { label: "Payment Done",  color: "bg-amber-100 text-amber-700",   icon: CreditCard   },
  COMPLETED:    { label: "Completed",     color: "bg-green-100 text-green-700",   icon: CheckCircle2 },
};

export default function DigitalCheckinPage() {
  const utils = api.useUtils();
  const [createOpen, setCreateOpen] = useState(false);
  const [reservationId, setReservationId] = useState("");
  const [dateFilter, setDateFilter] = useState(new Date().toISOString().slice(0, 10));
  const [statusFilter, setStatusFilter] = useState("ALL");

  const { data: sessions = [], isLoading, refetch } = api.digitalCheckin.list.useQuery({
    status: statusFilter !== "ALL" ? statusFilter : undefined,
    date: new Date(dateFilter),
  }, { refetchInterval: 30_000 });

  const { data: stats } = api.digitalCheckin.getStats.useQuery();

  const create = api.digitalCheckin.create.useMutation({
    onSuccess: (data) => {
      void refetch();
      toast.success("Check-in session created");
      setCreateOpen(false);
      setReservationId("");
      const url = `${window.location.origin}/guest/checkin/${data.token}`;
      void navigator.clipboard.writeText(url).then(() => toast.info("Link copied to clipboard"));
    },
    onError: (e) => toast.error(e.message),
  });

  const complete = api.digitalCheckin.complete.useMutation({
    onSuccess: () => { void refetch(); toast.success("Marked as completed"); },
    onError: (e) => toast.error(e.message),
  });

  const verify = api.digitalCheckin.verify.useMutation({
    onSuccess: () => { void refetch(); toast.success("ID verified"); },
    onError: (e) => toast.error(e.message),
  });

  const kpis = [
    { label: "Total Sessions",  value: stats?.total     ?? 0, color: "text-slate-700" },
    { label: "Pending",         value: stats?.pending   ?? 0, color: "text-amber-600" },
    { label: "Completed",       value: stats?.completed ?? 0, color: "text-green-600" },
    { label: "ID Verified",     value: stats?.idUploaded ?? 0, color: "text-blue-600" },
  ];

  const copyLink = (token: string) => {
    const url = `${window.location.origin}/guest/checkin/${token}`;
    void navigator.clipboard.writeText(url).then(() => toast.success("Link copied"));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Smartphone className="h-6 w-6 text-indigo-600" /> Digital Check-In
          </h1>
          <p className="text-sm text-slate-500 mt-1">Send guests a link to complete ID upload, signature & payment before arrival</p>
        </div>
        <div className="flex gap-2 items-center">
          <Input type="date" className="w-36 h-9" value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)} />
          <Button className="gap-2 h-9" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> New Session
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map(({ label, value, color }) => (
          <div key={label} className="bg-white rounded-xl border border-slate-200 p-4">
            <p className={`text-3xl font-black ${color}`}>{value}</p>
            <p className="text-sm text-slate-500 mt-1">{label}</p>
          </div>
        ))}
      </div>

      {/* Status filter */}
      <div className="flex gap-2 flex-wrap">
        {["ALL", ...Object.keys(STATUS_CFG)].map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-all ${
              statusFilter === s
                ? "bg-indigo-600 text-white border-indigo-600"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {s === "ALL" ? "All" : (STATUS_CFG[s]?.label ?? s)}
          </button>
        ))}
        <button onClick={() => void refetch()} className="ml-auto text-slate-400 hover:text-slate-600">
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>

      {/* Sessions list */}
      {isLoading ? (
        <div className="space-y-3">{[1,2,3].map((i) => (
          <div key={i} className="h-20 bg-slate-100 rounded-xl animate-pulse" />
        ))}</div>
      ) : (sessions as any[]).length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <Smartphone className="h-12 w-12 mx-auto mb-3 text-slate-300" />
          <p className="font-medium">No check-in sessions for this date</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {(sessions as any[]).map((s: any) => {
            const cfg = STATUS_CFG[s.status] ?? STATUS_CFG.PENDING!;
            const Icon = cfg.icon;
            const guest = s.reservation?.guest;
            const room  = s.reservation?.reservationRooms?.[0]?.roomType?.name;
            return (
              <div key={s.id} className="flex items-center gap-4 px-5 py-4">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${cfg.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-slate-900">
                      {guest ? `${guest.firstName} ${guest.lastName}` : "Unknown Guest"}
                    </p>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${cfg.color}`}>{cfg.label}</span>
                    {s.idVerified && (
                      <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" /> ID Verified
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {room ?? "Room pending"} · Sent {format(new Date(s.sentAt), "dd MMM HH:mm")}
                    {s.expiresAt && ` · Expires ${format(new Date(s.expiresAt), "dd MMM HH:mm")}`}
                  </p>
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <Button size="sm" variant="ghost" onClick={() => copyLink(s.token)}
                    title="Copy guest link">
                    <Copy className="h-4 w-4" />
                  </Button>
                  {!s.idVerified && s.idDocumentUrl && (
                    <Button size="sm" variant="outline" className="text-blue-600 border-blue-200"
                      onClick={() => verify.mutate({ id: s.id, idVerified: true })}
                      disabled={verify.isPending}>
                      Verify ID
                    </Button>
                  )}
                  {s.status !== "COMPLETED" && s.signatureUrl && (
                    <Button size="sm" className="bg-green-600 hover:bg-green-700"
                      onClick={() => complete.mutate({ id: s.id })}
                      disabled={complete.isPending}>
                      Complete
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>New Digital Check-In Session</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Reservation ID *</Label>
              <Input placeholder="Paste reservation ID" value={reservationId}
                onChange={(e) => setReservationId(e.target.value)} />
            </div>
            <p className="text-xs text-slate-400">
              A unique link will be generated and copied to clipboard. Share it with the guest via WhatsApp, SMS or email.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button
              disabled={!reservationId.trim() || create.isPending}
              onClick={() => create.mutate({ reservationId })}
            >
              {create.isPending ? "Creating…" : "Create & Copy Link"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
