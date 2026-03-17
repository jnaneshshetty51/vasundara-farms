"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import { CalendarDays, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";

function addDays(d: Date, n: number) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
function startOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function endOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth() + 1, 0); }
function fmtMoney(v: number) { return `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`; }

function rateColor(rate: number, base: number) {
  const pct = (rate / base - 1) * 100;
  if (pct > 15)  return "bg-emerald-100 text-emerald-800 font-semibold";
  if (pct > 0)   return "bg-emerald-50  text-emerald-700";
  if (pct < -15) return "bg-red-100     text-red-700     font-semibold";
  if (pct < 0)   return "bg-red-50      text-red-600";
  return "bg-slate-50 text-slate-600";
}

export default function RateStrategyPage() {
  const utils = api.useUtils();
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const [roomTypeId, setRoomTypeId] = useState<string | undefined>();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ roomTypeId: "", ratePlanId: "", from: "", to: "", singleRate: "", doubleRate: "" });

  const monthDate = new Date(month + "-01");
  const from = startOfMonth(monthDate);
  const to   = endOfMonth(monthDate);

  const { data, isLoading } = api.revenue.getRateStrategyCalendar.useQuery({ from, to, roomTypeId });
  const { data: ratePlans = [] } = api.ratePlan.list.useQuery();

  const bulkUpdate = api.revenue.bulkUpdateRates.useMutation({
    onSuccess: () => { toast.success("Rates updated"); utils.revenue.getRateStrategyCalendar.invalidate(); setOpen(false); },
    onError:   (e) => toast.error(e.message),
  });

  const roomTypes = data?.roomTypes ?? [];
  const entries   = data?.rateEntries ?? [];

  // Build a lookup: roomTypeId → date → rate
  function getRateForDate(rtId: string, date: Date, baseRate: number): number | null {
    const match = entries.find(e =>
      e.roomTypeId === rtId &&
      new Date(e.startDate) <= date &&
      new Date(e.endDate)   >= date
    );
    return match ? Number(e.singleRate ?? match.singleRate) : null;
    // Self-contained — uses local `entries` via closure
    const e = entries.find(e2 =>
      e2.roomTypeId === rtId &&
      new Date(e2.startDate) <= date &&
      new Date(e2.endDate)   >= date
    );
    return e ? Number(e.singleRate) : null;
  }

  // Generate all days in the month
  const days: Date[] = [];
  let cur = new Date(from);
  while (cur <= to) { days.push(new Date(cur)); cur = addDays(cur, 1); }

  const displayRT = roomTypeId ? roomTypes.filter(rt => rt.id === roomTypeId) : roomTypes;

  return (
    <div className="p-6 space-y-6 max-w-7xl">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Rate Strategy Calendar</h1>
          <p className="text-sm text-slate-500 mt-0.5">Visualize and bulk-update rates by date</p>
        </div>
        <div className="flex gap-3 items-end flex-wrap">
          <div><Label className="text-xs">Month</Label><Input type="month" value={month} onChange={e => setMonth(e.target.value)} className="w-40" /></div>
          <div>
            <Label className="text-xs">Room Type</Label>
            <select className="border border-slate-200 rounded-lg px-3 py-2 text-sm w-48" value={roomTypeId ?? ""} onChange={e => setRoomTypeId(e.target.value || undefined)}>
              <option value="">All Room Types</option>
              {roomTypes.map(rt => <option key={rt.id} value={rt.id}>{rt.name}</option>)}
            </select>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 mr-2" /> Bulk Update</Button>
            </DialogTrigger>
            <DialogContent className="max-w-sm">
              <DialogHeader><DialogTitle>Bulk Rate Update</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div><Label>Room Type *</Label>
                  <select className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" value={form.roomTypeId} onChange={e => setForm(f => ({ ...f, roomTypeId: e.target.value }))}>
                    <option value="">Select…</option>
                    {roomTypes.map(rt => <option key={rt.id} value={rt.id}>{rt.name}</option>)}
                  </select>
                </div>
                <div><Label>Rate Plan *</Label>
                  <select className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" value={form.ratePlanId} onChange={e => setForm(f => ({ ...f, ratePlanId: e.target.value }))}>
                    <option value="">Select…</option>
                    {(ratePlans as { id: string; name: string }[]).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div><Label>From *</Label><Input type="date" value={form.from} onChange={e => setForm(f => ({ ...f, from: e.target.value }))} /></div>
                  <div><Label>To *</Label><Input type="date" value={form.to} onChange={e => setForm(f => ({ ...f, to: e.target.value }))} /></div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div><Label>Single Rate ₹</Label><Input type="number" value={form.singleRate} onChange={e => setForm(f => ({ ...f, singleRate: e.target.value }))} /></div>
                  <div><Label>Double Rate ₹</Label><Input type="number" value={form.doubleRate} onChange={e => setForm(f => ({ ...f, doubleRate: e.target.value }))} /></div>
                </div>
                <Button className="w-full" onClick={() => {
                  if (!form.roomTypeId || !form.ratePlanId || !form.from || !form.to || !form.singleRate || !form.doubleRate)
                    return toast.error("All fields required");
                  bulkUpdate.mutate({ roomTypeId: form.roomTypeId, ratePlanId: form.ratePlanId, from: new Date(form.from), to: new Date(form.to), singleRate: Number(form.singleRate), doubleRate: Number(form.doubleRate) });
                }} disabled={bulkUpdate.isPending}>
                  {bulkUpdate.isPending ? "Updating…" : "Apply Rates"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-3 text-xs flex-wrap">
        <span className="text-slate-500 font-medium">Rate vs. base rate:</span>
        {[
          { label: ">+15%", cls: "bg-emerald-100 text-emerald-800" },
          { label: "0–15%", cls: "bg-emerald-50  text-emerald-700" },
          { label: "Base",  cls: "bg-slate-50    text-slate-600"   },
          { label: "-15–0%",cls: "bg-red-50      text-red-600"     },
          { label: "<-15%", cls: "bg-red-100     text-red-700"     },
          { label: "No entry (base)", cls: "bg-white text-slate-400 border border-dashed border-slate-200" },
        ].map(l => (
          <span key={l.label} className={`px-2 py-0.5 rounded ${l.cls} font-medium`}>{l.label}</span>
        ))}
      </div>

      {/* Calendar grid */}
      {isLoading ? (
        <div className="text-center py-10 text-slate-400 text-sm">Loading…</div>
      ) : displayRT.length === 0 ? (
        <div className="text-center py-10 text-slate-400 text-sm">
          <CalendarDays className="h-10 w-10 mx-auto mb-2 opacity-30" />
          <p>No room types found.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {displayRT.map(rt => {
            const base = Number(rt.baseRate);
            return (
              <div key={rt.id} className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                  <p className="font-semibold text-slate-700">{rt.name}</p>
                  <p className="text-xs text-slate-400">Base rate: {fmtMoney(base)}</p>
                </div>
                <div className="p-4 grid grid-cols-7 gap-1.5">
                  {days.map(d => {
                    const e = entries.find(en =>
                      en.roomTypeId === rt.id &&
                      new Date(en.startDate) <= d &&
                      new Date(en.endDate)   >= d
                    );
                    const rate = e ? Number(e.singleRate) : null;
                    const isWeekend = [0, 6].includes(d.getDay());
                    return (
                      <div key={d.toISOString()}
                        className={`rounded-lg p-1.5 text-center text-xs ${rate !== null ? rateColor(rate, base) : "bg-white text-slate-400 border border-dashed border-slate-200"} ${isWeekend ? "ring-1 ring-indigo-200" : ""}`}
                      >
                        <p className="font-medium text-[10px]">{d.getDate()}</p>
                        <p className="font-semibold">{rate !== null ? fmtMoney(rate).replace("₹", "") : "—"}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
