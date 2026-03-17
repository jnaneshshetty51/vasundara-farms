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
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

export default function NewEventPage() {
  const params = useParams();
  const resortSlug = params.resortSlug as string;
  const router = useRouter();

  const [form, setForm] = useState({
    venueId: "",
    title: "",
    clientName: "",
    clientEmail: "",
    clientPhone: "",
    startDate: "",
    endDate: "",
    guestCount: "",
    setupType: "",
    fbPackage: "",
    avRequirements: "",
    specialReqs: "",
    quotedAmount: "",
    notes: "",
  });

  const { data: venues = [] } = api.event.getVenues.useQuery();

  const create = api.event.createBooking.useMutation({
    onSuccess: (data: any) => {
      toast.success("Event inquiry created");
      router.push(`/${resortSlug}/events/${data.id}`);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const handleSubmit = () => {
    if (!form.venueId || !form.title || !form.clientName || !form.startDate || !form.endDate || !form.guestCount) {
      toast.error("Venue, title, client name, dates, and guest count are required");
      return;
    }
    if (new Date(form.endDate) < new Date(form.startDate)) {
      toast.error("End date must be after start date");
      return;
    }
    create.mutate({
      venueId: form.venueId,
      title: form.title,
      clientName: form.clientName,
      clientEmail: form.clientEmail || undefined,
      clientPhone: form.clientPhone || undefined,
      startDate: new Date(form.startDate),
      endDate: new Date(form.endDate),
      guestCount: Number(form.guestCount),
      setupType: form.setupType || undefined,
      fbPackage: form.fbPackage || undefined,
      avRequirements: form.avRequirements || undefined,
      specialReqs: form.specialReqs || undefined,
      quotedAmount: form.quotedAmount ? Number(form.quotedAmount) : 0,
      notes: form.notes || undefined,
    });
  };

  const selectedVenue = (venues as any[]).find((v: any) => v.id === form.venueId);

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-4">
        <Link href={`/${resortSlug}/events`}
          className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
          <ArrowLeft className="h-4 w-4" /> Events
        </Link>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-slate-900">New Event Inquiry</h1>
        <p className="text-sm text-slate-500 mt-1">Record a new event or function booking inquiry</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Main form */}
        <div className="lg:col-span-2 space-y-4">
          {/* Venue + basic details */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-800">Event Details</h2>

            <div className="space-y-1">
              <Label className="text-xs">Event Title *</Label>
              <Input
                placeholder="e.g. Wedding Reception, Corporate Dinner"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Venue *</Label>
              <Select value={form.venueId || "none"} onValueChange={(v) => setForm((f) => ({ ...f, venueId: v === "none" ? "" : v }))}>
                <SelectTrigger><SelectValue placeholder="Select a venue" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Choose venue…</SelectItem>
                  {(venues as any[]).map((v: any) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.name} · {v.capacity} pax
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedVenue && (
                <p className="text-xs text-slate-500 mt-1">
                  Capacity: {selectedVenue.capacity} · Rate: ₹{Number(selectedVenue.dailyRate).toLocaleString()}/day
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label className="text-xs">Start Date *</Label>
                <Input
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">End Date *</Label>
                <Input
                  type="date"
                  value={form.endDate}
                  min={form.startDate}
                  onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Expected Guest Count *</Label>
              <Input
                type="number"
                min={1}
                placeholder="100"
                value={form.guestCount}
                onChange={(e) => setForm((f) => ({ ...f, guestCount: e.target.value }))}
              />
            </div>
          </div>

          {/* Client details */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-800">Client Information</h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1">
                <Label className="text-xs">Client Name *</Label>
                <Input
                  placeholder="Full name or organization"
                  value={form.clientName}
                  onChange={(e) => setForm((f) => ({ ...f, clientName: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Email</Label>
                <Input
                  type="email"
                  placeholder="client@email.com"
                  value={form.clientEmail}
                  onChange={(e) => setForm((f) => ({ ...f, clientEmail: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Phone</Label>
                <Input
                  placeholder="+91 98765 43210"
                  value={form.clientPhone}
                  onChange={(e) => setForm((f) => ({ ...f, clientPhone: e.target.value }))}
                />
              </div>
            </div>
          </div>

          {/* Event requirements */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-800">Event Requirements</h2>

            <div className="space-y-1">
              <Label className="text-xs">Setup Type</Label>
              <Select value={form.setupType || "none"} onValueChange={(v) => setForm((f) => ({ ...f, setupType: v === "none" ? "" : v }))}>
                <SelectTrigger><SelectValue placeholder="Select setup" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Not specified</SelectItem>
                  <SelectItem value="Theatre">Theatre</SelectItem>
                  <SelectItem value="Classroom">Classroom</SelectItem>
                  <SelectItem value="Boardroom">Boardroom</SelectItem>
                  <SelectItem value="U-Shape">U-Shape</SelectItem>
                  <SelectItem value="Banquet Round">Banquet Round</SelectItem>
                  <SelectItem value="Cocktail">Cocktail / Networking</SelectItem>
                  <SelectItem value="Custom">Custom</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">F&B Package</Label>
              <Input
                placeholder="e.g. Cocktail buffet, Full sit-down dinner, Beverage package only"
                value={form.fbPackage}
                onChange={(e) => setForm((f) => ({ ...f, fbPackage: e.target.value }))}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">AV / Technical Requirements</Label>
              <Textarea
                placeholder="Projector, microphones, stage setup, lighting…"
                value={form.avRequirements}
                onChange={(e) => setForm((f) => ({ ...f, avRequirements: e.target.value }))}
                rows={2}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Special Requests</Label>
              <Textarea
                placeholder="Floral arrangements, dietary requirements, VIP guests…"
                value={form.specialReqs}
                onChange={(e) => setForm((f) => ({ ...f, specialReqs: e.target.value }))}
                rows={2}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Internal Notes</Label>
              <Textarea
                placeholder="Staff notes, coordination details…"
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                rows={2}
              />
            </div>
          </div>
        </div>

        {/* Right: Pricing + submit */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-800">Pricing</h2>
            <div className="space-y-1">
              <Label className="text-xs">Quoted Amount (₹)</Label>
              <Input
                type="number"
                min={0}
                placeholder="0"
                value={form.quotedAmount}
                onChange={(e) => setForm((f) => ({ ...f, quotedAmount: e.target.value }))}
              />
              <p className="text-xs text-slate-400">Leave blank to quote later</p>
            </div>
            {selectedVenue && form.startDate && form.endDate && (
              <div className="pt-2 border-t border-slate-100">
                <p className="text-xs text-slate-500 mb-1">Venue rate estimate</p>
                {(() => {
                  const days = Math.max(1, Math.ceil((new Date(form.endDate).getTime() - new Date(form.startDate).getTime()) / (1000 * 60 * 60 * 24)) + 1);
                  return (
                    <p className="text-sm font-semibold text-slate-700">
                      ₹{(Number(selectedVenue.dailyRate) * days).toLocaleString()} ({days} day{days !== 1 ? "s" : ""})
                    </p>
                  );
                })()}
              </div>
            )}
          </div>

          <Button
            className="w-full"
            onClick={handleSubmit}
            disabled={create.isPending}
          >
            {create.isPending ? "Creating…" : "Create Inquiry"}
          </Button>
          <p className="text-xs text-center text-slate-400">
            Status starts as INQUIRY — update to Quoted or Confirmed from the detail page
          </p>
        </div>
      </div>
    </div>
  );
}
