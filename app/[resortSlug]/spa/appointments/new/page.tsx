"use client";

import { useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { ArrowLeft, Sparkles, Clock, IndianRupee } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

export default function NewSpaAppointmentPage() {
  const params = useParams();
  const resortSlug = params.resortSlug as string;
  const router = useRouter();

  const [form, setForm] = useState({
    guestName: "",
    guestPhone: "",
    serviceId: "",
    therapistId: "",
    cabinId: "",
    startTime: "",
    notes: "",
    chargeToFolio: false,
    folioId: "",
  });

  const { data: services = [] } = api.spa.getServices.useQuery();
  const { data: cabins = [] } = api.spa.getCabins.useQuery();

  const selectedService = (services as any[]).find((s: any) => s.id === form.serviceId);

  const create = api.spa.createAppointment.useMutation({
    onSuccess: () => {
      toast.success("Appointment booked");
      router.push(`/${resortSlug}/spa`);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const handleSubmit = () => {
    if (!form.guestName || !form.serviceId || !form.startTime) {
      toast.error("Guest name, service, and start time are required");
      return;
    }
    create.mutate({
      guestName: form.guestName,
      guestPhone: form.guestPhone || undefined,
      serviceId: form.serviceId,
      therapistId: form.therapistId || undefined,
      cabinId: form.cabinId || undefined,
      startTime: new Date(form.startTime),
      notes: form.notes || undefined,
      chargeToFolio: form.chargeToFolio,
      folioId: form.folioId || undefined,
    });
  };

  // Group services by category
  const grouped = (services as any[]).reduce((acc: Record<string, any[]>, s: any) => {
    const cat = s.category || "General";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(s);
    return acc;
  }, {});

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href={`/${resortSlug}/spa`}
          className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
          <ArrowLeft className="h-4 w-4" /> Spa
        </Link>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-slate-900">Book Appointment</h1>
        <p className="text-sm text-slate-500 mt-1">Schedule a new spa treatment for a guest</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Service selection */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-800">Select Service</h2>
            {Object.keys(grouped).length === 0 ? (
              <p className="text-sm text-slate-400">No services available. Add services from Spa Menu.</p>
            ) : (
              Object.entries(grouped).map(([cat, items]) => (
                <div key={cat}>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">{cat}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(items as any[]).map((svc: any) => (
                      <button
                        key={svc.id}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, serviceId: svc.id }))}
                        className={`text-left p-3 rounded-lg border transition-all ${
                          form.serviceId === svc.id
                            ? "border-indigo-500 bg-indigo-50"
                            : "border-slate-200 hover:border-indigo-300 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-medium text-slate-800">{svc.name}</p>
                            {svc.description && (
                              <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{svc.description}</p>
                            )}
                          </div>
                          <div className="flex-shrink-0 text-right">
                            <p className="text-sm font-semibold text-indigo-600">₹{Number(svc.price).toLocaleString()}</p>
                            <p className="text-xs text-slate-400">{svc.durationMin} min</p>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Guest info */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-800">Guest Information</h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 sm:col-span-1 space-y-1">
                <Label className="text-xs">Guest Name *</Label>
                <Input
                  placeholder="Full name"
                  value={form.guestName}
                  onChange={(e) => setForm((f) => ({ ...f, guestName: e.target.value }))}
                />
              </div>
              <div className="col-span-2 sm:col-span-1 space-y-1">
                <Label className="text-xs">Phone</Label>
                <Input
                  placeholder="+91 98765 43210"
                  value={form.guestPhone}
                  onChange={(e) => setForm((f) => ({ ...f, guestPhone: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Notes / Special Instructions</Label>
              <Textarea
                placeholder="Allergies, preferences, health conditions…"
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                rows={2}
              />
            </div>
          </div>
        </div>

        {/* Right: Scheduling */}
        <div className="space-y-4">
          {/* Selected service summary */}
          {selectedService && (
            <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                <p className="text-sm font-semibold text-indigo-800">{selectedService.name}</p>
              </div>
              <div className="flex items-center gap-1 text-xs text-indigo-600">
                <Clock className="h-3.5 w-3.5" />
                {selectedService.durationMin} minutes
              </div>
              <div className="flex items-center gap-1 text-xs text-indigo-600">
                <IndianRupee className="h-3.5 w-3.5" />
                ₹{Number(selectedService.price).toLocaleString()}
              </div>
            </div>
          )}

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-800">Schedule</h2>

            <div className="space-y-1">
              <Label className="text-xs">Start Date & Time *</Label>
              <Input
                type="datetime-local"
                value={form.startTime}
                onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Treatment Cabin</Label>
              <Select value={form.cabinId || "none"} onValueChange={(v) => setForm((f) => ({ ...f, cabinId: v === "none" ? "" : v }))}>
                <SelectTrigger><SelectValue placeholder="Any cabin" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Any available</SelectItem>
                  {(cabins as any[]).map((c: any) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Charge to Folio?</Label>
              <Select
                value={form.chargeToFolio ? "yes" : "no"}
                onValueChange={(v) => setForm((f) => ({ ...f, chargeToFolio: v === "yes" }))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="no">Settle separately</SelectItem>
                  <SelectItem value="yes">Charge to room folio</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {form.chargeToFolio && (
              <div className="space-y-1">
                <Label className="text-xs">Folio ID</Label>
                <Input
                  placeholder="Folio ID"
                  value={form.folioId}
                  onChange={(e) => setForm((f) => ({ ...f, folioId: e.target.value }))}
                />
              </div>
            )}

            <Button
              className="w-full"
              onClick={handleSubmit}
              disabled={!form.guestName || !form.serviceId || !form.startTime || create.isPending}
            >
              {create.isPending ? "Booking…" : "Book Appointment"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
