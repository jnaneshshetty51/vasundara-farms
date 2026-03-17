"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Loader2, Pencil, CheckCircle2, Brain } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

function addDays(d: Date, n: number) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
function fmtDate(d: Date | string) { return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }); }

export default function DemandForecastPage() {
  const utils = api.useUtils();
  const [days, setDays] = useState<30 | 60 | 90>(90);
  const [generating, setGenerating] = useState(false);
  const [editRow, setEditRow] = useState<{ date: string; occ: number; adr: number } | null>(null);
  const [editForm, setEditForm] = useState({ forecastedOccupancy: "", forecastedADR: "" });

  const from = new Date();
  const to   = addDays(from, days);

  const { data: forecasts = [], isLoading } = api.revenue.getDemandForecast.useQuery({ from, to });

  const generate = api.revenue.generateForecast.useMutation({
    onMutate:  () => setGenerating(true),
    onSuccess: (d) => { toast.success(`${d.generated} forecast entries generated`); utils.revenue.getDemandForecast.invalidate(); setGenerating(false); },
    onError:   (e) => { toast.error(e.message); setGenerating(false); },
  });

  const update = api.revenue.updateForecastEntry.useMutation({
    onSuccess: () => { toast.success("Override saved"); utils.revenue.getDemandForecast.invalidate(); setEditRow(null); },
    onError:   (e) => toast.error(e.message),
  });

  const chartData = forecasts.map(f => ({
    date:     new Date(f.date).toISOString().slice(0, 10),
    occ:      Number(f.forecastedOccupancy),
    revPAR:   f.forecastedRevPAR ? Number(f.forecastedRevPAR) : null,
    conf:     f.confidence,
    override: f.isManualOverride,
  }));

  // Avg forecast occupancy
  const avgOcc = forecasts.length ? forecasts.reduce((s, f) => s + Number(f.forecastedOccupancy), 0) / forecasts.length : 0;
  const highDays  = forecasts.filter(f => Number(f.forecastedOccupancy) >= 80).length;
  const lowDays   = forecasts.filter(f => Number(f.forecastedOccupancy) < 40).length;

  return (
    <div className="p-6 space-y-6 max-w-6xl">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Demand Forecast</h1>
          <p className="text-sm text-slate-500 mt-0.5">90-day occupancy & RevPAR projection</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
            {([30, 60, 90] as const).map(d => (
              <button key={d} onClick={() => setDays(d)}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${days === d ? "bg-white text-slate-800 shadow-sm" : "text-slate-500"}`}>
                {d}d
              </button>
            ))}
          </div>
          <Button onClick={() => generate.mutate({ days })} disabled={generating}>
            {generating ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Generating…</> : <><Brain className="h-4 w-4 mr-2" /> Generate Forecast</>}
          </Button>
        </div>
      </div>

      {/* KPI summary */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-100 p-4 shadow-sm text-center">
          <p className="text-2xl font-bold text-indigo-600">{avgOcc.toFixed(1)}%</p>
          <p className="text-xs text-slate-500 mt-1">Avg Forecasted Occupancy</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-100 p-4 shadow-sm text-center">
          <p className="text-2xl font-bold text-emerald-600">{highDays}</p>
          <p className="text-xs text-slate-500 mt-1">High Demand Days (≥80%)</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-100 p-4 shadow-sm text-center">
          <p className="text-2xl font-bold text-amber-600">{lowDays}</p>
          <p className="text-xs text-slate-500 mt-1">Low Demand Days (&lt;40%)</p>
        </div>
      </div>

      {/* Area chart */}
      <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
        <h3 className="font-semibold text-slate-700 mb-4">Forecasted Occupancy % — Next {days} Days</h3>
        {isLoading ? (
          <div className="h-52 flex items-center justify-center text-slate-400 text-sm">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading…
          </div>
        ) : forecasts.length === 0 ? (
          <div className="h-52 flex items-center justify-center text-slate-400 text-sm">
            <p>Click "Generate Forecast" to compute the {days}-day projection.</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="occGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false}
                tickFormatter={v => v.slice(5)} interval={Math.floor(chartData.length / 10)} />
              <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} unit="%" domain={[0, 100]} />
              <Tooltip
                formatter={(v: number, name: string) => [
                  name === "occ" ? `${v.toFixed(1)}%` : v,
                  name === "occ" ? "Forecasted Occupancy" : name,
                ]}
                labelFormatter={l => fmtDate(l)}
              />
              <Area type="monotone" dataKey="occ" stroke="#4f46e5" strokeWidth={2} fill="url(#occGrad)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Forecast table */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-700">Forecast Details</h3>
        </div>
        {forecasts.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">No forecast data. Click Generate Forecast above.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-100">
                <tr className="text-left text-xs text-slate-400 uppercase tracking-wide">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Occ. %</th>
                  <th className="px-4 py-3">Forecast ADR</th>
                  <th className="px-4 py-3">Forecast RevPAR</th>
                  <th className="px-4 py-3">Confidence</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {forecasts.map(f => {
                  const occ = Number(f.forecastedOccupancy);
                  const occColor = occ >= 80 ? "text-emerald-600 bg-emerald-50" : occ < 40 ? "text-red-500 bg-red-50" : "text-amber-600 bg-amber-50";
                  return (
                    <tr key={f.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-medium">{fmtDate(f.date)}</td>
                      <td className="px-4 py-2.5">
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${occColor}`}>{occ.toFixed(1)}%</span>
                      </td>
                      <td className="px-4 py-2.5">{f.forecastedADR ? `₹${Number(f.forecastedADR).toLocaleString("en-IN", { maximumFractionDigits: 0 })}` : "—"}</td>
                      <td className="px-4 py-2.5">{f.forecastedRevPAR ? `₹${Number(f.forecastedRevPAR).toLocaleString("en-IN", { maximumFractionDigits: 0 })}` : "—"}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-16 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${f.confidence}%` }} />
                          </div>
                          <span className="text-xs text-slate-400">{f.confidence}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        {f.isManualOverride
                          ? <span className="text-xs bg-violet-100 text-violet-700 px-2 py-0.5 rounded-full flex items-center gap-1 w-fit"><Pencil className="h-3 w-3" /> Manual</span>
                          : <span className="text-xs bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full w-fit flex items-center gap-1"><Brain className="h-3 w-3" /> Auto</span>
                        }
                      </td>
                      <td className="px-4 py-2.5">
                        <button onClick={() => { setEditRow({ date: f.date.toString().slice(0, 10), occ, adr: Number(f.forecastedADR ?? 0) }); setEditForm({ forecastedOccupancy: occ.toFixed(1), forecastedADR: f.forecastedADR ? Number(f.forecastedADR).toFixed(0) : "" }); }}
                          className="text-slate-400 hover:text-indigo-600 transition-colors"><Pencil className="h-3.5 w-3.5" /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Override dialog */}
      <Dialog open={!!editRow} onOpenChange={() => setEditRow(null)}>
        <DialogContent className="max-w-xs">
          <DialogHeader><DialogTitle>Override Forecast — {editRow?.date}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Forecasted Occupancy %</Label><Input type="number" min="0" max="100" value={editForm.forecastedOccupancy} onChange={e => setEditForm(f => ({ ...f, forecastedOccupancy: e.target.value }))} /></div>
            <div><Label>Forecasted ADR (₹)</Label><Input type="number" value={editForm.forecastedADR} onChange={e => setEditForm(f => ({ ...f, forecastedADR: e.target.value }))} /></div>
            <Button className="w-full" onClick={() => {
              if (!editRow) return;
              update.mutate({ date: new Date(editRow.date), forecastedOccupancy: Number(editForm.forecastedOccupancy), forecastedADR: editForm.forecastedADR ? Number(editForm.forecastedADR) : undefined });
            }} disabled={update.isPending}>
              {update.isPending ? "Saving…" : <><CheckCircle2 className="h-4 w-4 mr-2" /> Save Override</>}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
