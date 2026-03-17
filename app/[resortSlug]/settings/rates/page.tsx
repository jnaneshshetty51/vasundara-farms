"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Plus, IndianRupee, ChevronDown, ChevronRight, Trash2, Pencil,
} from "lucide-react";

const RATE_PLAN_TYPES = [
  "ROOM_ONLY", "BED_AND_BREAKFAST", "HALF_BOARD", "FULL_BOARD", "ALL_INCLUSIVE",
] as const;

const DAYS = ["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY","SUNDAY"] as const;

const TYPE_LABEL: Record<string, string> = {
  ROOM_ONLY: "Room Only", BED_AND_BREAKFAST: "B&B",
  HALF_BOARD: "Half Board", FULL_BOARD: "Full Board", ALL_INCLUSIVE: "All Inclusive",
};

function fmtDate(d: Date | string) {
  return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

// ── Add Rate Entry dialog ───────────────────────────────────────────────────
function AddRateEntryDialog({
  ratePlanId, roomTypes, onCreated,
}: { ratePlanId: string; roomTypes: any[]; onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    roomTypeId: "", startDate: "", endDate: "",
    singleRate: "", doubleRate: "",
    daysOfWeek: [...DAYS] as string[],
  });

  const create = api.ratePlan.createRateEntry.useMutation({
    onSuccess: () => {
      onCreated();
      setOpen(false);
      setForm({ roomTypeId: "", startDate: "", endDate: "", singleRate: "", doubleRate: "", daysOfWeek: [...DAYS] });
      toast.success("Rate entry added");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const toggleDay = (day: string) => {
    setForm(f => ({
      ...f,
      daysOfWeek: f.daysOfWeek.includes(day)
        ? f.daysOfWeek.filter(d => d !== day)
        : [...f.daysOfWeek, day],
    }));
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="gap-1 h-8 text-xs">
          <Plus className="h-3.5 w-3.5" /> Add Rate
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>Add Rate Entry</DialogTitle></DialogHeader>
        <div className="space-y-4 mt-2">
          <div className="space-y-1">
            <Label className="text-xs">Room Type *</Label>
            <Select value={form.roomTypeId || "none"} onValueChange={v => setForm(f => ({ ...f, roomTypeId: v === "none" ? "" : v }))}>
              <SelectTrigger><SelectValue placeholder="Select room type" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Choose type…</SelectItem>
                {roomTypes.map((rt: any) => (
                  <SelectItem key={rt.id} value={rt.id}>{rt.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label className="text-xs">From *</Label>
              <Input type="date" value={form.startDate}
                onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">To *</Label>
              <Input type="date" value={form.endDate} min={form.startDate}
                onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Single Rate (₹) *</Label>
              <Input type="number" min={0} placeholder="0"
                value={form.singleRate} onChange={e => setForm(f => ({ ...f, singleRate: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Double Rate (₹) *</Label>
              <Input type="number" min={0} placeholder="0"
                value={form.doubleRate} onChange={e => setForm(f => ({ ...f, doubleRate: e.target.value }))} />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Applicable Days</Label>
            <div className="flex flex-wrap gap-1.5">
              {DAYS.map(day => (
                <button key={day} type="button"
                  onClick={() => toggleDay(day)}
                  className={`px-2 py-0.5 rounded text-xs font-medium border transition-colors ${
                    form.daysOfWeek.includes(day)
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white text-slate-600 border-slate-300 hover:border-indigo-400"
                  }`}>
                  {day.slice(0, 3)}
                </button>
              ))}
            </div>
          </div>
          <Button className="w-full"
            disabled={!form.roomTypeId || !form.startDate || !form.endDate || !form.singleRate || !form.doubleRate || create.isPending}
            onClick={() => create.mutate({
              ratePlanId,
              roomTypeId: form.roomTypeId,
              startDate: new Date(form.startDate),
              endDate: new Date(form.endDate),
              singleRate: Number(form.singleRate),
              doubleRate: Number(form.doubleRate),
              daysOfWeek: form.daysOfWeek as any[],
            })}>
            {create.isPending ? "Adding…" : "Add Rate Entry"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Rate Plan card with expandable rate entries ────────────────────────────
function RatePlanCard({ plan, roomTypes }: { plan: any; roomTypes: any[] }) {
  const [expanded, setExpanded] = useState(false);
  const utils = api.useUtils();

  const { data: planDetail } = api.ratePlan.getById.useQuery(
    { id: plan.id },
    { enabled: expanded }
  );

  const deleteEntry = api.ratePlan.deleteRateEntry.useMutation({
    onSuccess: () => { utils.ratePlan.getById.invalidate({ id: plan.id }); toast.success("Rate entry removed"); },
    onError: (e: any) => toast.error(e.message),
  });

  const entries: any[] = planDetail?.rateEntries ?? [];

  return (
    <div className="bg-white rounded-xl border border-slate-200">
      {/* Header */}
      <div className="p-5">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <p className="font-semibold text-slate-800">{plan.name}</p>
              {plan.code && (
                <span className="font-mono text-xs text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">
                  {plan.code}
                </span>
              )}
              {!plan.isActive && (
                <span className="text-xs bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">Inactive</span>
              )}
            </div>
            {plan.description && <p className="text-xs text-slate-500 mt-0.5">{plan.description}</p>}
          </div>
          <span className="text-xs bg-indigo-100 text-indigo-700 px-2.5 py-1 rounded-full font-semibold">
            {TYPE_LABEL[plan.type] ?? plan.type}
          </span>
        </div>

        {plan.mealInclusions?.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {plan.mealInclusions.map((m: string) => (
              <span key={m} className="text-xs bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded">{m}</span>
            ))}
          </div>
        )}

        <div className="mt-3 flex items-center justify-between">
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span>{plan._count?.rateEntries ?? 0} rate entries</span>
            <span>{plan._count?.reservationRooms ?? 0} bookings</span>
          </div>
          <button
            className="flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-700 font-medium"
            onClick={() => setExpanded(e => !e)}
          >
            {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            {expanded ? "Hide" : "Manage"} Rates
          </button>
        </div>
      </div>

      {/* Expanded: rate entries */}
      {expanded && (
        <div className="border-t border-slate-100 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-700">Rate Entries</p>
            <AddRateEntryDialog
              ratePlanId={plan.id}
              roomTypes={roomTypes}
              onCreated={() => utils.ratePlan.getById.invalidate({ id: plan.id })}
            />
          </div>

          {entries.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-4">
              No rate entries yet. Add rates per room type and date range.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className="text-left pb-2 text-xs font-semibold text-slate-500">Room Type</th>
                    <th className="text-left pb-2 text-xs font-semibold text-slate-500">Period</th>
                    <th className="text-left pb-2 text-xs font-semibold text-slate-500">Days</th>
                    <th className="text-right pb-2 text-xs font-semibold text-slate-500">Single</th>
                    <th className="text-right pb-2 text-xs font-semibold text-slate-500">Double</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {entries.map((entry: any) => (
                    <tr key={entry.id}>
                      <td className="py-2 font-medium text-slate-700">
                        {entry.roomType?.name ?? "—"}
                      </td>
                      <td className="py-2 text-slate-500 text-xs">
                        {fmtDate(entry.startDate)} – {fmtDate(entry.endDate)}
                      </td>
                      <td className="py-2">
                        <div className="flex flex-wrap gap-0.5">
                          {(entry.daysOfWeek ?? []).map((d: string) => (
                            <span key={d} className="text-xs bg-slate-100 text-slate-600 px-1 rounded">
                              {d.slice(0, 3)}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-2 text-right font-semibold text-slate-800">
                        ₹{Number(entry.singleRate).toLocaleString()}
                      </td>
                      <td className="py-2 text-right font-semibold text-slate-800">
                        ₹{Number(entry.doubleRate).toLocaleString()}
                      </td>
                      <td className="py-2 text-right">
                        <button
                          className="text-red-400 hover:text-red-600 p-1"
                          onClick={() => deleteEntry.mutate({ id: entry.id })}
                          disabled={deleteEntry.isPending}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────
export default function RatesSettingsPage() {
  const utils = api.useUtils();
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    name: "", code: "", type: "ROOM_ONLY" as typeof RATE_PLAN_TYPES[number],
    description: "", mealInclusions: "",
  });

  const { data: roomTypesData } = api.roomType.list.useQuery();
  const roomTypes = (roomTypesData ?? []) as any[];
  const { data: plansData, refetch } = api.ratePlan.list.useQuery();
  const ratePlans = (plansData ?? []) as any[];

  const createPlan = api.ratePlan.create.useMutation({
    onSuccess: () => {
      toast.success("Rate plan created");
      setCreateOpen(false);
      setForm({ name: "", code: "", type: "ROOM_ONLY", description: "", mealInclusions: "" });
      void refetch();
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Rate Plans</h2>
          <p className="text-sm text-slate-500 mt-1">Pricing plans with per-room-type, seasonal rate entries</p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2"><Plus className="h-4 w-4" /> New Rate Plan</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader><DialogTitle>Create Rate Plan</DialogTitle></DialogHeader>
            <div className="space-y-3 mt-2">
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Name *</Label>
                  <Input placeholder="e.g. Summer Package" value={form.name}
                    onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Code</Label>
                  <Input placeholder="e.g. SUMMER" value={form.code}
                    onChange={e => setForm(f => ({ ...f, code: e.target.value }))} />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Type *</Label>
                <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v as any }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {RATE_PLAN_TYPES.map(t => (
                      <SelectItem key={t} value={t}>{TYPE_LABEL[t]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Description</Label>
                <Input placeholder="Brief description" value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Meal Inclusions</Label>
                <Input placeholder="e.g. Breakfast, Welcome drink (comma-separated)" value={form.mealInclusions}
                  onChange={e => setForm(f => ({ ...f, mealInclusions: e.target.value }))} />
              </div>
              <Button className="w-full" disabled={!form.name || createPlan.isPending}
                onClick={() => createPlan.mutate({
                  name: form.name,
                  code: form.code || undefined,
                  type: form.type,
                  description: form.description || undefined,
                  mealInclusions: form.mealInclusions
                    ? form.mealInclusions.split(",").map(s => s.trim()).filter(Boolean)
                    : undefined,
                })}>
                {createPlan.isPending ? "Creating…" : "Create Plan"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {ratePlans.length === 0 ? (
        <div className="text-center py-20 text-slate-400">
          <IndianRupee className="mx-auto h-10 w-10 mb-3 text-slate-300" />
          <p className="text-sm font-medium">No rate plans configured</p>
          <p className="text-xs mt-1">Create rate plans to define pricing tiers, then add seasonal rate entries per room type</p>
        </div>
      ) : (
        <div className="space-y-4">
          {ratePlans.map((plan: any) => (
            <RatePlanCard key={plan.id} plan={plan} roomTypes={roomTypes} />
          ))}
        </div>
      )}
    </div>
  );
}
