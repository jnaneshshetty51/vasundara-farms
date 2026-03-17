"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
    UserCheck, Clock, Calendar, IndianRupee, TrendingUp, Lock, Trash2, Star,
} from "lucide-react";
import { format } from "date-fns";

/* ═══════════════════════════════════════════════════════════════ */
export default function TherapistsPage() {
    const utils = api.useUtils();

    /* ─── Data ────────────────────────────────────────────────── */
    const { data: therapists = [], isLoading } = api.spa.getTherapists.useQuery();

    // Schedule state
    const [selTherapist, setSelTherapist] = useState<string>("");
    const [blockDate, setBlockDate] = useState(new Date().toISOString().split("T")[0]);

    const { data: blocks = [] } = api.spa.getTherapistBlocks.useQuery(
        { therapistId: selTherapist, date: new Date(blockDate) },
        { enabled: !!selTherapist }
    );

    // Revenue state
    const today = new Date();
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const [revFrom, setRevFrom] = useState(monthStart.toISOString().split("T")[0]);
    const [revTo, setRevTo] = useState(today.toISOString().split("T")[0]);

    const { data: revenueData = [] } = api.spa.getRevenueByTherapist.useQuery({
        from: new Date(revFrom),
        to: new Date(revTo),
    });

    /* ─── Mutations ─────────────────────────────────────────── */
    const blockTime = api.spa.blockTherapistTime.useMutation({
        onSuccess: () => { utils.spa.getTherapistBlocks.invalidate(); toast.success("Time blocked"); },
        onError: (e: any) => toast.error(e.message),
    });
    const removeBlock = api.spa.removeTherapistBlock.useMutation({
        onSuccess: () => { utils.spa.getTherapistBlocks.invalidate(); toast.success("Block removed"); },
        onError: (e: any) => toast.error(e.message),
    });

    /* ─── Helpers ───────────────────────────────────────────── */
    const therapistList = therapists as any[];
    const totalRevenue = (revenueData as any[]).reduce((sum: number, r: any) => sum + r.revenue, 0);

    if (isLoading) return <div className="text-center py-16 text-slate-400">Loading…</div>;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                    <UserCheck className="h-6 w-6 text-indigo-600" /> Therapists
                </h1>
                <p className="text-sm text-slate-500 mt-1">Roster, scheduling &amp; performance</p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-3">
                {[
                    { label: "Total Therapists", value: therapistList.length, icon: UserCheck },
                    { label: "Available", value: therapistList.filter((t: any) => t.isAvailable).length, icon: Clock },
                    { label: "Month Revenue", value: `₹${totalRevenue.toLocaleString("en-IN")}`, icon: TrendingUp },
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

            <Tabs defaultValue="roster">
                <TabsList>
                    <TabsTrigger value="roster">Roster</TabsTrigger>
                    <TabsTrigger value="schedule">Schedule</TabsTrigger>
                    <TabsTrigger value="revenue">Revenue</TabsTrigger>
                </TabsList>

                {/* ─── ROSTER TAB ────────────────────────────────────── */}
                <TabsContent value="roster" className="mt-4">
                    {therapistList.length === 0 ? (
                        <Card><CardContent className="py-16 text-center text-slate-400">
                            <UserCheck className="mx-auto h-10 w-10 mb-3 text-slate-300" />
                            <p className="text-sm font-medium">No therapists registered</p>
                            <p className="text-xs mt-1">Add therapist profiles via Staff settings</p>
                        </CardContent></Card>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                            {therapistList.map((t: any) => {
                                const user = t.staff?.user;
                                const name = `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim() || "Unknown";
                                return (
                                    <div key={t.id} className="bg-white rounded-xl border border-slate-200 p-5 hover:shadow-sm transition-shadow">
                                        <div className="flex items-start gap-3">
                                            {user?.imageUrl ? (
                                                <img src={user.imageUrl} alt={name} className="h-10 w-10 rounded-full object-cover" />
                                            ) : (
                                                <div className="h-10 w-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold text-sm">
                                                    {name.slice(0, 2).toUpperCase()}
                                                </div>
                                            )}
                                            <div className="flex-1 min-w-0">
                                                <p className="font-semibold text-slate-800 truncate">{name}</p>
                                                <div className="flex items-center gap-2 mt-0.5">
                                                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${t.isAvailable ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"}`}>
                                                        {t.isAvailable ? "Available" : "Unavailable"}
                                                    </span>
                                                    {t.rating != null && (
                                                        <span className="flex items-center gap-0.5 text-xs text-amber-600">
                                                            <Star className="h-3 w-3 fill-amber-400" /> {Number(t.rating).toFixed(1)}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {(t.specialties?.length ?? 0) > 0 && (
                                            <div className="flex flex-wrap gap-1 mt-3">
                                                {t.specialties.map((s: string) => (
                                                    <span key={s} className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">{s}</span>
                                                ))}
                                            </div>
                                        )}
                                        {t.bio && <p className="text-xs text-slate-500 mt-2 line-clamp-2">{t.bio}</p>}

                                        <div className="flex items-center justify-between mt-3 pt-3 border-t text-xs text-slate-500">
                                            <span>{t._count?.appointments ?? 0} appointments</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </TabsContent>

                {/* ─── SCHEDULE TAB ──────────────────────────────────── */}
                <TabsContent value="schedule" className="mt-4 space-y-4">
                    <div className="flex items-center gap-3 flex-wrap">
                        <div className="space-y-1">
                            <Label className="text-xs">Therapist</Label>
                            <Select value={selTherapist} onValueChange={setSelTherapist}>
                                <SelectTrigger className="w-56"><SelectValue placeholder="Select therapist" /></SelectTrigger>
                                <SelectContent>
                                    {therapistList.map((t: any) => {
                                        const name = `${t.staff?.user?.firstName ?? ""} ${t.staff?.user?.lastName ?? ""}`.trim();
                                        return <SelectItem key={t.id} value={t.id}>{name}</SelectItem>;
                                    })}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1">
                            <Label className="text-xs">Date</Label>
                            <Input type="date" value={blockDate} onChange={(e) => setBlockDate(e.target.value)} className="w-44" />
                        </div>
                        {selTherapist && (
                            <BlockTimeDialog therapistId={selTherapist} date={blockDate}
                                onSave={(d) => blockTime.mutate(d)} saving={blockTime.isPending} />
                        )}
                    </div>

                    {!selTherapist ? (
                        <Card><CardContent className="py-12 text-center text-slate-400">
                            Select a therapist to view their schedule
                        </CardContent></Card>
                    ) : (blocks as any[]).length === 0 ? (
                        <Card><CardContent className="py-12 text-center text-slate-400">
                            <Calendar className="mx-auto h-10 w-10 mb-3 text-slate-300" />
                            <p>No time blocks for this date</p>
                        </CardContent></Card>
                    ) : (
                        <div className="space-y-2">
                            {(blocks as any[]).map((b: any) => (
                                <div key={b.id} className="flex items-center justify-between bg-white rounded-lg border px-4 py-3 hover:shadow-sm transition-shadow">
                                    <div className="flex items-center gap-3">
                                        <Lock className="h-4 w-4 text-amber-500" />
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="text-sm font-medium text-slate-800">
                                                    {format(new Date(b.startTime), "hh:mm a")} – {format(new Date(b.endTime), "hh:mm a")}
                                                </span>
                                            </div>
                                            {b.reason && <p className="text-xs text-slate-500 mt-0.5">{b.reason}</p>}
                                        </div>
                                    </div>
                                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-slate-400 hover:text-red-500"
                                        onClick={() => removeBlock.mutate({ id: b.id })}>
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                </div>
                            ))}
                        </div>
                    )}
                </TabsContent>

                {/* ─── REVENUE TAB ───────────────────────────────────── */}
                <TabsContent value="revenue" className="mt-4 space-y-4">
                    <div className="flex items-center gap-3 flex-wrap">
                        <div className="space-y-1">
                            <Label className="text-xs">From</Label>
                            <Input type="date" value={revFrom} onChange={(e) => setRevFrom(e.target.value)} className="w-40" />
                        </div>
                        <div className="space-y-1">
                            <Label className="text-xs">To</Label>
                            <Input type="date" value={revTo} onChange={(e) => setRevTo(e.target.value)} className="w-40" />
                        </div>
                    </div>

                    {(revenueData as any[]).length === 0 ? (
                        <Card><CardContent className="py-12 text-center text-slate-400">
                            <TrendingUp className="mx-auto h-10 w-10 mb-3 text-slate-300" />
                            <p className="text-sm font-medium">No revenue data for this period</p>
                        </CardContent></Card>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b text-left text-xs text-slate-500 uppercase">
                                        <th className="py-2 pr-4">#</th>
                                        <th className="py-2 pr-4">Therapist</th>
                                        <th className="py-2 pr-4">Appointments</th>
                                        <th className="py-2 pr-4">Revenue</th>
                                        <th className="py-2">Categories</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(revenueData as any[]).map((r: any, i: number) => (
                                        <tr key={r.therapistId} className="border-b last:border-0 hover:bg-slate-50">
                                            <td className="py-2.5 pr-4 text-slate-400 font-medium">{i + 1}</td>
                                            <td className="py-2.5 pr-4 font-medium text-slate-800">{r.name}</td>
                                            <td className="py-2.5 pr-4">{r.count}</td>
                                            <td className="py-2.5 pr-4">
                                                <span className="flex items-center gap-0.5 font-semibold text-indigo-600">
                                                    <IndianRupee className="h-3.5 w-3.5" />{Number(r.revenue).toLocaleString("en-IN")}
                                                </span>
                                            </td>
                                            <td className="py-2.5">
                                                <div className="flex flex-wrap gap-1">
                                                    {Object.entries(r.categories ?? {}).map(([cat, count]) => (
                                                        <span key={cat} className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                                                            {cat}: {count as number}
                                                        </span>
                                                    ))}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            {/* Revenue summary */}
                            <div className="flex items-center justify-end gap-4 pt-3 border-t mt-2">
                                <span className="text-sm text-slate-600 font-medium">
                                    Total: {(revenueData as any[]).reduce((s: number, r: any) => s + r.count, 0)} appointments
                                </span>
                                <span className="flex items-center gap-0.5 text-lg font-bold text-indigo-600">
                                    <IndianRupee className="h-4 w-4" />{totalRevenue.toLocaleString("en-IN")}
                                </span>
                            </div>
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

function BlockTimeDialog({ therapistId, date, onSave, saving }: {
    therapistId: string; date: string; onSave: (d: any) => void; saving: boolean;
}) {
    const [open, setOpen] = useState(false);
    const [f, setF] = useState({ startTime: "", endTime: "", reason: "" });

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" className="gap-2 self-end"><Lock className="h-4 w-4" /> Block Time</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-sm">
                <DialogHeader><DialogTitle>Block Therapist Time</DialogTitle></DialogHeader>
                <div className="space-y-3 mt-2">
                    <div className="space-y-1"><Label className="text-xs">Start Time *</Label>
                        <Input type="datetime-local" value={f.startTime} onChange={(e) => setF({ ...f, startTime: e.target.value })} /></div>
                    <div className="space-y-1"><Label className="text-xs">End Time *</Label>
                        <Input type="datetime-local" value={f.endTime} onChange={(e) => setF({ ...f, endTime: e.target.value })} /></div>
                    <div className="space-y-1"><Label className="text-xs">Reason</Label>
                        <Input placeholder="e.g. Lunch break, Training" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></div>
                    <Button className="w-full" disabled={!f.startTime || !f.endTime || saving}
                        onClick={() => {
                            onSave({ therapistId, startTime: new Date(f.startTime), endTime: new Date(f.endTime), reason: f.reason || undefined });
                            setOpen(false);
                        }}>
                        {saving ? "Blocking…" : "Block Time"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
