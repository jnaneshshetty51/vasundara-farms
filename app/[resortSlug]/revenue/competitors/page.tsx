"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import {
  Plus, Trash2, TrendingUp, TrendingDown, Minus, Globe,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";

function addDays(d: Date, n: number) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
function fmtDate(d: Date | string) { return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); }
function fmtMoney(v: number) { return `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`; }

const PARITY_CONFIG = {
  UNDERCUT: { label: "We're cheaper",  color: "bg-amber-100 text-amber-700" },
  PARITY:   { label: "At parity",      color: "bg-emerald-100 text-emerald-700" },
  PREMIUM:  { label: "We're premium",  color: "bg-indigo-100 text-indigo-700" },
};

export default function CompetitorRatesPage() {
  const utils = api.useUtils();
  const [from, setFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [to,   setTo]   = useState(() => addDays(new Date(), 30).toISOString().slice(0, 10));
  const [nameFilter, setNameFilter] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    competitorName: "", competitorUrl: "", roomCategory: "", date: "",
    rate: "", mealPlan: "", notes: "",
  });

  const { data: rates = [], isLoading } = api.revenue.getCompetitorRates.useQuery({
    from: new Date(from), to: new Date(to),
    competitorName: nameFilter || undefined,
  });
  const { data: summary = [] } = api.revenue.getCompetitorSummary.useQuery({ from: new Date(from), to: new Date(to) });

  const upsert = api.revenue.upsertCompetitorRate.useMutation({
    onSuccess: () => { toast.success("Rate saved"); utils.revenue.getCompetitorRates.invalidate(); utils.revenue.getCompetitorSummary.invalidate(); setOpen(false); setForm({ competitorName: "", competitorUrl: "", roomCategory: "", date: "", rate: "", mealPlan: "", notes: "" }); },
    onError:   (e) => toast.error(e.message),
  });
  const del = api.revenue.deleteCompetitorRate.useMutation({
    onSuccess: () => { toast.success("Deleted"); utils.revenue.getCompetitorRates.invalidate(); utils.revenue.getCompetitorSummary.invalidate(); },
  });

  // Parity counts
  const parityCount = { UNDERCUT: 0, PARITY: 0, PREMIUM: 0 };
  for (const s of summary) parityCount[s.status as keyof typeof parityCount]++;
  const total = summary.length || 1;

  return (
    <div className="p-6 space-y-6 max-w-6xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Competitor Rate Intelligence</h1>
          <p className="text-sm text-slate-500 mt-0.5">Track and compare rates across the market</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 mr-2" /> Add Rate</Button>
          </DialogTrigger>
          <DialogContent className="max-w-sm">
            <DialogHeader><DialogTitle>Add Competitor Rate</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Competitor Name *</Label><Input value={form.competitorName} onChange={e => setForm(f => ({ ...f, competitorName: e.target.value }))} placeholder="Grand Hyatt Goa" /></div>
              <div><Label>Website</Label><Input value={form.competitorUrl} onChange={e => setForm(f => ({ ...f, competitorUrl: e.target.value }))} placeholder="https://..." /></div>
              <div><Label>Room Category</Label><Input value={form.roomCategory} onChange={e => setForm(f => ({ ...f, roomCategory: e.target.value }))} placeholder="Deluxe Sea View" /></div>
              <div className="grid grid-cols-2 gap-2">
                <div><Label>Date *</Label><Input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} /></div>
                <div><Label>Rate (₹) *</Label><Input type="number" value={form.rate} onChange={e => setForm(f => ({ ...f, rate: e.target.value }))} /></div>
              </div>
              <div><Label>Meal Plan</Label>
                <select className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" value={form.mealPlan} onChange={e => setForm(f => ({ ...f, mealPlan: e.target.value }))}>
                  <option value="">Select</option>
                  {["RO", "BB", "HB", "FB"].map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div><Label>Notes</Label><Input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></div>
              <Button className="w-full" onClick={() => {
                if (!form.competitorName || !form.date || !form.rate) return toast.error("Name, date and rate are required");
                upsert.mutate({ competitorName: form.competitorName, competitorUrl: form.competitorUrl || undefined, roomCategory: form.roomCategory || undefined, date: new Date(form.date), rate: Number(form.rate), mealPlan: form.mealPlan || undefined, notes: form.notes || undefined });
              }} disabled={upsert.isPending}>
                {upsert.isPending ? "Saving…" : "Save Rate"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-end">
        <div><Label className="text-xs">From</Label><Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-36" /></div>
        <div><Label className="text-xs">To</Label><Input type="date" value={to} onChange={e => setTo(e.target.value)} className="w-36" /></div>
        <div><Label className="text-xs">Search competitor</Label><Input value={nameFilter} onChange={e => setNameFilter(e.target.value)} placeholder="Filter by name…" className="w-48" /></div>
      </div>

      {/* Parity summary */}
      {summary.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-100 p-4 shadow-sm">
          <h3 className="font-semibold text-slate-700 text-sm mb-3">Rate Parity Overview</h3>
          <div className="flex gap-4 flex-wrap">
            {(["UNDERCUT", "PARITY", "PREMIUM"] as const).map(k => (
              <div key={k} className={`flex items-center gap-2 rounded-lg px-4 py-2 ${PARITY_CONFIG[k].color}`}>
                {k === "UNDERCUT" ? <TrendingDown className="h-4 w-4" /> : k === "PREMIUM" ? <TrendingUp className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
                <div>
                  <p className="font-bold text-lg leading-none">{parityCount[k]}</p>
                  <p className="text-[11px] font-medium">{PARITY_CONFIG[k].label}</p>
                  <p className="text-[10px] opacity-70">{((parityCount[k] / total) * 100).toFixed(0)}% of dates</p>
                </div>
              </div>
            ))}
          </div>

          {/* Parity table */}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs text-slate-400 uppercase tracking-wide">
                  <th className="pb-2 pr-4">Date</th>
                  <th className="pb-2 pr-4">Our Rate</th>
                  <th className="pb-2 pr-4">Comp Min</th>
                  <th className="pb-2 pr-4">Comp Avg</th>
                  <th className="pb-2 pr-4">Comp Max</th>
                  <th className="pb-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {summary.map(s => (
                  <tr key={s.date} className="hover:bg-slate-50">
                    <td className="py-2 pr-4 font-medium">{fmtDate(s.date)}</td>
                    <td className="py-2 pr-4 font-semibold">{fmtMoney(s.ourRate)}</td>
                    <td className="py-2 pr-4">{fmtMoney(s.compMin)}</td>
                    <td className="py-2 pr-4">{fmtMoney(s.compAvg)}</td>
                    <td className="py-2 pr-4">{fmtMoney(s.compMax)}</td>
                    <td className="py-2">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${PARITY_CONFIG[s.status as keyof typeof PARITY_CONFIG]?.color ?? "bg-slate-100 text-slate-600"}`}>
                        {PARITY_CONFIG[s.status as keyof typeof PARITY_CONFIG]?.label ?? s.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Rates table */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-700">All Competitor Rates</h3>
        </div>
        {isLoading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Loading…</div>
        ) : rates.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">
            <Globe className="h-10 w-10 mx-auto mb-2 opacity-30" />
            <p>No competitor rates found. Add your first one above.</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50">
              <tr className="text-left text-xs text-slate-400 uppercase tracking-wide">
                <th className="px-4 py-3">Competitor</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Room Category</th>
                <th className="px-4 py-3">Rate</th>
                <th className="px-4 py-3">Meal Plan</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {rates.map(r => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-800">{r.competitorName}</td>
                  <td className="px-4 py-3">{fmtDate(r.date)}</td>
                  <td className="px-4 py-3 text-slate-500">{r.roomCategory ?? "—"}</td>
                  <td className="px-4 py-3 font-semibold">{fmtMoney(Number(r.rate))}</td>
                  <td className="px-4 py-3">{r.mealPlan ?? "—"}</td>
                  <td className="px-4 py-3"><span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">{r.source}</span></td>
                  <td className="px-4 py-3 text-slate-400 text-xs">{r.notes ?? "—"}</td>
                  <td className="px-4 py-3">
                    <button onClick={() => del.mutate({ id: r.id })} className="text-slate-400 hover:text-red-500 transition-colors">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
