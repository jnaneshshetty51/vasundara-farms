"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import {
  WashingMachine, Plus, ChevronRight, CheckCircle2, Truck,
  Clock, Shirt, RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { format } from "date-fns";

const LAUNDRY_STATUSES = [
  { key: "COLLECTED", label: "Collected",  color: "bg-slate-100 text-slate-700",   next: "IN_WASH"   },
  { key: "IN_WASH",   label: "In Wash",    color: "bg-blue-100 text-blue-700",     next: "IN_PRESS"  },
  { key: "IN_PRESS",  label: "Pressing",   color: "bg-purple-100 text-purple-700", next: "READY"     },
  { key: "READY",     label: "Ready",      color: "bg-amber-100 text-amber-700",   next: "DELIVERED" },
  { key: "DELIVERED", label: "Delivered",  color: "bg-green-100 text-green-700",   next: null        },
];

const STATUS_MAP = Object.fromEntries(LAUNDRY_STATUSES.map((s) => [s.key, s]));

const DEFAULT_ITEMS = [
  { name: "Shirt", qty: 1, unitPrice: 80 },
];

export default function LaundryPage() {
  const utils = api.useUtils();
  const [addOpen, setAddOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState(new Date().toISOString().slice(0, 10));
  const [form, setForm] = useState({
    guestName: "", guestRoomNumber: "", specialInstructions: "",
    items: [{ name: "", qty: 1, unitPrice: 0 }] as { name: string; qty: number; unitPrice: number }[],
  });

  const { data: records = [], isLoading, refetch } = api.housekeeping.getLaundryRecords.useQuery(
    {
      status: statusFilter === "ALL" ? undefined : statusFilter,
      date: new Date(dateFilter),
    },
    { refetchOnWindowFocus: false }
  );

  const create = api.housekeeping.createLaundryRecord.useMutation({
    onSuccess: () => {
      utils.housekeeping.getLaundryRecords.invalidate();
      toast.success("Laundry record created");
      setAddOpen(false);
      setForm({ guestName: "", guestRoomNumber: "", specialInstructions: "", items: [{ name: "", qty: 1, unitPrice: 0 }] });
    },
    onError: (e) => toast.error(e.message),
  });

  const updateStatus = api.housekeeping.updateLaundryStatus.useMutation({
    onSuccess: () => { utils.housekeeping.getLaundryRecords.invalidate(); toast.success("Status updated"); },
    onError: (e) => toast.error(e.message),
  });

  const total = form.items.reduce((s, i) => s + i.qty * i.unitPrice, 0);

  const addItem = () => setForm((f) => ({ ...f, items: [...f.items, { name: "", qty: 1, unitPrice: 0 }] }));
  const removeItem = (i: number) => setForm((f) => ({ ...f, items: f.items.filter((_, j) => j !== i) }));
  const updateItem = (i: number, field: string, value: string | number) =>
    setForm((f) => ({ ...f, items: f.items.map((item, j) => j === i ? { ...item, [field]: value } : item) }));

  const counts = LAUNDRY_STATUSES.reduce((acc, s) => {
    acc[s.key] = (records as any[]).filter((r: any) => r.status === s.key).length;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Shirt className="h-6 w-6 text-indigo-600" /> Laundry Tracking
          </h1>
          <p className="text-sm text-slate-500 mt-1">Track guest laundry from collection to delivery</p>
        </div>
        <div className="flex gap-2">
          <Input type="date" className="w-40 h-9" value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)} />
          <Button className="gap-2 h-9" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> New Record
          </Button>
        </div>
      </div>

      {/* Status pipeline */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setStatusFilter("ALL")}
          className={`flex-shrink-0 px-4 py-1.5 rounded-full text-sm font-medium border transition-all
            ${statusFilter === "ALL" ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-600 border-slate-200"}`}
        >
          All ({(records as any[]).length})
        </button>
        {LAUNDRY_STATUSES.map((s) => (
          <button
            key={s.key}
            onClick={() => setStatusFilter(statusFilter === s.key ? "ALL" : s.key)}
            className={`flex-shrink-0 flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-medium border transition-all
              ${statusFilter === s.key ? `${s.color} border-current` : "bg-white text-slate-600 border-slate-200"}`}
          >
            {s.label}
            <span className="font-bold">{counts[s.key] ?? 0}</span>
          </button>
        ))}
      </div>

      {/* Records list */}
      {isLoading ? (
        <div className="space-y-3">{[1,2,3].map((i) => <div key={i} className="h-20 bg-slate-100 rounded-xl animate-pulse" />)}</div>
      ) : (records as any[]).length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <Shirt className="h-12 w-12 mx-auto mb-3 text-slate-300" />
          <p className="font-medium">No laundry records for this date</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {(records as any[]).map((rec: any) => {
            const statusCfg = STATUS_MAP[rec.status];
            const nextStatus = statusCfg?.next;
            const items = Array.isArray(rec.items) ? rec.items : [];
            return (
              <div key={rec.id} className="flex items-center gap-4 px-5 py-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-slate-900">
                      {rec.guestName ?? "Guest"}{rec.guestRoomNumber ? ` — Room ${rec.guestRoomNumber}` : ""}
                    </p>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusCfg?.color ?? ""}`}>
                      {statusCfg?.label ?? rec.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {items.length} item{items.length !== 1 ? "s" : ""} · Collected {format(new Date(rec.collectedAt), "dd MMM HH:mm")}
                    {rec.totalAmount && ` · ₹${Number(rec.totalAmount).toLocaleString()}`}
                  </p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {items.slice(0, 4).map((it: any, i: number) => (
                      <span key={i} className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                        {it.name} ×{it.qty}
                      </span>
                    ))}
                    {items.length > 4 && <span className="text-[10px] text-slate-400">+{items.length - 4} more</span>}
                  </div>
                  {rec.specialInstructions && (
                    <p className="text-xs text-amber-600 mt-0.5 italic">{rec.specialInstructions}</p>
                  )}
                </div>
                {nextStatus && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-shrink-0 gap-1"
                    onClick={() => updateStatus.mutate({ id: rec.id, status: nextStatus as any })}
                    disabled={updateStatus.isPending}
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                    {STATUS_MAP[nextStatus]?.label ?? nextStatus}
                  </Button>
                )}
                {rec.status === "DELIVERED" && rec.deliveredAt && (
                  <p className="text-xs text-green-600 flex-shrink-0">
                    <CheckCircle2 className="h-4 w-4 inline mr-1" />
                    {format(new Date(rec.deliveredAt), "HH:mm")}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shirt className="h-5 w-5 text-indigo-600" /> New Laundry Record
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Guest Name</Label>
                <Input placeholder="Guest name" value={form.guestName}
                  onChange={(e) => setForm((f) => ({ ...f, guestName: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Room Number</Label>
                <Input placeholder="e.g. 204" value={form.guestRoomNumber}
                  onChange={(e) => setForm((f) => ({ ...f, guestRoomNumber: e.target.value }))} />
              </div>
            </div>

            {/* Items */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Items</Label>
                <Button type="button" variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={addItem}>
                  <Plus className="h-3 w-3" /> Add Item
                </Button>
              </div>
              {form.items.map((item, i) => (
                <div key={i} className="grid grid-cols-[1fr_60px_80px_auto] gap-2 items-center">
                  <Input placeholder="Item name" value={item.name}
                    onChange={(e) => updateItem(i, "name", e.target.value)} className="h-8 text-sm" />
                  <Input type="number" min={1} placeholder="Qty" value={item.qty}
                    onChange={(e) => updateItem(i, "qty", parseInt(e.target.value) || 1)} className="h-8 text-sm text-center" />
                  <Input type="number" min={0} placeholder="₹/unit" value={item.unitPrice}
                    onChange={(e) => updateItem(i, "unitPrice", parseFloat(e.target.value) || 0)} className="h-8 text-sm" />
                  {form.items.length > 1 && (
                    <Button type="button" variant="ghost" size="sm" className="h-8 w-8 p-0 text-slate-400"
                      onClick={() => removeItem(i)}>×</Button>
                  )}
                </div>
              ))}
              <div className="text-right text-sm font-semibold text-slate-700">
                Total: ₹{total.toLocaleString()}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Special Instructions</Label>
              <Textarea placeholder="e.g. Dry clean only, no bleach" rows={2} value={form.specialInstructions}
                onChange={(e) => setForm((f) => ({ ...f, specialInstructions: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button
              disabled={form.items.every((i) => !i.name.trim()) || create.isPending}
              onClick={() => create.mutate({
                guestName: form.guestName || undefined,
                guestRoomNumber: form.guestRoomNumber || undefined,
                items: form.items.filter((i) => i.name.trim()),
                specialInstructions: form.specialInstructions || undefined,
                totalAmount: total || undefined,
              })}
            >
              {create.isPending ? "Creating…" : "Create Record"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
