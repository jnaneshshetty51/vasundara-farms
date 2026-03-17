"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Users, Plus, CalendarDays, BedDouble, ChevronDown, ChevronRight, Link2,
} from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  CONFIRMED:   "bg-emerald-100 text-emerald-700",
  INQUIRY:     "bg-yellow-100 text-yellow-700",
  CHECKED_IN:  "bg-blue-100 text-blue-700",
  CHECKED_OUT: "bg-slate-100 text-slate-600",
  CANCELLED:   "bg-red-100 text-red-700",
  NO_SHOW:     "bg-orange-100 text-orange-700",
};

function fmt(d: Date | string) {
  return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default function GroupBookingsPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();
  const utils = api.useUtils();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    groupName: "", contactName: "", phone: "", email: "",
    totalRooms: "", checkInDate: "", checkOutDate: "", notes: "",
  });

  const [linkOpen, setLinkOpen] = useState(false);
  const [linkGroupId, setLinkGroupId] = useState("");
  const [linkResvId, setLinkResvId] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const { data: groups = [], isLoading } = api.reservation.listGroups.useQuery();
  const { data: resvData } = api.reservation.list.useQuery({ limit: 200 });
  const allReservations = (resvData as any)?.reservations ?? [];

  const createGroup = api.reservation.createGroup.useMutation({
    onSuccess: () => {
      utils.reservation.listGroups.invalidate();
      setOpen(false);
      setForm({ groupName: "", contactName: "", phone: "", email: "", totalRooms: "", checkInDate: "", checkOutDate: "", notes: "" });
      toast.success("Group created");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const linkToGroup = api.reservation.linkToGroup.useMutation({
    onSuccess: () => {
      utils.reservation.listGroups.invalidate();
      setLinkOpen(false);
      setLinkGroupId("");
      setLinkResvId("");
      toast.success("Reservation linked to group");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const handleCreate = () => {
    if (!form.groupName || !form.totalRooms || !form.checkInDate || !form.checkOutDate) {
      toast.error("Group name, rooms, and dates are required");
      return;
    }
    createGroup.mutate({
      groupName: form.groupName,
      contactName: form.contactName || undefined,
      phone: form.phone || undefined,
      email: form.email || undefined,
      totalRooms: Number(form.totalRooms),
      checkInDate: new Date(form.checkInDate),
      checkOutDate: new Date(form.checkOutDate),
      notes: form.notes || undefined,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Group Bookings</h1>
          <p className="text-sm text-slate-500 mt-1">Manage multi-room group & block bookings</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Dialog open={linkOpen} onOpenChange={setLinkOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="gap-2">
                <Link2 className="h-4 w-4" /> Link Reservation
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-sm">
              <DialogHeader><DialogTitle>Link Reservation to Group</DialogTitle></DialogHeader>
              <div className="space-y-4 mt-2">
                <div className="space-y-1">
                  <Label className="text-xs">Group *</Label>
                  <Select value={linkGroupId || "none"} onValueChange={(v) => setLinkGroupId(v === "none" ? "" : v)}>
                    <SelectTrigger><SelectValue placeholder="Select group" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Choose group…</SelectItem>
                      {(groups as any[]).map((g: any) => (
                        <SelectItem key={g.id} value={g.id}>{g.groupName}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Reservation *</Label>
                  <Select value={linkResvId || "none"} onValueChange={(v) => setLinkResvId(v === "none" ? "" : v)}>
                    <SelectTrigger><SelectValue placeholder="Select reservation" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Choose reservation…</SelectItem>
                      {allReservations.map((r: any) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.confirmationNo} — {r.guest ? `${r.guest.firstName} ${r.guest.lastName}` : "Walk-in"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  className="w-full"
                  disabled={!linkGroupId || !linkResvId || linkToGroup.isPending}
                  onClick={() => linkToGroup.mutate({ reservationId: linkResvId, groupReservationId: linkGroupId })}
                >
                  {linkToGroup.isPending ? "Linking…" : "Link"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2"><Plus className="h-4 w-4" /> New Group</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader><DialogTitle>New Group Booking</DialogTitle></DialogHeader>
              <div className="space-y-4 mt-2">
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2 space-y-1">
                    <Label className="text-xs">Group / Company Name *</Label>
                    <Input placeholder="e.g. Acme Corp Annual Retreat"
                      value={form.groupName} onChange={(e) => setForm(f => ({ ...f, groupName: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Contact Name</Label>
                    <Input placeholder="Coordinator"
                      value={form.contactName} onChange={(e) => setForm(f => ({ ...f, contactName: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Phone</Label>
                    <Input placeholder="+91 98765 43210"
                      value={form.phone} onChange={(e) => setForm(f => ({ ...f, phone: e.target.value }))} />
                  </div>
                  <div className="col-span-2 space-y-1">
                    <Label className="text-xs">Email</Label>
                    <Input type="email" placeholder="group@example.com"
                      value={form.email} onChange={(e) => setForm(f => ({ ...f, email: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Check-in *</Label>
                    <Input type="date" value={form.checkInDate}
                      onChange={(e) => setForm(f => ({ ...f, checkInDate: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Check-out *</Label>
                    <Input type="date" value={form.checkOutDate} min={form.checkInDate}
                      onChange={(e) => setForm(f => ({ ...f, checkOutDate: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Total Rooms Requested *</Label>
                    <Input type="number" min={1} placeholder="10"
                      value={form.totalRooms} onChange={(e) => setForm(f => ({ ...f, totalRooms: e.target.value }))} />
                  </div>
                  <div className="col-span-2 space-y-1">
                    <Label className="text-xs">Notes</Label>
                    <Textarea rows={2} placeholder="Special requirements…"
                      value={form.notes} onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))} />
                  </div>
                </div>
                <Button className="w-full" onClick={handleCreate} disabled={createGroup.isPending}>
                  {createGroup.isPending ? "Creating…" : "Create Group"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {isLoading ? (
        <div className="text-center py-16 text-slate-400">Loading…</div>
      ) : (groups as any[]).length === 0 ? (
        <div className="text-center py-20 text-slate-400">
          <Users className="mx-auto h-10 w-10 mb-3 text-slate-300" />
          <p className="text-sm font-medium">No group bookings yet</p>
          <p className="text-xs mt-1">Create a group to manage block bookings under one reference</p>
        </div>
      ) : (
        <div className="space-y-3">
          {(groups as any[]).map((group: any) => {
            const isExpanded = expanded[group.id] ?? false;
            const linkedResvs: any[] = group.reservations ?? [];
            const totalRooms = linkedResvs.reduce((s: number, r: any) => s + (r.reservationRooms?.length ?? 0), 0);
            const totalValue = linkedResvs.reduce((s: number, r: any) => s + Number(r.totalAmount ?? 0), 0);

            return (
              <div key={group.id} className="bg-white rounded-xl border border-slate-200">
                <button
                  className="w-full text-left p-5 flex items-center justify-between gap-4 flex-wrap"
                  onClick={() => setExpanded(e => ({ ...e, [group.id]: !isExpanded }))}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-lg bg-indigo-100 flex items-center justify-center flex-shrink-0">
                      <Users className="h-5 w-5 text-indigo-600" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800">{group.groupName}</p>
                      <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-1">
                        <span className="text-xs text-slate-500 flex items-center gap-1">
                          <CalendarDays className="h-3 w-3" />
                          {fmt(group.checkInDate)} — {fmt(group.checkOutDate)}
                        </span>
                        <span className="text-xs text-slate-500 flex items-center gap-1">
                          <BedDouble className="h-3 w-3" />
                          {group.totalRooms} requested · {totalRooms} assigned
                        </span>
                        {group.contactName && (
                          <span className="text-xs text-slate-500">Contact: {group.contactName}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    {totalValue > 0 && (
                      <div className="text-right">
                        <p className="text-xs text-slate-400">Total Value</p>
                        <p className="font-semibold text-slate-800">₹{totalValue.toLocaleString()}</p>
                      </div>
                    )}
                    <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-medium">
                      {linkedResvs.length} reservation{linkedResvs.length !== 1 ? "s" : ""}
                    </span>
                    {isExpanded
                      ? <ChevronDown className="h-4 w-4 text-slate-400 flex-shrink-0" />
                      : <ChevronRight className="h-4 w-4 text-slate-400 flex-shrink-0" />}
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-slate-100 px-5 pb-4">
                    {linkedResvs.length === 0 ? (
                      <p className="text-sm text-slate-400 py-4 text-center">
                        No reservations linked. Use "Link Reservation" to attach existing bookings.
                      </p>
                    ) : (
                      <table className="w-full mt-3 text-sm">
                        <thead>
                          <tr className="border-b border-slate-100">
                            <th className="text-left pb-2 text-xs font-semibold text-slate-500">Confirmation</th>
                            <th className="text-left pb-2 text-xs font-semibold text-slate-500">Rooms</th>
                            <th className="text-left pb-2 text-xs font-semibold text-slate-500">Status</th>
                            <th className="text-right pb-2 text-xs font-semibold text-slate-500">Amount</th>
                            <th></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {linkedResvs.map((r: any) => (
                            <tr key={r.id}>
                              <td className="py-2 font-mono text-slate-700">{r.confirmationNo}</td>
                              <td className="py-2 text-slate-600">{r.reservationRooms?.length ?? 0}</td>
                              <td className="py-2">
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${STATUS_COLORS[r.status] ?? "bg-slate-100 text-slate-600"}`}>
                                  {r.status}
                                </span>
                              </td>
                              <td className="py-2 text-right text-slate-700">
                                {r.totalAmount ? `₹${Number(r.totalAmount).toLocaleString()}` : "—"}
                              </td>
                              <td className="py-2 text-right">
                                <Link href={`/${resortSlug}/reservations/${r.id}`}
                                  className="text-xs text-indigo-600 hover:underline">
                                  View →
                                </Link>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                    {group.notes && (
                      <p className="mt-3 text-xs text-slate-400 italic border-t border-slate-50 pt-3">{group.notes}</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
