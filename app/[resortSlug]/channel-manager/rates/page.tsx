"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { BarChart3, TrendingUp, TrendingDown } from "lucide-react";

export default function RateParityPage() {
  const today = new Date().toISOString().split("T")[0];
  const [checkIn, setCheckIn] = useState(today);
  const [checkOut, setCheckOut] = useState(
    new Date(Date.now() + 86_400_000).toISOString().split("T")[0]
  );

  const { data, isLoading, refetch } = api.channel.getParityReport.useQuery({
    checkIn: new Date(checkIn),
    checkOut: new Date(checkOut),
  });

  const grid = data?.grid ?? {};
  const connections = data?.connections ?? [];
  const nights = data?.nights ?? 1;

  // Find min/max per room to flag parity issues
  const getParityStatus = (roomId: string) => {
    const channels = Object.values(grid[roomId]?.channels ?? {});
    if (channels.length < 2) return null;
    const rates = channels.map(c => c.rate);
    const min = Math.min(...rates);
    const max = Math.max(...rates);
    const spread = ((max - min) / min) * 100;
    if (spread > 15) return "VIOLATION";
    if (spread > 5) return "WARNING";
    return "OK";
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-indigo-600" /> Rate Parity
          </h1>
          <p className="text-sm text-slate-500 mt-1">Compare rates across all connected OTAs for your room types</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <input type="date" value={checkIn}
            onChange={e => { setCheckIn(e.target.value); if (e.target.value >= checkOut) setCheckOut(new Date(new Date(e.target.value).getTime() + 86400000).toISOString().split("T")[0]); }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <span className="text-slate-400">→</span>
          <input type="date" value={checkOut} min={checkIn}
            onChange={e => setCheckOut(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <button onClick={() => refetch()}
            className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700">
            Refresh
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" /> Parity OK (&lt;5% spread)</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-amber-500 inline-block" /> Minor variance (5–15%)</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-red-500 inline-block" /> Parity violation (&gt;15%)</span>
      </div>

      {isLoading ? (
        <div className="h-64 bg-slate-100 rounded-xl animate-pulse" />
      ) : connections.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <p>No active channels. <a href="connections" className="text-indigo-600 underline">Connect channels first.</a></p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm min-w-[600px]">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 min-w-[160px]">Room Type</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">Base Rate</th>
                {(connections as any[]).map((conn: any) => (
                  <th key={conn.id} className="text-right px-4 py-3 text-xs font-semibold text-slate-500 whitespace-nowrap">
                    {conn.channelName}
                  </th>
                ))}
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">Parity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {Object.entries(grid).map(([roomId, roomData]: [string, any]) => {
                const parity = getParityStatus(roomId);
                const channelRates = Object.entries(roomData.channels);
                const allRates = channelRates.map(([, ch]: any) => ch.rate);
                const minRate = allRates.length > 0 ? Math.min(...allRates) : null;
                const maxRate = allRates.length > 0 ? Math.max(...allRates) : null;

                return (
                  <tr key={roomId} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{roomData.roomTypeName}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-700">
                      ₹{roomData.baseRate.toLocaleString()}
                      <div className="text-xs text-slate-400">×{nights}n</div>
                    </td>
                    {(connections as any[]).map((conn: any) => {
                      const ch = roomData.channels[conn.id];
                      const isMin = ch && minRate !== null && ch.rate === minRate;
                      const isMax = ch && maxRate !== null && ch.rate === maxRate && minRate !== maxRate;
                      return (
                        <td key={conn.id} className="px-4 py-3 text-right">
                          {ch ? (
                            <div>
                              <span className={`font-semibold ${isMin ? "text-emerald-600" : isMax ? "text-red-600" : "text-slate-700"}`}>
                                ₹{ch.rate.toLocaleString()}
                              </span>
                              {ch.markup !== 0 && (
                                <div className={`text-xs flex items-center justify-end gap-0.5 ${ch.markup > 0 ? "text-amber-600" : "text-green-600"}`}>
                                  {ch.markup > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                                  {ch.markup > 0 ? "+" : ""}{ch.markup}%
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-300">—</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="px-4 py-3">
                      {parity === "VIOLATION" && (
                        <span className="inline-flex items-center gap-1 bg-red-100 text-red-700 text-xs px-2 py-0.5 rounded-full font-medium">⚠ Violation</span>
                      )}
                      {parity === "WARNING" && (
                        <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-700 text-xs px-2 py-0.5 rounded-full font-medium">~ Variance</span>
                      )}
                      {parity === "OK" && (
                        <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-700 text-xs px-2 py-0.5 rounded-full font-medium">✓ OK</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm text-blue-800">
        <strong>Rate Parity Tip:</strong> Use the Markup % in Rate Mapping to adjust channel-specific rates.
        Rates shown include the markup applied to your base rate entries. OTA commissions are separate.
      </div>
    </div>
  );
}
