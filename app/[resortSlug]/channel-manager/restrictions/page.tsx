"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import { Lock, Plus, Trash2, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

const RESTRICTION_INFO: Record<string, { label: string; desc: string; hasValue: boolean }> = {
  MIN_LOS:            { label: "Minimum Stay",         desc: "Guests must stay at least N nights",   hasValue: true },
  MAX_LOS:            { label: "Maximum Stay",         desc: "Guests can stay at most N nights",     hasValue: true },
  CLOSE_TO_ARRIVAL:   { label: "Close to Arrival",     desc: "No new check-ins on selected days",    hasValue: false },
  CLOSE_TO_DEPARTURE: { label: "Close to Departure",   desc: "No check-outs on selected days",       hasValue: false },
  STOP_SELL:          { label: "Stop Sell",             desc: "Block all new bookings",               hasValue: false },
};

const DAYS = ["MON","TUE","WED","THU","FRI","SAT","SUN"];
const DAY_ENUM = ["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY","SUNDAY"];

export default function RestrictionsPage() {
  const utils = api.useUtils();
  const { data: connections = [] } = api.channel.listConnections.useQuery();
  const { data: roomTypes = [] } = api.roomType.list.useQuery();
  const { data: restrictions = [], isLoading } = api.channel.listRestrictions.useQuery();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    type: "MIN_LOS",
    channelConnectionId: "",
    roomTypeId: "",
    value: "2",
    startDate: new Date().toISOString().split("T")[0],
    endDate: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
    daysOfWeek: [...DAY_ENUM],
  });

  const createR = api.channel.createRestriction.useMutation({
    onSuccess: () => {
      utils.channel.listRestrictions.invalidate();
      setOpen(false);
      toast.success("Restriction created");
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteR = api.channel.deleteRestriction.useMutation({
    onSuccess: () => { utils.channel.listRestrictions.invalidate(); toast.success("Deleted"); },
    onError: (e) => toast.error(e.message),
  });

  const toggleDay = (day: string) => {
    setForm(f => ({
      ...f,
      daysOfWeek: f.daysOfWeek.includes(day)
        ? f.daysOfWeek.filter(d => d !== day)
        : [...f.daysOfWeek, day],
    }));
  };

  const info = RESTRICTION_INFO[form.type];

  const fmt = (d: string | Date) => new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Lock className="h-6 w-6 text-indigo-600" /> Restrictions
          </h1>
          <p className="text-sm text-slate-500 mt-1">Set min/max stay, stop-sell, and close-to-arrival rules</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2"><Plus className="h-4 w-4" /> Add Restriction</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader><DialogTitle>New Restriction</DialogTitle></DialogHeader>
            <div className="space-y-4 mt-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Restriction Type *</Label>
                <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(RESTRICTION_INFO).map(([key, val]) => (
                      <SelectItem key={key} value={key}>{val.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {info && <p className="text-xs text-slate-400 flex items-center gap-1"><Info className="h-3 w-3" />{info.desc}</p>}
              </div>

              {info?.hasValue && (
                <div className="space-y-1.5">
                  <Label className="text-xs">Value (nights)</Label>
                  <Input type="number" min={1} max={365} value={form.value}
                    onChange={e => setForm(f => ({ ...f, value: e.target.value }))} />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Channel (optional)</Label>
                  <Select value={form.channelConnectionId || "all"}
                    onValueChange={v => setForm(f => ({ ...f, channelConnectionId: v === "all" ? "" : v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Channels</SelectItem>
                      {(connections as any[]).map((c: any) => (
                        <SelectItem key={c.id} value={c.id}>{c.channelName}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Room Type (optional)</Label>
                  <Select value={form.roomTypeId || "all"}
                    onValueChange={v => setForm(f => ({ ...f, roomTypeId: v === "all" ? "" : v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Room Types</SelectItem>
                      {(roomTypes as any[]).map((rt: any) => (
                        <SelectItem key={rt.id} value={rt.id}>{rt.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">From *</Label>
                  <Input type="date" value={form.startDate}
                    onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">To *</Label>
                  <Input type="date" value={form.endDate} min={form.startDate}
                    onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))} />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Days of Week</Label>
                <div className="flex gap-1.5 flex-wrap">
                  {DAYS.map((day, i) => (
                    <button key={day} type="button"
                      onClick={() => toggleDay(DAY_ENUM[i])}
                      className={`w-10 h-8 rounded-lg text-xs font-semibold transition-colors ${
                        form.daysOfWeek.includes(DAY_ENUM[i])
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 text-slate-500"
                      }`}>
                      {day}
                    </button>
                  ))}
                </div>
              </div>

              <Button className="w-full"
                onClick={() => createR.mutate({
                  type: form.type as any,
                  channelConnectionId: form.channelConnectionId || undefined,
                  roomTypeId: form.roomTypeId || undefined,
                  value: info?.hasValue ? parseInt(form.value) : undefined,
                  startDate: new Date(form.startDate),
                  endDate: new Date(form.endDate),
                  daysOfWeek: form.daysOfWeek as any[],
                })}
                disabled={createR.isPending}>
                {createR.isPending ? "Creating…" : "Create Restriction"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="h-16 bg-slate-100 rounded-xl animate-pulse" />)}</div>
      ) : (restrictions as any[]).length === 0 ? (
        <div className="text-center py-20 text-slate-400">
          <Lock className="h-10 w-10 mx-auto mb-3 text-slate-300" />
          <p className="font-medium">No restrictions set</p>
          <p className="text-xs mt-1">Add min stay, stop-sell, or CTA restrictions for peak dates</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">Type</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">Date Range</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">Channel</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">Room Type</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">Days</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {(restrictions as any[]).map((r: any) => {
                const ri = RESTRICTION_INFO[r.type];
                return (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div>
                        <span className="inline-flex items-center px-2 py-0.5 bg-indigo-100 text-indigo-700 rounded-full text-xs font-medium">
                          {ri?.label ?? r.type}
                        </span>
                        {r.value && <span className="ml-2 text-xs font-semibold text-slate-700">{r.value} nights</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {fmt(r.startDate)} → {fmt(r.endDate)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {r.channelConnection?.channelName ?? <span className="text-slate-400">All</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {r.roomType?.name ?? <span className="text-slate-400">All</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-0.5">
                        {DAY_ENUM.map((d, i) => (
                          <span key={d} className={`text-[9px] font-bold w-5 h-5 rounded flex items-center justify-center ${
                            (r.daysOfWeek ?? DAY_ENUM).includes(d)
                              ? "bg-indigo-100 text-indigo-700"
                              : "bg-slate-100 text-slate-300"
                          }`}>{DAYS[i]}</span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="ghost" className="text-red-500 h-7"
                        onClick={() => deleteR.mutate({ id: r.id })}
                        disabled={deleteR.isPending}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
