"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/trpc/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Building2, Clock, Globe, Phone, Mail, MapPin, Save, Loader2 } from "lucide-react";

const TIMEZONES = [
  "Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Asia/Bangkok",
  "Europe/London", "Europe/Paris", "America/New_York", "America/Chicago",
  "America/Los_Angeles", "Pacific/Auckland", "Australia/Sydney",
];

const CURRENCIES = [
  { code: "INR", symbol: "₹", name: "Indian Rupee" },
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "GBP", symbol: "£", name: "British Pound" },
  { code: "AED", symbol: "د.إ", name: "UAE Dirham" },
  { code: "SGD", symbol: "S$", name: "Singapore Dollar" },
  { code: "THB", symbol: "฿", name: "Thai Baht" },
];

export default function PropertySettingsPage() {
  const { data: profile, isLoading, refetch } = api.settings.getResortProfile.useQuery();

  const [form, setForm] = useState({
    name: "", timezone: "Asia/Kolkata", currency: "INR",
    checkInTime: "14:00", checkOutTime: "11:00", nightAuditTime: "23:00",
    phone: "", email: "", website: "", address: "",
    city: "", state: "", country: "India", postalCode: "",
    loyaltyEnabled: false,
  });

  useEffect(() => {
    if (profile) {
      setForm({
        name: profile.name ?? "",
        timezone: profile.timezone ?? "Asia/Kolkata",
        currency: profile.currency ?? "INR",
        checkInTime: profile.checkInTime ?? "14:00",
        checkOutTime: profile.checkOutTime ?? "11:00",
        nightAuditTime: profile.nightAuditTime ?? "23:00",
        phone: profile.phone ?? "",
        email: profile.email ?? "",
        website: profile.website ?? "",
        address: profile.address ?? "",
        city: profile.city ?? "",
        state: profile.state ?? "",
        country: profile.country ?? "India",
        postalCode: profile.postalCode ?? "",
        loyaltyEnabled: profile.loyaltyEnabled ?? false,
      });
    }
  }, [profile]);

  const update = api.settings.updateResortProfile.useMutation({
    onSuccess: () => { toast.success("Property settings saved"); void refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const set = (key: string, value: string | boolean) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Property Settings</h2>
        <p className="text-sm text-slate-500 mt-1">Manage your resort profile, contact details, and operational settings</p>
      </div>

      {/* Basic Info */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Building2 className="h-4 w-4 text-indigo-500" /> Basic Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Resort Name *</label>
            <Input value={form.name} onChange={(e) => set("name", e.target.value)}
              placeholder="e.g., The Grand Palms Resort" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">Timezone</label>
              <select value={form.timezone} onChange={(e) => set("timezone", e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">Currency</label>
              <select value={form.currency} onChange={(e) => set("currency", e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>{c.symbol} {c.code} — {c.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              onClick={() => set("loyaltyEnabled", !form.loyaltyEnabled)}
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                form.loyaltyEnabled ? "bg-indigo-600" : "bg-slate-200"
              }`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                form.loyaltyEnabled ? "translate-x-4" : "translate-x-0.5"
              }`} />
            </button>
            <div>
              <p className="text-sm font-medium text-slate-700">Loyalty Program</p>
              <p className="text-xs text-slate-400">Enable points earning and redemption for guests</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Operational Times */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Clock className="h-4 w-4 text-indigo-500" /> Operational Times
          </CardTitle>
          <CardDescription className="text-xs">These times are used for check-in/out defaults and night audit scheduling</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: "Check-In Time", key: "checkInTime" },
              { label: "Check-Out Time", key: "checkOutTime" },
              { label: "Night Audit Time", key: "nightAuditTime" },
            ].map(({ label, key }) => (
              <div key={key}>
                <label className="text-xs font-medium text-slate-500 mb-1 block">{label}</label>
                <Input type="time" value={form[key as keyof typeof form] as string}
                  onChange={(e) => set(key, e.target.value)} />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Contact */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Phone className="h-4 w-4 text-indigo-500" /> Contact Details
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">
                <Phone className="h-3 w-3 inline mr-1" />Phone
              </label>
              <Input value={form.phone} onChange={(e) => set("phone", e.target.value)}
                placeholder="+91 98765 43210" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">
                <Mail className="h-3 w-3 inline mr-1" />Email
              </label>
              <Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)}
                placeholder="info@resort.com" />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">
              <Globe className="h-3 w-3 inline mr-1" />Website
            </label>
            <Input value={form.website} onChange={(e) => set("website", e.target.value)}
              placeholder="https://yourresort.com" />
          </div>
        </CardContent>
      </Card>

      {/* Address */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <MapPin className="h-4 w-4 text-indigo-500" /> Address
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Street Address</label>
            <Input value={form.address} onChange={(e) => set("address", e.target.value)}
              placeholder="123 Beach Road" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">City</label>
              <Input value={form.city} onChange={(e) => set("city", e.target.value)} placeholder="Goa" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">State</label>
              <Input value={form.state} onChange={(e) => set("state", e.target.value)} placeholder="Goa" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">Country</label>
              <Input value={form.country} onChange={(e) => set("country", e.target.value)} placeholder="India" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">Postal Code</label>
              <Input value={form.postalCode} onChange={(e) => set("postalCode", e.target.value)} placeholder="403001" />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button
          className="bg-indigo-600 hover:bg-indigo-700 gap-2"
          disabled={!form.name || update.isPending}
          onClick={() => update.mutate({
            name: form.name,
            timezone: form.timezone,
            currency: form.currency,
            checkInTime: form.checkInTime,
            checkOutTime: form.checkOutTime,
            nightAuditTime: form.nightAuditTime,
            phone: form.phone || undefined,
            email: form.email || undefined,
            website: form.website || undefined,
            address: form.address || undefined,
            city: form.city || undefined,
            state: form.state || undefined,
            country: form.country || undefined,
            postalCode: form.postalCode || undefined,
            loyaltyEnabled: form.loyaltyEnabled,
          })}
        >
          {update.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Changes
        </Button>
      </div>
    </div>
  );
}
