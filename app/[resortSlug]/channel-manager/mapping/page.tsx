"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import { Map, Check, X, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function MappingPage() {
  const utils = api.useUtils();
  const { data: connections = [] } = api.channel.listConnections.useQuery();
  const { data: roomTypes = [] } = api.roomType.list.useQuery();
  const { data: ratePlans = [] } = api.ratePlan.list.useQuery();

  const [activeTab, setActiveTab] = useState<"rooms" | "rates">("rooms");
  const [selectedConn, setSelectedConn] = useState<string>("");
  const [editingRoom, setEditingRoom] = useState<Record<string, string>>({});
  const [editingRoomName, setEditingRoomName] = useState<Record<string, string>>({});
  const [editingRate, setEditingRate] = useState<Record<string, string>>({});
  const [editingMarkup, setEditingMarkup] = useState<Record<string, string>>({});

  const upsertRoom = api.channel.upsertRoomMapping.useMutation({
    onSuccess: () => { utils.channel.getConnection.invalidate(); toast.success("Room mapping saved"); },
    onError: (e) => toast.error(e.message),
  });

  const deleteRoom = api.channel.deleteRoomMapping.useMutation({
    onSuccess: () => { utils.channel.getConnection.invalidate(); toast.success("Mapping removed"); },
    onError: (e) => toast.error(e.message),
  });

  const upsertRate = api.channel.upsertRateMapping.useMutation({
    onSuccess: () => { utils.channel.getConnection.invalidate(); toast.success("Rate mapping saved"); },
    onError: (e) => toast.error(e.message),
  });

  const deleteRate = api.channel.deleteRateMapping.useMutation({
    onSuccess: () => { utils.channel.getConnection.invalidate(); toast.success("Mapping removed"); },
    onError: (e) => toast.error(e.message),
  });

  const connId = selectedConn || (connections as any[])[0]?.id;
  const { data: connDetail } = api.channel.getConnection.useQuery(
    { id: connId },
    { enabled: !!connId }
  );

  const roomMappingMap: Record<string, any> = {};
  const rateMappingMap: Record<string, any> = {};
  if (connDetail) {
    for (const m of (connDetail as any).roomMappings ?? []) roomMappingMap[m.roomTypeId] = m;
    for (const m of (connDetail as any).rateMappings ?? []) rateMappingMap[m.ratePlanId] = m;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2"><Map className="h-6 w-6 text-indigo-600" /> Room & Rate Mapping</h1>
        <p className="text-sm text-slate-500 mt-1">Map your room types and rate plans to OTA codes</p>
      </div>

      {(connections as any[]).length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <p>No channels connected. <a href="connections" className="text-indigo-600 underline">Add a channel first.</a></p>
        </div>
      ) : (
        <>
          {/* Channel Selector */}
          <div className="flex gap-2 flex-wrap">
            {(connections as any[]).map((conn: any) => (
              <button key={conn.id}
                onClick={() => setSelectedConn(conn.id)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  (connId === conn.id)
                    ? "bg-indigo-600 text-white"
                    : "bg-white border border-slate-200 text-slate-700 hover:border-indigo-300"
                }`}>
                {conn.channelName}
              </button>
            ))}
          </div>

          {/* Tabs */}
          <div className="flex gap-1 bg-slate-100 p-1 rounded-lg w-fit">
            <button onClick={() => setActiveTab("rooms")}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${activeTab === "rooms" ? "bg-white shadow-sm text-slate-900" : "text-slate-500"}`}>
              Room Types
            </button>
            <button onClick={() => setActiveTab("rates")}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${activeTab === "rates" ? "bg-white shadow-sm text-slate-900" : "text-slate-500"}`}>
              Rate Plans
            </button>
          </div>

          {activeTab === "rooms" && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">Your Room Type</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">OTA Room Type ID</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">OTA Room Type Name</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">Status</th>
                    <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {(roomTypes as any[]).map((rt: any) => {
                    const existing = roomMappingMap[rt.id];
                    const draft = editingRoom[rt.id];
                    const draftName = editingRoomName[rt.id];
                    return (
                      <tr key={rt.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{rt.name}</p>
                          {rt.code && <p className="text-xs text-slate-400">{rt.code}</p>}
                        </td>
                        <td className="px-4 py-3">
                          <Input
                            className="h-8 text-xs w-36"
                            placeholder="e.g. ROOM_DBL_01"
                            value={draft ?? existing?.otaRoomTypeId ?? ""}
                            onChange={e => setEditingRoom(prev => ({ ...prev, [rt.id]: e.target.value }))}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <Input
                            className="h-8 text-xs w-40"
                            placeholder="Double Room"
                            value={draftName ?? existing?.otaRoomTypeName ?? ""}
                            onChange={e => setEditingRoomName(prev => ({ ...prev, [rt.id]: e.target.value }))}
                          />
                        </td>
                        <td className="px-4 py-3">
                          {existing ? (
                            <span className="flex items-center gap-1 text-xs text-emerald-600"><Check className="h-3.5 w-3.5" /> Mapped</span>
                          ) : (
                            <span className="text-xs text-slate-400">Not mapped</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {(draft || existing) && (
                              <Button size="sm" variant="outline" className="h-7 text-xs"
                                onClick={() => {
                                  const val = draft ?? existing?.otaRoomTypeId;
                                  if (!val) return;
                                  upsertRoom.mutate({
                                    channelConnectionId: connId,
                                    roomTypeId: rt.id,
                                    otaRoomTypeId: val,
                                    otaRoomTypeName: draftName ?? existing?.otaRoomTypeName,
                                  });
                                  setEditingRoom(p => { const n = { ...p }; delete n[rt.id]; return n; });
                                  setEditingRoomName(p => { const n = { ...p }; delete n[rt.id]; return n; });
                                }}
                                disabled={upsertRoom.isPending}>
                                Save
                              </Button>
                            )}
                            {existing && (
                              <Button size="sm" variant="ghost" className="h-7 text-xs text-red-500"
                                onClick={() => deleteRoom.mutate({ id: existing.id })}
                                disabled={deleteRoom.isPending}>
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === "rates" && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">Your Rate Plan</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">OTA Rate Plan ID</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">Markup %</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">Status</th>
                    <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {(ratePlans as any[]).map((rp: any) => {
                    const existing = rateMappingMap[rp.id];
                    const draft = editingRate[rp.id];
                    const draftMarkup = editingMarkup[rp.id];
                    return (
                      <tr key={rp.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{rp.name}</p>
                          <p className="text-xs text-slate-400">{rp.type.replace("_", " ")}</p>
                        </td>
                        <td className="px-4 py-3">
                          <Input className="h-8 text-xs w-36" placeholder="RATE-001"
                            value={draft ?? existing?.otaRatePlanId ?? ""}
                            onChange={e => setEditingRate(p => ({ ...p, [rp.id]: e.target.value }))} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <Input className="h-8 text-xs w-20" placeholder="0" type="number"
                              value={draftMarkup ?? String(existing?.markupPercent ?? "0")}
                              onChange={e => setEditingMarkup(p => ({ ...p, [rp.id]: e.target.value }))} />
                            <span className="text-xs text-slate-400">%</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {existing ? (
                            <span className="flex items-center gap-1 text-xs text-emerald-600"><Check className="h-3.5 w-3.5" /> Mapped</span>
                          ) : (
                            <span className="text-xs text-slate-400">Not mapped</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {(draft || existing) && (
                              <Button size="sm" variant="outline" className="h-7 text-xs"
                                onClick={() => {
                                  const val = draft ?? existing?.otaRatePlanId;
                                  if (!val) return;
                                  upsertRate.mutate({
                                    channelConnectionId: connId,
                                    ratePlanId: rp.id,
                                    otaRatePlanId: val,
                                    markupPercent: parseFloat(draftMarkup ?? String(existing?.markupPercent ?? 0)),
                                  });
                                  setEditingRate(p => { const n = { ...p }; delete n[rp.id]; return n; });
                                  setEditingMarkup(p => { const n = { ...p }; delete n[rp.id]; return n; });
                                }}
                                disabled={upsertRate.isPending}>
                                Save
                              </Button>
                            )}
                            {existing && (
                              <Button size="sm" variant="ghost" className="h-7 text-xs text-red-500"
                                onClick={() => deleteRate.mutate({ id: existing.id })}
                                disabled={deleteRate.isPending}>
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
