"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
    Plus, Dumbbell, Clock, MapPin, Users, CalendarDays, IndianRupee, Trash2,
} from "lucide-react";
import { format } from "date-fns";

/* ─── Category Colors ──────────────────────────────────────────── */
const CAT_COLORS: Record<string, string> = {
    Adventure: "bg-orange-100 text-orange-700",
    Wellness: "bg-cyan-100 text-cyan-700",
    Sports: "bg-green-100 text-green-700",
    Kids: "bg-pink-100 text-pink-700",
    Cultural: "bg-violet-100 text-violet-700",
    Water: "bg-blue-100 text-blue-700",
};
function catColor(c: string) { return CAT_COLORS[c] ?? "bg-slate-100 text-slate-600"; }

const SLOT_STATUS_COLORS: Record<string, string> = {
    OPEN: "bg-emerald-100 text-emerald-700",
    FULL: "bg-amber-100 text-amber-700",
    CANCELLED: "bg-red-100 text-red-600",
    COMPLETED: "bg-slate-100 text-slate-600",
};

/* ═══════════════════════════════════════════════════════════════ */
export default function ActivitiesPage() {
    const utils = api.useUtils();

    /* ─── Data Queries ──────────────────────────────────────────── */
    const { data: activities = [], isLoading } = api.spa.getActivities.useQuery({ includeInactive: false });
    const [slotDate, setSlotDate] = useState(new Date().toISOString().split("T")[0]);
    const { data: slots = [] } = api.spa.getActivitySlots.useQuery({ date: new Date(slotDate) });
    const { data: bookings = [] } = api.spa.getActivityBookings.useQuery({});

    /* ─── Mutations ─────────────────────────────────────────────── */
    const upsertActivity = api.spa.upsertActivity.useMutation({
        onSuccess: () => { utils.spa.getActivities.invalidate(); toast.success("Activity saved"); },
        onError: (e: any) => toast.error(e.message),
    });
    const deleteActivity = api.spa.deleteActivity.useMutation({
        onSuccess: () => { utils.spa.getActivities.invalidate(); toast.success("Activity removed"); },
        onError: (e: any) => toast.error(e.message),
    });
    const createSlot = api.spa.createActivitySlot.useMutation({
        onSuccess: () => { utils.spa.getActivitySlots.invalidate(); toast.success("Slot created"); },
        onError: (e: any) => toast.error(e.message),
    });
    const updateSlot = api.spa.updateSlotStatus.useMutation({
        onSuccess: () => { utils.spa.getActivitySlots.invalidate(); toast.success("Slot updated"); },
        onError: (e: any) => toast.error(e.message),
    });
    const bookSlot = api.spa.bookActivitySlot.useMutation({
        onSuccess: () => { utils.spa.getActivityBookings.invalidate(); utils.spa.getActivitySlots.invalidate(); toast.success("Booking confirmed"); },
        onError: (e: any) => toast.error(e.message),
    });
    const cancelBooking = api.spa.cancelActivityBooking.useMutation({
        onSuccess: () => { utils.spa.getActivityBookings.invalidate(); utils.spa.getActivitySlots.invalidate(); toast.success("Booking cancelled"); },
        onError: (e: any) => toast.error(e.message),
    });

    /* ─── Grouped activities ────────────────────────────────────── */
    const grouped = (activities as any[]).reduce((acc: Record<string, any[]>, a: any) => {
        const c = a.category || "General";
        if (!acc[c]) acc[c] = [];
        acc[c].push(a);
        return acc;
    }, {});

    if (isLoading) return <div className="text-center py-16 text-slate-400">Loading…</div>;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                        <Dumbbell className="h-6 w-6 text-indigo-600" /> Activities
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">Manage resort activities, schedule slots &amp; bookings</p>
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-3">
                {[
                    { label: "Activities", value: (activities as any[]).length, icon: Dumbbell },
                    { label: "Today's Slots", value: (slots as any[]).length, icon: CalendarDays },
                    { label: "Recent Bookings", value: (bookings as any[]).length, icon: Users },
                ].map(({ label, value, icon: Icon }) => (
                    <Card key={label}><CardContent className="pt-4 pb-4">
                        <div className="flex items-center gap-2 text-slate-500">
                            <Icon className="h-4 w-4" />
                            <p className="text-xs uppercase tracking-wide">{label}</p>
                        </div>
                        <p className="text-2xl font-bold mt-1 text-slate-900">{value}</p>
                    </CardContent></Card>
                ))}
            </div>

            {/* Tabs */}
            <Tabs defaultValue="activities">
                <TabsList>
                    <TabsTrigger value="activities">Activities</TabsTrigger>
                    <TabsTrigger value="slots">Slot Schedule</TabsTrigger>
                    <TabsTrigger value="bookings">Bookings</TabsTrigger>
                </TabsList>

                {/* ─── ACTIVITIES TAB ────────────────────────────────── */}
                <TabsContent value="activities" className="mt-4 space-y-5">
                    <div className="flex justify-end">
                        <AddActivityDialog onSave={(d) => upsertActivity.mutate(d)} saving={upsertActivity.isPending} />
                    </div>

                    {Object.keys(grouped).length === 0 ? (
                        <Card><CardContent className="py-16 text-center text-slate-400">
                            <Dumbbell className="mx-auto h-10 w-10 mb-3 text-slate-300" />
                            <p className="text-sm font-medium">No activities yet</p>
                        </CardContent></Card>
                    ) : (
                        Object.entries(grouped).map(([cat, items]) => (
                            <div key={cat}>
                                <div className="flex items-center gap-2 mb-3">
                                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${catColor(cat)}`}>{cat}</span>
                                    <span className="text-xs text-slate-400">{(items as any[]).length}</span>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
                                    {(items as any[]).map((a: any) => (
                                        <div key={a.id} className="bg-white rounded-xl border border-slate-200 p-5 hover:shadow-sm transition-shadow">
                                            <div className="flex items-start justify-between gap-2 mb-2">
                                                <div className="min-w-0">
                                                    <p className="font-semibold text-slate-800 truncate">{a.name}</p>
                                                    {a.description && <p className="text-xs text-slate-500 mt-1 line-clamp-2">{a.description}</p>}
                                                </div>
                                                <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-slate-400 hover:text-red-500"
                                                    onClick={() => deleteActivity.mutate({ id: a.id })}>
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </Button>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-3">
                                                <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{a.durationMin} min</span>
                                                <span className="flex items-center gap-1"><Users className="h-3 w-3" />Cap: {a.capacity}</span>
                                                {a.location && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{a.location}</span>}
                                            </div>
                                            <div className="flex items-center justify-between mt-3">
                                                <span className="flex items-center gap-0.5 font-semibold text-sm text-indigo-600">
                                                    <IndianRupee className="h-3.5 w-3.5" />{Number(a.price).toLocaleString("en-IN")}
                                                </span>
                                                <span className="text-xs text-slate-400">{a._count?.slots ?? 0} slots · {a._count?.guides ?? 0} guides</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))
                    )}
                </TabsContent>

                {/* ─── SLOTS TAB ─────────────────────────────────────── */}
                <TabsContent value="slots" className="mt-4 space-y-4">
                    <div className="flex items-center gap-3 flex-wrap">
                        <label className="text-sm text-slate-600">Date:</label>
                        <Input type="date" value={slotDate} onChange={(e) => setSlotDate(e.target.value)} className="w-44" />
                        <CreateSlotDialog activities={activities as any[]} slotDate={slotDate}
                            onSave={(d) => createSlot.mutate(d)} saving={createSlot.isPending} />
                    </div>

                    {(slots as any[]).length === 0 ? (
                        <Card><CardContent className="py-12 text-center text-slate-400">
                            <CalendarDays className="mx-auto h-10 w-10 mb-3 text-slate-300" />
                            <p>No slots scheduled for this date</p>
                        </CardContent></Card>
                    ) : (
                        <div className="space-y-3">
                            {(slots as any[]).map((s: any) => {
                                const pct = s.maxCapacity > 0 ? Math.round((s.booked / s.maxCapacity) * 100) : 0;
                                return (
                                    <Card key={s.id}>
                                        <CardContent className="pt-4 pb-4">
                                            <div className="flex items-start justify-between gap-4">
                                                <div className="space-y-1 flex-1 min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <p className="font-semibold text-slate-900">{s.activity?.name}</p>
                                                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${SLOT_STATUS_COLORS[s.status]}`}>
                                                            {s.status}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-3 text-xs text-slate-500">
                                                        <span className="flex items-center gap-1">
                                                            <Clock className="h-3 w-3" />
                                                            {format(new Date(s.startTime), "hh:mm a")} – {format(new Date(s.endTime), "hh:mm a")}
                                                        </span>
                                                        {s.guide && <span>Guide: {s.guide.staff?.user?.firstName} {s.guide.staff?.user?.lastName}</span>}
                                                    </div>
                                                    {/* Capacity bar */}
                                                    <div className="flex items-center gap-2 mt-1">
                                                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                                            <div className="h-full rounded-full transition-all"
                                                                style={{ width: `${pct}%`, background: pct >= 100 ? "#f59e0b" : "#6366f1" }} />
                                                        </div>
                                                        <span className="text-xs text-slate-500 whitespace-nowrap">{s.booked}/{s.maxCapacity}</span>
                                                    </div>
                                                </div>
                                                <div className="flex flex-col gap-1">
                                                    {s.status === "OPEN" && (
                                                        <>
                                                            <BookSlotDialog slot={s} onSave={(d) => bookSlot.mutate(d)} saving={bookSlot.isPending} />
                                                            <Button size="sm" variant="outline" className="h-7 text-xs text-red-600 border-red-200"
                                                                onClick={() => updateSlot.mutate({ id: s.id, status: "CANCELLED" })}>Cancel</Button>
                                                        </>
                                                    )}
                                                    {s.status === "FULL" && (
                                                        <Button size="sm" className="h-7 text-xs bg-green-600 hover:bg-green-700"
                                                            onClick={() => updateSlot.mutate({ id: s.id, status: "COMPLETED" })}>Complete</Button>
                                                    )}
                                                </div>
                                            </div>
                                            {s.notes && <p className="text-xs text-slate-400 mt-2 border-t pt-2">{s.notes}</p>}
                                        </CardContent>
                                    </Card>
                                );
                            })}
                        </div>
                    )}
                </TabsContent>

                {/* ─── BOOKINGS TAB ──────────────────────────────────── */}
                <TabsContent value="bookings" className="mt-4">
                    {(bookings as any[]).length === 0 ? (
                        <Card><CardContent className="py-12 text-center text-slate-400">No bookings yet</CardContent></Card>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b text-left text-xs text-slate-500 uppercase">
                                        <th className="py-2 pr-4">Guest</th>
                                        <th className="py-2 pr-4">Activity</th>
                                        <th className="py-2 pr-4">Pax</th>
                                        <th className="py-2 pr-4">Amount</th>
                                        <th className="py-2 pr-4">Status</th>
                                        <th className="py-2" />
                                    </tr>
                                </thead>
                                <tbody>
                                    {(bookings as any[]).map((b: any) => (
                                        <tr key={b.id} className="border-b last:border-0 hover:bg-slate-50">
                                            <td className="py-2.5 pr-4 font-medium text-slate-800">{b.guestName}</td>
                                            <td className="py-2.5 pr-4 text-slate-600">{b.slot?.activity?.name}</td>
                                            <td className="py-2.5 pr-4">{b.pax}</td>
                                            <td className="py-2.5 pr-4 font-semibold text-indigo-600">₹{Number(b.amount).toLocaleString("en-IN")}</td>
                                            <td className="py-2.5 pr-4">
                                                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${b.status === "CANCELLED" ? "bg-red-100 text-red-600" : "bg-green-100 text-green-700"}`}>
                                                    {b.status}
                                                </span>
                                            </td>
                                            <td className="py-2.5">
                                                {b.status !== "CANCELLED" && (
                                                    <Button size="sm" variant="outline" className="h-7 text-xs text-red-600 border-red-200"
                                                        disabled={cancelBooking.isPending}
                                                        onClick={() => cancelBooking.mutate({ id: b.id })}>
                                                        Cancel
                                                    </Button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </TabsContent>
            </Tabs>
        </div>
    );
}

/* ═══════════════════════════════════════════════════════════════
   DIALOGS
   ═══════════════════════════════════════════════════════════════ */

function AddActivityDialog({ onSave, saving }: { onSave: (d: any) => void; saving: boolean }) {
    const [open, setOpen] = useState(false);
    const [f, setF] = useState({ name: "", description: "", category: "", location: "", durationMin: "60", capacity: "10", price: "0" });

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button className="gap-2"><Plus className="h-4 w-4" /> Add Activity</Button></DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader><DialogTitle>New Activity</DialogTitle></DialogHeader>
                <div className="space-y-3 mt-2">
                    <div className="space-y-1"><Label className="text-xs">Name *</Label>
                        <Input placeholder="e.g. Nature Trek" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
                    <div className="space-y-1"><Label className="text-xs">Category *</Label>
                        <Input placeholder="Adventure, Wellness, Sports…" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} /></div>
                    <div className="space-y-1"><Label className="text-xs">Description</Label>
                        <Textarea placeholder="Brief description…" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} rows={2} /></div>
                    <div className="space-y-1"><Label className="text-xs">Location</Label>
                        <Input placeholder="e.g. Resort Garden" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} /></div>
                    <div className="grid grid-cols-3 gap-3">
                        <div className="space-y-1"><Label className="text-xs">Duration (min) *</Label>
                            <Input type="number" min={15} value={f.durationMin} onChange={(e) => setF({ ...f, durationMin: e.target.value })} /></div>
                        <div className="space-y-1"><Label className="text-xs">Capacity *</Label>
                            <Input type="number" min={1} value={f.capacity} onChange={(e) => setF({ ...f, capacity: e.target.value })} /></div>
                        <div className="space-y-1"><Label className="text-xs">Price (₹)</Label>
                            <Input type="number" min={0} value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></div>
                    </div>
                    <Button className="w-full" disabled={!f.name || !f.category || saving}
                        onClick={() => {
                            onSave({
                                name: f.name, description: f.description || undefined, category: f.category, location: f.location || undefined,
                                durationMin: Number(f.durationMin), capacity: Number(f.capacity), price: Number(f.price)
                            });
                            setOpen(false);
                        }}>
                        {saving ? "Saving…" : "Add Activity"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}

function CreateSlotDialog({ activities, slotDate, onSave, saving }: {
    activities: any[]; slotDate: string; onSave: (d: any) => void; saving: boolean;
}) {
    const [open, setOpen] = useState(false);
    const [f, setF] = useState({ activityId: "", startTime: "", maxCapacity: "10", notes: "" });

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button variant="outline" className="gap-2"><Plus className="h-4 w-4" /> Create Slot</Button></DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader><DialogTitle>Schedule Activity Slot</DialogTitle></DialogHeader>
                <div className="space-y-3 mt-2">
                    <div className="space-y-1"><Label className="text-xs">Activity *</Label>
                        <Select value={f.activityId} onValueChange={(v) => setF({ ...f, activityId: v })}>
                            <SelectTrigger><SelectValue placeholder="Select activity" /></SelectTrigger>
                            <SelectContent>
                                {activities.map((a: any) => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-1"><Label className="text-xs">Start Time *</Label>
                        <Input type="datetime-local" value={f.startTime} onChange={(e) => setF({ ...f, startTime: e.target.value })} /></div>
                    <div className="space-y-1"><Label className="text-xs">Max Capacity</Label>
                        <Input type="number" min={1} value={f.maxCapacity} onChange={(e) => setF({ ...f, maxCapacity: e.target.value })} /></div>
                    <div className="space-y-1"><Label className="text-xs">Notes</Label>
                        <Input placeholder="Optional notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></div>
                    <Button className="w-full" disabled={!f.activityId || !f.startTime || saving}
                        onClick={() => {
                            onSave({ activityId: f.activityId, startTime: new Date(f.startTime), maxCapacity: Number(f.maxCapacity), notes: f.notes || undefined });
                            setOpen(false);
                        }}>
                        {saving ? "Creating…" : "Create Slot"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}

function BookSlotDialog({ slot, onSave, saving }: { slot: any; onSave: (d: any) => void; saving: boolean }) {
    const [open, setOpen] = useState(false);
    const [f, setF] = useState({ guestName: "", guestPhone: "", pax: "1", notes: "" });

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button size="sm" className="h-7 text-xs bg-indigo-600 hover:bg-indigo-700">Book</Button></DialogTrigger>
            <DialogContent className="sm:max-w-sm">
                <DialogHeader><DialogTitle>Book Slot — {slot.activity?.name}</DialogTitle></DialogHeader>
                <div className="space-y-3 mt-2">
                    <Input placeholder="Guest name *" value={f.guestName} onChange={(e) => setF({ ...f, guestName: e.target.value })} />
                    <Input placeholder="Phone (optional)" value={f.guestPhone} onChange={(e) => setF({ ...f, guestPhone: e.target.value })} />
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1"><Label className="text-xs">Pax *</Label>
                            <Input type="number" min={1} max={slot.maxCapacity - slot.booked} value={f.pax}
                                onChange={(e) => setF({ ...f, pax: e.target.value })} /></div>
                    </div>
                    <Input placeholder="Notes (optional)" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
                    <Button className="w-full" disabled={!f.guestName || saving}
                        onClick={() => {
                            onSave({ slotId: slot.id, guestName: f.guestName, guestPhone: f.guestPhone || undefined, pax: Number(f.pax), notes: f.notes || undefined });
                            setOpen(false);
                        }}>
                        {saving ? "Booking…" : "Confirm Booking"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
