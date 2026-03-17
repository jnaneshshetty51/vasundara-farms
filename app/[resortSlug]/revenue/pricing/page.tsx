"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import { Sparkles, CheckCircle2, X, TrendingUp, TrendingDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function addDays(d: Date, n: number) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
function fmtDate(d: Date | string) { return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }); }
function fmtMoney(v: number) { return `₹${Number(v).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`; }

type Status = "PENDING" | "APPLIED" | "DISMISSED";

const REASON_CONFIG: Record<string, { label: string; color: string }> = {
  HIGH_DEMAND:        { label: "High Demand",        color: "bg-emerald-100 text-emerald-700" },
  LOW_OCCUPANCY:      { label: "Low Occupancy",       color: "bg-red-100 text-red-700" },
  COMPETITOR_UNDERCUT:{ label: "Competitor Undercut", color: "bg-orange-100 text-orange-700" },
  WEEKEND_BOOST:      { label: "Weekend Boost",       color: "bg-amber-100 text-amber-700" },
};

export default function DynamicPricingPage() {
  const utils = api.useUtils();
  const [tab, setTab] = useState<Status>("PENDING");
  const [genFrom, setGenFrom] = useState(() => addDays(new Date(), 1).toISOString().slice(0, 10));
  const [genTo,   setGenTo]   = useState(() => addDays(new Date(), 30).toISOString().slice(0, 10));
  const [generating, setGenerating] = useState(false);

  const { data: suggestions = [], isLoading } = api.revenue.getPricingSuggestions.useQuery({ status: tab });

  const generate = api.revenue.generatePricingSuggestions.useMutation({
    onMutate:  () => setGenerating(true),
    onSuccess: (d) => { toast.success(`${d.generated} suggestions generated`); utils.revenue.getPricingSuggestions.invalidate(); setGenerating(false); },
    onError:   (e) => { toast.error(e.message); setGenerating(false); },
  });
  const apply   = api.revenue.applyPricingSuggestion.useMutation({
    onSuccess: () => { toast.success("Rate applied to strategy"); utils.revenue.getPricingSuggestions.invalidate(); },
    onError:   (e) => toast.error(e.message),
  });
  const dismiss = api.revenue.dismissPricingSuggestion.useMutation({
    onSuccess: () => { toast.success("Suggestion dismissed"); utils.revenue.getPricingSuggestions.invalidate(); },
  });

  return (
    <div className="p-6 space-y-6 max-w-6xl">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Dynamic Pricing</h1>
          <p className="text-sm text-slate-500 mt-0.5">Rule-based rate suggestions powered by demand & competition</p>
        </div>
        <div className="flex items-end gap-2 flex-wrap">
          <div><Label className="text-xs">From</Label><Input type="date" value={genFrom} onChange={e => setGenFrom(e.target.value)} className="w-36" /></div>
          <div><Label className="text-xs">To</Label><Input type="date" value={genTo} onChange={e => setGenTo(e.target.value)} className="w-36" /></div>
          <Button onClick={() => generate.mutate({ from: new Date(genFrom), to: new Date(genTo) })} disabled={generating}>
            {generating ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Generating…</> : <><Sparkles className="h-4 w-4 mr-2" /> Generate Suggestions</>}
          </Button>
        </div>
      </div>

      {/* How it works */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {Object.entries(REASON_CONFIG).map(([key, cfg]) => (
          <div key={key} className={`rounded-xl px-4 py-3 ${cfg.color.replace("text-", "border-").replace("bg-", "border-").split(" ")[0]} border`}>
            <span className={`text-xs font-semibold ${cfg.color.split(" ")[1]}`}>{cfg.label}</span>
            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
              {key === "HIGH_DEMAND" && "Occupancy >80% → suggest +15%"}
              {key === "LOW_OCCUPANCY" && "Occupancy <40% → suggest -10%"}
              {key === "COMPETITOR_UNDERCUT" && "Comp rate <85% of ours → suggest -8%"}
              {key === "WEEKEND_BOOST" && "Fri/Sat → suggest +10%"}
            </p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200">
        {(["PENDING", "APPLIED", "DISMISSED"] as Status[]).map(s => (
          <button key={s} onClick={() => setTab(s)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === s ? "border-indigo-600 text-indigo-600" : "border-transparent text-slate-500 hover:text-slate-700"}`}>
            {s.charAt(0) + s.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Loading…</div>
        ) : suggestions.length === 0 ? (
          <div className="p-10 text-center text-slate-400">
            <Sparkles className="h-10 w-10 mx-auto mb-3 opacity-30" />
            <p className="font-medium">{tab === "PENDING" ? "No pending suggestions — click Generate to create some." : `No ${tab.toLowerCase()} suggestions.`}</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr className="text-left text-xs text-slate-400 uppercase tracking-wide">
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Room Type</th>
                <th className="px-4 py-3">Current</th>
                <th className="px-4 py-3">Suggested</th>
                <th className="px-4 py-3">Change</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Confidence</th>
                {tab === "PENDING" && <th className="px-4 py-3">Actions</th>}
                {tab === "APPLIED" && <th className="px-4 py-3">Applied</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {suggestions.map(s => {
                const change = Number(s.changePercent);
                const rc = REASON_CONFIG[s.reason];
                return (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium">{fmtDate(s.date)}</td>
                    <td className="px-4 py-3 text-slate-600">{s.roomType.name}</td>
                    <td className="px-4 py-3">{fmtMoney(Number(s.currentRate))}</td>
                    <td className="px-4 py-3 font-semibold">{fmtMoney(Number(s.suggestedRate))}</td>
                    <td className="px-4 py-3">
                      <span className={`flex items-center gap-1 text-xs font-semibold ${change >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                        {change >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                        {change >= 0 ? "+" : ""}{change.toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {rc && <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${rc.color}`}>{rc.label}</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-20 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${s.confidence}%` }} />
                        </div>
                        <span className="text-xs text-slate-500">{s.confidence}%</span>
                      </div>
                    </td>
                    {tab === "PENDING" && (
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <button
                            onClick={() => apply.mutate({ id: s.id })}
                            disabled={apply.isPending}
                            className="flex items-center gap-1 text-xs font-medium text-emerald-600 hover:text-emerald-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Apply
                          </button>
                          <button
                            onClick={() => dismiss.mutate({ id: s.id })}
                            className="flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-red-500"
                          >
                            <X className="h-3.5 w-3.5" /> Dismiss
                          </button>
                        </div>
                      </td>
                    )}
                    {tab === "APPLIED" && (
                      <td className="px-4 py-3 text-xs text-slate-400">
                        {s.appliedAt ? new Date(s.appliedAt).toLocaleDateString("en-IN") : "—"}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
