"use client";

import { api } from "@/lib/trpc/client";
import { DollarSign, Clock, AlertTriangle, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const BUCKET_COLORS: Record<string, string> = {
  "0-30": "bg-emerald-100 text-emerald-700",
  "31-60": "bg-amber-100 text-amber-700",
  "61-90": "bg-orange-100 text-orange-700",
  "90+": "bg-red-100 text-red-700",
};

const BUCKET_LABEL: Record<string, string> = {
  "0-30": "Current (0–30 days)",
  "31-60": "30–60 Days",
  "61-90": "60–90 Days",
  "90+": "Over 90 Days",
};

function KPI({ label, value, icon: Icon, color }: { label: string; value: string; icon: React.ElementType; color: string }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm text-slate-500">{label}</span>
        <div className={`w-8 h-8 rounded-lg ${color} flex items-center justify-center`}>
          <Icon className="h-4 w-4 text-white" />
        </div>
      </div>
      <p className="text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

export default function ReceivablesReportPage() {
  const { data, isLoading } = api.report.getAgingReceivables.useQuery();

  const over60 = (data?.receivables ?? []).filter((r) => r.bucket === "61-90" || r.bucket === "90+");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Aging Receivables</h1>
        <p className="text-sm text-slate-500 mt-1">Open folio balances grouped by aging buckets</p>
      </div>

      {isLoading ? (
        <div className="text-center py-16 text-slate-400">Loading…</div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KPI
              label="Total Outstanding"
              value={`₹${Math.round(data?.grandTotal ?? 0).toLocaleString()}`}
              icon={DollarSign}
              color="bg-indigo-500"
            />
            <KPI
              label="Open Folios"
              value={String(data?.receivables.length ?? 0)}
              icon={FileText}
              color="bg-violet-500"
            />
            <KPI
              label="Over 60 Days"
              value={String(over60.length)}
              icon={Clock}
              color="bg-orange-500"
            />
            <KPI
              label="Critical (90+)"
              value={`₹${Math.round((data?.summary.find((s) => s.bucket === "90+")?.total ?? 0)).toLocaleString()}`}
              icon={AlertTriangle}
              color="bg-red-500"
            />
          </div>

          {/* Aging summary cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {["0-30", "31-60", "61-90", "90+"].map((bucket) => {
              const summary = data?.summary.find((s) => s.bucket === bucket);
              return (
                <div key={bucket} className="bg-white rounded-xl border border-slate-200 p-5">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">
                    {BUCKET_LABEL[bucket]}
                  </p>
                  <p className="text-xl font-bold text-slate-900">
                    ₹{Math.round(summary?.total ?? 0).toLocaleString()}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">{summary?.count ?? 0} folios</p>
                  <div className="mt-3 h-1.5 bg-slate-100 rounded-full">
                    <div
                      className="h-1.5 rounded-full bg-indigo-500"
                      style={{
                        width: `${data?.grandTotal ? ((summary?.total ?? 0) / data.grandTotal) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Receivables table */}
          {(data?.receivables ?? []).length === 0 ? (
            <div className="text-center py-16 text-slate-400">
              <DollarSign className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No outstanding receivables</p>
              <p className="text-sm mt-1">All folios are settled</p>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h2 className="text-base font-semibold text-slate-800">Outstanding Balances</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Guest</th>
                      <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Days Open</th>
                      <th className="text-center px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Aging</th>
                      <th className="text-right px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Balance Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data?.receivables ?? [])
                      .sort((a, b) => b.daysOpen - a.daysOpen)
                      .map((r) => (
                        <tr key={r.folioId} className="hover:bg-slate-50">
                          <td className="px-6 py-3 font-medium text-slate-800">{r.guestName}</td>
                          <td className="px-4 py-3 text-right text-slate-600">{r.daysOpen}d</td>
                          <td className="px-4 py-3 text-center">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${BUCKET_COLORS[r.bucket]}`}>
                              {r.bucket} days
                            </span>
                          </td>
                          <td className="px-6 py-3 text-right font-semibold text-slate-900">
                            ₹{r.balance.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                  <tfoot className="bg-slate-50 border-t border-slate-200">
                    <tr>
                      <td colSpan={3} className="px-6 py-3 font-semibold text-slate-700">Grand Total</td>
                      <td className="px-6 py-3 text-right font-bold text-indigo-600">
                        ₹{Math.round(data?.grandTotal ?? 0).toLocaleString()}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
