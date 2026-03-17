"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import { Leaf, Droplets, Recycle, TrendingUp, Calendar, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from "recharts";
import { format, subDays, startOfDay, endOfDay } from "date-fns";

const COLORS = ["#4f46e5", "#10b981", "#f59e0b", "#ef4444"];

export default function EcoStatsPage() {
  const utils = api.useUtils();
  const [range, setRange] = useState("7");
  const [recordOpen, setRecordOpen] = useState(false);
  const [rooms] = [api.room ? [] : []]; // placeholder until we add room list query
  const [form, setForm] = useState({
    roomId: "", date: new Date().toISOString().slice(0, 10),
    towelReused: false, linenReused: false,
    amenitiesUsed: "0", amenitiesLeft: "0", waterSavedL: "0", notes: "",
  });

  const { data: allRooms = [] } = api.room.list.useQuery(undefined, { staleTime: 60_000 });

  const from = subDays(new Date(), parseInt(range));
  const to = new Date();

  const { data: ecoData, isLoading } = api.housekeeping.getEcoStats.useQuery({ from, to });

  const record = api.housekeeping.recordEcoStat.useMutation({
    onSuccess: () => {
      utils.housekeeping.getEcoStats.invalidate();
      toast.success("Eco data recorded");
      setRecordOpen(false);
      setForm({
        roomId: "", date: new Date().toISOString().slice(0, 10),
        towelReused: false, linenReused: false,
        amenitiesUsed: "0", amenitiesLeft: "0", waterSavedL: "0", notes: "",
      });
    },
    onError: (e) => toast.error(e.message),
  });

  const summary = ecoData?.summary ?? {
    totalRooms: 0, towelReuseRate: 0, linenReuseRate: 0,
    totalWaterSavedL: 0, totalAmenitiesLeft: 0,
  };

  // Daily trend data
  const trendData = (ecoData?.stats ?? []).reduce((acc, s) => {
    const day = format(new Date(s.date), "dd MMM");
    const existing = acc.find((d) => d.date === day);
    if (existing) {
      existing.towelReuse += s.towelReused ? 1 : 0;
      existing.linenReuse += s.linenReused ? 1 : 0;
      existing.waterSaved += s.waterSavedL;
    } else {
      acc.push({
        date: day,
        towelReuse: s.towelReused ? 1 : 0,
        linenReuse: s.linenReused ? 1 : 0,
        waterSaved: s.waterSavedL,
      });
    }
    return acc;
  }, [] as { date: string; towelReuse: number; linenReuse: number; waterSaved: number }[]);

  const pieData = [
    { name: "Towel Reuse", value: summary.towelReuseRate },
    { name: "Linen Reuse", value: summary.linenReuseRate },
    { name: "Amenities Saved", value: summary.totalAmenitiesLeft > 0 ? 60 : 0 },
  ].filter((d) => d.value > 0);

  const kpis = [
    {
      label: "Towel Reuse Rate", value: `${summary.towelReuseRate}%`,
      icon: Recycle, color: "text-indigo-600", bg: "bg-indigo-50",
      desc: "Guests chose to reuse towels",
    },
    {
      label: "Linen Reuse Rate", value: `${summary.linenReuseRate}%`,
      icon: Leaf, color: "text-emerald-600", bg: "bg-emerald-50",
      desc: "Guests chose linen stay-over",
    },
    {
      label: "Water Saved", value: `${summary.totalWaterSavedL.toLocaleString()} L`,
      icon: Droplets, color: "text-blue-600", bg: "bg-blue-50",
      desc: "Estimated from towel/linen reuse",
    },
    {
      label: "Amenities Saved", value: summary.totalAmenitiesLeft.toString(),
      icon: TrendingUp, color: "text-amber-600", bg: "bg-amber-50",
      desc: "Unused amenities not replaced",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Leaf className="h-6 w-6 text-emerald-600" /> Eco Statistics
          </h1>
          <p className="text-sm text-slate-500 mt-1">Sustainability metrics — towel reuse, amenities, water savings</p>
        </div>
        <div className="flex gap-2 items-center">
          <Select value={range} onValueChange={setRange}>
            <SelectTrigger className="w-32 h-9">
              <Calendar className="h-4 w-4 mr-1" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="14">Last 14 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
            </SelectContent>
          </Select>
          <Button className="gap-2 h-9" onClick={() => setRecordOpen(true)}>
            <Leaf className="h-4 w-4" /> Record Data
          </Button>
        </div>
      </div>

      {/* Info */}
      <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 flex gap-3">
        <Info className="h-5 w-5 text-emerald-600 flex-shrink-0 mt-0.5" />
        <p className="text-sm text-emerald-800">
          Housekeeping staff record eco data during stayover cleans — whether towels/linen were left for reuse,
          how many amenities were unused, and estimate water savings (30 L per towel reuse, 60 L per linen reuse).
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map(({ label, value, icon: Icon, color, bg, desc }) => (
          <div key={label} className="bg-white rounded-xl border border-slate-200 p-4">
            <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center mb-3`}>
              <Icon className={`h-5 w-5 ${color}`} />
            </div>
            <p className={`text-3xl font-black ${color}`}>{value}</p>
            <p className="text-sm font-semibold text-slate-700 mt-1">{label}</p>
            <p className="text-xs text-slate-400 mt-0.5">{desc}</p>
          </div>
        ))}
      </div>

      {isLoading ? (
        <div className="h-48 bg-slate-100 rounded-xl animate-pulse" />
      ) : trendData.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Trend chart */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="font-semibold text-slate-900 mb-4">Daily Reuse Trend</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="towelReuse" name="Towel Reuse" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                <Bar dataKey="linenReuse" name="Linen Reuse" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Legend />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Eco distribution pie */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="font-semibold text-slate-900 mb-4">Sustainability Mix</h3>
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={75}
                    label={({ name, value }: { name?: string; value?: number }) => `${name ?? ""} ${value ?? 0}%`}>
                    {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number | undefined) => `${v ?? 0}%`} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-52 flex items-center justify-center text-slate-400 text-sm">No data</div>
            )}
          </div>

          {/* Water savings trend */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 lg:col-span-2">
            <h3 className="font-semibold text-slate-900 mb-4">Water Saved (Litres per Day)</h3>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: number | undefined) => [`${v ?? 0} L`, "Water Saved"]} />
                <Bar dataKey="waterSaved" name="Water Saved (L)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <div className="text-center py-16 text-slate-400">
          <Leaf className="h-12 w-12 mx-auto mb-3 text-slate-300" />
          <p className="font-medium">No eco data recorded yet</p>
          <p className="text-sm mt-1">Start recording towel & linen reuse during stayover cleans</p>
        </div>
      )}

      {/* Record Dialog */}
      <Dialog open={recordOpen} onOpenChange={setRecordOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Leaf className="h-5 w-5 text-emerald-600" /> Record Eco Data
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Room *</Label>
                <Select value={form.roomId} onValueChange={(v) => setForm((f) => ({ ...f, roomId: v }))}>
                  <SelectTrigger className="h-9"><SelectValue placeholder="Select room" /></SelectTrigger>
                  <SelectContent>
                    {(allRooms as any[]).map((r: any) => (
                      <SelectItem key={r.id} value={r.id}>Room {r.number}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Date</Label>
                <Input type="date" value={form.date}
                  onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} />
              </div>
            </div>

            {/* Toggles */}
            <div className="grid grid-cols-2 gap-3">
              {[
                { key: "towelReused", label: "Towels Reused" },
                { key: "linenReused", label: "Linen Reused" },
              ].map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setForm((f) => ({ ...f, [key]: !f[key as "towelReused" | "linenReused"] }))}
                  className={`p-3 rounded-xl border-2 text-sm font-medium transition-all text-left
                    ${form[key as "towelReused" | "linenReused"]
                      ? "border-emerald-400 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-white text-slate-500"}`}
                >
                  <Recycle className="h-4 w-4 mb-1" />
                  {label}
                  <span className="block text-xs font-normal">
                    {form[key as "towelReused" | "linenReused"] ? "Yes" : "No"}
                  </span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[
                { key: "amenitiesUsed", label: "Amenities Used" },
                { key: "amenitiesLeft", label: "Amenities Left" },
                { key: "waterSavedL", label: "Water Saved (L)" },
              ].map(({ key, label }) => (
                <div key={key} className="space-y-1.5">
                  <Label className="text-xs">{label}</Label>
                  <Input type="number" min={0} value={form[key as keyof typeof form] as string}
                    onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} />
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Notes</Label>
              <Input placeholder="Optional notes" value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRecordOpen(false)}>Cancel</Button>
            <Button
              disabled={!form.roomId || record.isPending}
              className="bg-emerald-600 hover:bg-emerald-700"
              onClick={() => record.mutate({
                roomId: form.roomId,
                date: new Date(form.date),
                towelReused: form.towelReused,
                linenReused: form.linenReused,
                amenitiesUsed: parseInt(form.amenitiesUsed) || 0,
                amenitiesLeft: parseInt(form.amenitiesLeft) || 0,
                waterSavedL: parseInt(form.waterSavedL) || 0,
                notes: form.notes || undefined,
              })}
            >
              {record.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
