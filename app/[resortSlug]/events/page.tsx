"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Calendar, Users, Building2 } from "lucide-react";
import { format } from "date-fns";

const STATUS_COLORS: Record<string, string> = {
  INQUIRY: "bg-gray-100 text-gray-600",
  QUOTED: "bg-yellow-100 text-yellow-700",
  CONFIRMED: "bg-blue-100 text-blue-700",
  IN_PROGRESS: "bg-indigo-100 text-indigo-700",
  COMPLETED: "bg-green-100 text-green-700",
  CANCELLED: "bg-red-100 text-red-500",
};

function NewEventDialog({ venues, onCreated }: { venues: any[]; onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    venueId: "", title: "", clientName: "", clientEmail: "", clientPhone: "",
    startDate: "", endDate: "", guestCount: "50",
    setupType: "", fbPackage: "", quotedAmount: "", notes: "",
  });

  const createBooking = api.event.createBooking.useMutation({
    onSuccess: () => { toast.success("Event inquiry created"); setOpen(false); onCreated(); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-indigo-600 hover:bg-indigo-700">
          <Plus className="h-4 w-4 mr-2" /> New Event
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>New Event Inquiry</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Input placeholder="Event title *" value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Input placeholder="Client name *" value={form.clientName}
            onChange={(e) => setForm({ ...form, clientName: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <Input placeholder="Client email" value={form.clientEmail}
              onChange={(e) => setForm({ ...form, clientEmail: e.target.value })} />
            <Input placeholder="Client phone" value={form.clientPhone}
              onChange={(e) => setForm({ ...form, clientPhone: e.target.value })} />
          </div>
          <Select value={form.venueId} onValueChange={(v) => setForm({ ...form, venueId: v })}>
            <SelectTrigger><SelectValue placeholder="Select venue *" /></SelectTrigger>
            <SelectContent>
              {venues.map((v: any) => (
                <SelectItem key={v.id} value={v.id}>{v.name} (cap: {v.capacity})</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Start date *</label>
              <Input type="datetime-local" value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">End date *</label>
              <Input type="datetime-local" value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Input type="number" placeholder="Guest count *" value={form.guestCount}
              onChange={(e) => setForm({ ...form, guestCount: e.target.value })} />
            <Input type="number" placeholder="Quoted amount ₹" value={form.quotedAmount}
              onChange={(e) => setForm({ ...form, quotedAmount: e.target.value })} />
          </div>
          <Input placeholder="Setup type (Theatre, Banquet, U-Shape...)" value={form.setupType}
            onChange={(e) => setForm({ ...form, setupType: e.target.value })} />
          <Input placeholder="F&B package" value={form.fbPackage}
            onChange={(e) => setForm({ ...form, fbPackage: e.target.value })} />
          <Input placeholder="Notes" value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <Button className="w-full bg-indigo-600 hover:bg-indigo-700"
            disabled={!form.title || !form.clientName || !form.venueId || !form.startDate || !form.endDate || createBooking.isPending}
            onClick={() => createBooking.mutate({
              venueId: form.venueId, title: form.title,
              clientName: form.clientName,
              clientEmail: form.clientEmail || undefined,
              clientPhone: form.clientPhone || undefined,
              startDate: new Date(form.startDate), endDate: new Date(form.endDate),
              guestCount: parseInt(form.guestCount) || 50,
              setupType: form.setupType || undefined, fbPackage: form.fbPackage || undefined,
              quotedAmount: parseFloat(form.quotedAmount) || 0,
              notes: form.notes || undefined,
            })}>
            {createBooking.isPending ? "Creating..." : "Create Inquiry"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function EventsPage() {
  const [statusFilter, setStatusFilter] = useState("");

  const { data: statsData } = api.event.getDashboardStats.useQuery();
  const stats = statsData as any;

  const { data: venuesData, refetch: refetchVenues } = api.event.getVenues.useQuery();
  const venues = (venuesData ?? []) as any[];

  const { data: bookingsData, refetch: refetchBookings } = api.event.getBookings.useQuery(
    statusFilter ? { status: statusFilter as any } : undefined
  );
  const bookings = (bookingsData ?? []) as any[];

  const updateStatus = api.event.updateBookingStatus.useMutation({
    onSuccess: () => { toast.success("Status updated"); void refetchBookings(); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Events</h2>
          <p className="text-sm text-gray-500 mt-1">Banquet and event booking management</p>
        </div>
        <NewEventDialog venues={venues} onCreated={() => void refetchBookings()} />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total Events", value: stats?.total ?? 0 },
          { label: "Confirmed", value: stats?.confirmed ?? 0 },
          { label: "Inquiries", value: stats?.inquiry ?? 0 },
          { label: "Active", value: stats?.active ?? 0 },
        ].map(({ label, value }) => (
          <Card key={label}><CardContent className="pt-4 pb-4">
            <p className="text-xs text-gray-500 uppercase">{label}</p>
            <p className="text-2xl font-bold mt-1 text-gray-900">{value}</p>
          </CardContent></Card>
        ))}
      </div>

      <Tabs defaultValue="bookings">
        <TabsList>
          <TabsTrigger value="bookings">Event Bookings</TabsTrigger>
          <TabsTrigger value="venues">Venues</TabsTrigger>
        </TabsList>

        <TabsContent value="bookings" className="mt-4 space-y-4">
          {/* Status filter */}
          <div className="flex gap-2 flex-wrap">
            {["", "INQUIRY", "QUOTED", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED"].map((s) => (
              <button key={s} onClick={() => setStatusFilter(s)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  statusFilter === s ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}>
                {s || "All"}
              </button>
            ))}
          </div>

          {bookings.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Calendar className="h-10 w-10 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-400">No events found</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {bookings.map((booking: any) => (
                <Card key={booking.id}>
                  <CardContent className="pt-4 pb-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-gray-900">{booking.title}</p>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[booking.status]}`}>
                            {booking.status}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600">{booking.clientName}</p>
                        <div className="flex flex-wrap gap-3 text-xs text-gray-500">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {format(new Date(booking.startDate), "dd MMM yyyy")} – {format(new Date(booking.endDate), "dd MMM yyyy")}
                          </span>
                          <span className="flex items-center gap-1">
                            <Users className="h-3 w-3" /> {booking.guestCount} guests
                          </span>
                          <span className="flex items-center gap-1">
                            <Building2 className="h-3 w-3" /> {booking.venue?.name}
                          </span>
                        </div>
                      </div>
                      <div className="text-right space-y-2">
                        <p className="font-semibold text-gray-900">₹{Number(booking.quotedAmount).toLocaleString("en-IN")}</p>
                        <div className="flex gap-1">
                          {booking.status === "INQUIRY" && (
                            <Button size="sm" variant="outline" className="h-7 text-xs"
                              onClick={() => updateStatus.mutate({ id: booking.id, status: "QUOTED" })}>
                              Quote
                            </Button>
                          )}
                          {booking.status === "QUOTED" && (
                            <Button size="sm" className="h-7 text-xs bg-blue-600 hover:bg-blue-700"
                              onClick={() => updateStatus.mutate({ id: booking.id, status: "CONFIRMED" })}>
                              Confirm
                            </Button>
                          )}
                          {booking.status === "CONFIRMED" && (
                            <Button size="sm" className="h-7 text-xs bg-green-600 hover:bg-green-700"
                              onClick={() => updateStatus.mutate({ id: booking.id, status: "COMPLETED" })}>
                              Complete
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="venues" className="mt-4">
          {venues.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Building2 className="h-10 w-10 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-400">No venues configured</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {venues.map((venue: any) => (
                <Card key={venue.id}>
                  <CardContent className="pt-4 pb-4">
                    <p className="font-semibold text-gray-900">{venue.name}</p>
                    {venue.description && <p className="text-xs text-gray-500 mt-0.5">{venue.description}</p>}
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs text-gray-400 flex items-center gap-1">
                        <Users className="h-3 w-3" /> Capacity: {venue.capacity}
                      </span>
                      <span className="text-sm font-semibold text-indigo-700">
                        ₹{Number(venue.dailyRate).toLocaleString("en-IN")}/day
                      </span>
                    </div>
                    {venue.setupOptions?.length > 0 && (
                      <p className="text-xs text-gray-400 mt-1">Setup: {venue.setupOptions.join(", ")}</p>
                    )}
                    <p className="text-xs text-gray-400 mt-1">{venue._count?.bookings ?? 0} bookings</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
