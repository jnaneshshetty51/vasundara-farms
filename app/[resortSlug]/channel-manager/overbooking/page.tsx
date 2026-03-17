"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import { Shield, Plus, Trash2, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

export default function OverbookingPage() {
  const utils = api.useUtils();
  const { data: settings = [], isLoading } = api.channel.getOverbookingSettings.useQuery();
  const { data: roomTypes = [] } = api.roomType.list.useQuery();

  const [addingFor, setAddingFor] = useState<string | null>(null);
  const [bufferVal, setBufferVal] = useState("0");
  const [showAdd, setShowAdd] = useState(false);
  const [newRoomTypeId, setNewRoomTypeId] = useState("ALL");
  const [newBuffer, setNewBuffer] = useState("0");

  const upsert = api.channel.upsertOverbookingSetting.useMutation({
    onSuccess: () => {
      utils.channel.getOverbookingSettings.invalidate();
      toast.success("Overbooking protection updated");
      setShowAdd(false);
      setAddingFor(null);
    },
    onError: (e) => toast.error(e.message),
  });

  const remove = api.channel.deleteOverbookingSetting.useMutation({
    onSuccess: () => { utils.channel.getOverbookingSettings.invalidate(); toast.success("Setting removed"); },
    onError: (e) => toast.error(e.message),
  });

  const existingRoomTypeIds = new Set((settings as any[]).map((s: any) => s.roomTypeId ?? "ALL"));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Shield className="h-6 w-6 text-indigo-600" /> Overbooking Protection
          </h1>
          <p className="text-sm text-slate-500 mt-1">Reserve a buffer of rooms that won't be sold on OTAs</p>
        </div>
        <Button className="gap-2" onClick={() => setShowAdd(true)}>
          <Plus className="h-4 w-4" /> Add Rule
        </Button>
      </div>

      {/* Info box */}
      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex gap-3">
        <Info className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-blue-800">
          <p className="font-semibold mb-1">How it works</p>
          <p>The buffer is the number of rooms withheld from OTA availability. For example, if you have 10 Standard Rooms and set a buffer of 2, only 8 will be visible on OTAs. This prevents over-selling during walk-in season.</p>
          <p className="mt-1">A global rule (All Room Types) applies to every room type that doesn't have a specific rule.</p>
        </div>
      </div>

      {/* Add new rule form */}
      {showAdd && (
        <div className="bg-white rounded-xl border border-indigo-200 p-5 space-y-4">
          <h3 className="font-semibold text-slate-900">New Overbooking Rule</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Room Type</Label>
              <Select value={newRoomTypeId} onValueChange={setNewRoomTypeId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {!existingRoomTypeIds.has("ALL") && <SelectItem value="ALL">All Room Types (Global)</SelectItem>}
                  {(roomTypes as any[]).filter((rt: any) => !existingRoomTypeIds.has(rt.id)).map((rt: any) => (
                    <SelectItem key={rt.id} value={rt.id}>{rt.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Buffer Rooms</Label>
              <div className="flex items-center gap-2">
                <button onClick={() => setNewBuffer(b => String(Math.max(0, parseInt(b) - 1)))}
                  className="w-9 h-9 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 font-bold">−</button>
                <Input type="number" min={0} max={50} value={newBuffer}
                  onChange={e => setNewBuffer(e.target.value)} className="w-16 text-center" />
                <button onClick={() => setNewBuffer(b => String(Math.min(50, parseInt(b) + 1)))}
                  className="w-9 h-9 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 font-bold">+</button>
                <span className="text-xs text-slate-400">rooms held back</span>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => upsert.mutate({
              roomTypeId: newRoomTypeId === "ALL" ? undefined : newRoomTypeId,
              buffer: parseInt(newBuffer),
            })} disabled={upsert.isPending}>
              {upsert.isPending ? "Saving…" : "Save Rule"}
            </Button>
            <Button variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
          </div>
        </div>
      )}

      {/* Current rules */}
      {isLoading ? (
        <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="h-16 bg-slate-100 rounded-xl animate-pulse" />)}</div>
      ) : (settings as any[]).length === 0 ? (
        <div className="text-center py-16 text-slate-400 bg-white rounded-xl border border-slate-200">
          <Shield className="h-10 w-10 mx-auto mb-2 text-slate-300" />
          <p className="font-medium">No protection rules set</p>
          <p className="text-xs mt-1">All available rooms are distributed to OTAs by default</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {(settings as any[]).map((s: any) => (
            <div key={s.id} className="flex items-center gap-4 px-5 py-4">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                s.buffer === 0 ? "bg-slate-100" : s.buffer <= 2 ? "bg-amber-100" : "bg-red-100"
              }`}>
                <Shield className={`h-5 w-5 ${
                  s.buffer === 0 ? "text-slate-400" : s.buffer <= 2 ? "text-amber-600" : "text-red-600"
                }`} />
              </div>
              <div className="flex-1">
                <p className="font-semibold text-slate-900">
                  {s.roomType?.name ?? "All Room Types (Global)"}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {s.buffer === 0
                    ? "No buffer — all rooms sold on OTAs"
                    : `${s.buffer} room${s.buffer !== 1 ? "s" : ""} withheld from OTA distribution`}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {addingFor === s.id ? (
                  <div className="flex items-center gap-2">
                    <button onClick={() => setBufferVal(b => String(Math.max(0, parseInt(b) - 1)))}
                      className="w-8 h-8 rounded-lg border border-slate-300 text-slate-600 font-bold text-sm">−</button>
                    <Input type="number" min={0} max={50} value={bufferVal}
                      onChange={e => setBufferVal(e.target.value)} className="w-16 h-8 text-center text-sm" />
                    <button onClick={() => setBufferVal(b => String(Math.min(50, parseInt(b) + 1)))}
                      className="w-8 h-8 rounded-lg border border-slate-300 text-slate-600 font-bold text-sm">+</button>
                    <Button size="sm" onClick={() => upsert.mutate({
                      roomTypeId: s.roomType?.id ?? undefined,
                      buffer: parseInt(bufferVal),
                    })} disabled={upsert.isPending}>Save</Button>
                    <Button size="sm" variant="outline" onClick={() => setAddingFor(null)}>Cancel</Button>
                  </div>
                ) : (
                  <>
                    <div className={`text-3xl font-bold ${s.buffer > 0 ? "text-red-600" : "text-slate-300"}`}>
                      {s.buffer}
                    </div>
                    <Button size="sm" variant="outline"
                      onClick={() => { setAddingFor(s.id); setBufferVal(String(s.buffer)); }}>
                      Edit
                    </Button>
                    <Button size="sm" variant="ghost" className="text-red-500"
                      onClick={() => remove.mutate({ id: s.id })} disabled={remove.isPending}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
