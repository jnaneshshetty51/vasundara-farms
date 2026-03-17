"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Plus, Sparkles, Clock, Calendar } from "lucide-react";
import { format } from "date-fns";

const APPT_STATUS_COLORS: Record<string, string> = {
  SCHEDULED: "bg-blue-100 text-blue-700",
  CONFIRMED: "bg-indigo-100 text-indigo-700",
  IN_PROGRESS: "bg-yellow-100 text-yellow-700",
  COMPLETED: "bg-green-100 text-green-700",
  CANCELLED: "bg-red-100 text-red-500",
  NO_SHOW: "bg-orange-100 text-orange-700",
};

function NewAppointmentDialog({ services, cabins, onCreated }: {
  services: any[]; cabins: any[]; onCreated: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    guestName: "", guestPhone: "", serviceId: "", cabinId: "",
    startTime: "", notes: "",
  });

  const createAppt = api.spa.createAppointment.useMutation({
    onSuccess: () => { toast.success("Appointment booked"); setOpen(false); onCreated(); },
    onError: (e) => toast.error(e.message),
  });

  const selectedService = services.find((s: any) => s.id === form.serviceId);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-indigo-600 hover:bg-indigo-700">
          <Plus className="h-4 w-4 mr-2" /> Book Appointment
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Book Spa Appointment</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Input placeholder="Guest name *" value={form.guestName}
            onChange={(e) => setForm({ ...form, guestName: e.target.value })} />
          <Input placeholder="Guest phone" value={form.guestPhone}
            onChange={(e) => setForm({ ...form, guestPhone: e.target.value })} />
          <Select value={form.serviceId} onValueChange={(v) => setForm({ ...form, serviceId: v })}>
            <SelectTrigger><SelectValue placeholder="Select service *" /></SelectTrigger>
            <SelectContent>
              {services.map((s: any) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name} — {s.durationMin}min · ₹{Number(s.price).toLocaleString("en-IN")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={form.cabinId} onValueChange={(v) => setForm({ ...form, cabinId: v })}>
            <SelectTrigger><SelectValue placeholder="Cabin (optional)" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="">No cabin preference</SelectItem>
              {cabins.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Start time *</label>
            <Input type="datetime-local" value={form.startTime}
              onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
          </div>
          {selectedService && form.startTime && (
            <div className="bg-indigo-50 rounded p-2 text-sm text-indigo-700">
              Duration: {selectedService.durationMin}min · Amount: ₹{Number(selectedService.price).toLocaleString("en-IN")}
            </div>
          )}
          <Input placeholder="Notes (optional)" value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <Button className="w-full bg-indigo-600 hover:bg-indigo-700"
            disabled={!form.guestName || !form.serviceId || !form.startTime || createAppt.isPending}
            onClick={() => createAppt.mutate({
              guestName: form.guestName,
              guestPhone: form.guestPhone || undefined,
              serviceId: form.serviceId,
              cabinId: form.cabinId || undefined,
              startTime: new Date(form.startTime),
              notes: form.notes || undefined,
            })}>
            {createAppt.isPending ? "Booking..." : "Book Appointment"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function NewServiceDialog({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", category: "", durationMin: "60", price: "" });

  const createService = api.spa.upsertService.useMutation({
    onSuccess: () => { toast.success("Service added"); setOpen(false); onCreated(); },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline"><Plus className="h-4 w-4 mr-2" /> Add Service</Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Add Spa Service</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Input placeholder="Service name *" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input placeholder="Category (Massage, Facial, Body...)" value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })} />
          <Input placeholder="Description" value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <Input type="number" placeholder="Duration (min)" value={form.durationMin}
              onChange={(e) => setForm({ ...form, durationMin: e.target.value })} />
            <Input type="number" placeholder="Price ₹" value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })} />
          </div>
          <Button className="w-full bg-indigo-600 hover:bg-indigo-700"
            disabled={!form.name || !form.category || !form.price || createService.isPending}
            onClick={() => createService.mutate({
              name: form.name, description: form.description || undefined,
              category: form.category, durationMin: parseInt(form.durationMin) || 60,
              price: parseFloat(form.price),
            })}>
            {createService.isPending ? "Creating..." : "Add Service"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function SpaPage() {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);

  const { data: statsData } = api.spa.getDashboardStats.useQuery();
  const stats = statsData as any;

  const { data: servicesData, refetch: refetchServices } = api.spa.getServices.useQuery();
  const services = (servicesData ?? []) as any[];

  const { data: cabinsData } = api.spa.getCabins.useQuery();
  const cabins = (cabinsData ?? []) as any[];

  const { data: apptData, refetch: refetchAppts } = api.spa.getAppointments.useQuery({
    date: new Date(selectedDate),
  });
  const appointments = (apptData ?? []) as any[];

  const updateStatus = api.spa.updateAppointmentStatus.useMutation({
    onSuccess: () => { toast.success("Status updated"); void refetchAppts(); },
    onError: (e) => toast.error(e.message),
  });

  const servicesByCategory = services.reduce((acc: any, s: any) => {
    if (!acc[s.category]) acc[s.category] = [];
    acc[s.category].push(s);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Spa</h2>
          <p className="text-sm text-gray-500 mt-1">Appointments and treatment management</p>
        </div>
        <NewAppointmentDialog services={services} cabins={cabins} onCreated={() => void refetchAppts()} />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Today's Appointments", value: stats?.todayAppts ?? 0, icon: Calendar },
          { label: "Upcoming", value: stats?.pending ?? 0, icon: Clock },
          { label: "Services Available", value: stats?.services ?? 0, icon: Sparkles },
        ].map(({ label, value, icon: Icon }) => (
          <Card key={label}><CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-2 text-gray-500">
              <Icon className="h-4 w-4" />
              <p className="text-xs uppercase tracking-wide">{label}</p>
            </div>
            <p className="text-2xl font-bold mt-1 text-gray-900">{value}</p>
          </CardContent></Card>
        ))}
      </div>

      <Tabs defaultValue="appointments">
        <TabsList>
          <TabsTrigger value="appointments">Appointments</TabsTrigger>
          <TabsTrigger value="services">Services Menu</TabsTrigger>
        </TabsList>

        <TabsContent value="appointments" className="mt-4 space-y-4">
          <div className="flex items-center gap-3">
            <label className="text-sm text-gray-600">Date:</label>
            <Input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)}
              className="w-44" />
          </div>

          {appointments.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Sparkles className="h-10 w-10 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-400">No appointments for this date</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {appointments.map((appt: any) => (
                <Card key={appt.id}>
                  <CardContent className="pt-4 pb-4">
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-gray-900">{appt.guestName}</p>
                          {appt.guestPhone && <p className="text-xs text-gray-400">{appt.guestPhone}</p>}
                        </div>
                        <p className="text-sm text-indigo-700 font-medium">{appt.service.name}</p>
                        <div className="flex items-center gap-3 text-xs text-gray-500">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {format(new Date(appt.startTime), "hh:mm a")} – {format(new Date(appt.endTime), "hh:mm a")}
                          </span>
                          {appt.cabin && <span>Cabin: {appt.cabin.name}</span>}
                          {appt.therapist && (
                            <span>Therapist: {appt.therapist.staff.firstName} {appt.therapist.staff.lastName}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${APPT_STATUS_COLORS[appt.status]}`}>
                          {appt.status}
                        </span>
                        <p className="text-sm font-semibold text-gray-900">₹{Number(appt.amount).toLocaleString("en-IN")}</p>
                        <div className="flex gap-1">
                          {appt.status === "SCHEDULED" && (
                            <Button size="sm" variant="outline" className="h-7 text-xs"
                              onClick={() => updateStatus.mutate({ id: appt.id, status: "IN_PROGRESS" })}>
                              Start
                            </Button>
                          )}
                          {appt.status === "IN_PROGRESS" && (
                            <Button size="sm" className="h-7 text-xs bg-green-600 hover:bg-green-700"
                              onClick={() => updateStatus.mutate({ id: appt.id, status: "COMPLETED" })}>
                              Complete
                            </Button>
                          )}
                          {["SCHEDULED","CONFIRMED"].includes(appt.status) && (
                            <Button size="sm" variant="outline" className="h-7 text-xs text-red-600 border-red-200"
                              onClick={() => updateStatus.mutate({ id: appt.id, status: "CANCELLED" })}>
                              Cancel
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                    {appt.notes && <p className="text-xs text-gray-400 mt-2 border-t pt-2">{appt.notes}</p>}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="services" className="mt-4 space-y-4">
          <div className="flex justify-end">
            <NewServiceDialog onCreated={() => void refetchServices()} />
          </div>
          {Object.keys(servicesByCategory).length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-gray-400">No services configured</CardContent>
            </Card>
          ) : (
            Object.entries(servicesByCategory).map(([category, svcs]: [string, any]) => (
              <div key={category}>
                <p className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">{category}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {svcs.map((service: any) => (
                    <Card key={service.id}>
                      <CardContent className="pt-3 pb-3">
                        <p className="font-medium text-gray-900">{service.name}</p>
                        {service.description && <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{service.description}</p>}
                        <div className="flex items-center justify-between mt-2">
                          <span className="text-xs text-gray-400 flex items-center gap-1">
                            <Clock className="h-3 w-3" /> {service.durationMin}min
                          </span>
                          <span className="text-sm font-semibold text-indigo-700">
                            ₹{Number(service.price).toLocaleString("en-IN")}
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
