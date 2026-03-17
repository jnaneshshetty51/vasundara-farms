"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Moon, Clock, AlertCircle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

const TIMEZONES = [
  "Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Asia/Bangkok",
  "Europe/London", "America/New_York", "America/Los_Angeles",
];

export default function NightAuditSettingsPage() {
  const { data: profile, isLoading } = api.settings.getResortProfile.useQuery();
  const utils = api.useUtils();

  const [form, setForm] = useState({
    nightAuditTime: "23:59",
    timezone: "Asia/Kolkata",
    taxIncluded: false,
    loyaltyEnabled: false,
  });

  useEffect(() => {
    if (profile) {
      setForm({
        nightAuditTime: profile.nightAuditTime ?? "23:59",
        timezone: profile.timezone ?? "Asia/Kolkata",
        taxIncluded: (profile as any).taxIncluded ?? false,
        loyaltyEnabled: profile.loyaltyEnabled ?? false,
      });
    }
  }, [profile]);

  const update = api.settings.updateResortProfile.useMutation({
    onSuccess: () => {
      utils.settings.getResortProfile.invalidate();
      toast.success("Night audit settings saved");
    },
    onError: (e: any) => toast.error(e.message),
  });

  if (isLoading) {
    return <div className="text-center py-12 text-slate-400">Loading…</div>;
  }

  return (
    <div className="space-y-8 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Night Audit Settings</h1>
        <p className="text-sm text-slate-500 mt-1">
          Configure the automated nightly audit schedule and options
        </p>
      </div>

      {/* Info banner */}
      <div className="flex gap-3 p-4 bg-indigo-50 rounded-xl border border-indigo-100">
        <Moon className="h-5 w-5 text-indigo-500 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-indigo-800">
          <p className="font-semibold">What does the Night Audit do?</p>
          <ul className="mt-1 space-y-1 text-indigo-700 list-disc list-inside">
            <li>Posts room charges to all occupied room folios</li>
            <li>Applies GST / service charge taxes</li>
            <li>Auto-posts confirmed minibar consumption</li>
            <li>Awards loyalty points for the night</li>
            <li>Marks expected arrivals as No-Show</li>
            <li>Advances the business date</li>
            <li>Generates housekeeping tasks for the next day</li>
          </ul>
        </div>
      </div>

      {/* Settings form */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-6">
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-400" />
            Night Audit Time
          </Label>
          <Input
            type="time"
            value={form.nightAuditTime}
            onChange={(e) => setForm((f) => ({ ...f, nightAuditTime: e.target.value }))}
            className="max-w-xs"
          />
          <p className="text-xs text-slate-500">
            The audit runs automatically at this time every night via Vercel Cron.
            Ensure it&apos;s after business activity has ended.
          </p>
        </div>

        <div className="space-y-2">
          <Label>Property Timezone</Label>
          <Select
            value={form.timezone}
            onValueChange={(v) => setForm((f) => ({ ...f, timezone: v }))}
          >
            <SelectTrigger className="max-w-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TIMEZONES.map((tz) => (
                <SelectItem key={tz} value={tz}>{tz}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-slate-500">Used for date calculation during night audit</p>
        </div>

        <div className="border-t border-slate-100 pt-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Label>Loyalty Points</Label>
              <p className="text-xs text-slate-500 mt-1">
                Award loyalty points during the night audit for completed stays
              </p>
            </div>
            <Switch
              checked={form.loyaltyEnabled}
              onCheckedChange={(v) => setForm((f) => ({ ...f, loyaltyEnabled: v }))}
            />
          </div>
        </div>
      </div>

      {/* Pre-flight checks reference */}
      <div className="bg-amber-50 rounded-xl border border-amber-100 p-5">
        <div className="flex items-center gap-2 mb-3">
          <AlertCircle className="h-4 w-4 text-amber-600" />
          <p className="text-sm font-semibold text-amber-800">Pre-flight Checks (run automatically before audit)</p>
        </div>
        <ul className="space-y-1.5 text-sm text-amber-700">
          {[
            "No audit already in progress",
            "All open folios have at least one payment method on file",
            "Night audit time matches current server time",
            "No system errors in the last 24 hours",
          ].map((check, i) => (
            <li key={i} className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-amber-500 flex-shrink-0" />
              {check}
            </li>
          ))}
        </ul>
      </div>

      {/* Cron setup note */}
      <div className="bg-slate-50 rounded-xl border border-slate-200 p-5 text-sm text-slate-600 space-y-2">
        <p className="font-semibold text-slate-800">Vercel Cron Configuration</p>
        <p>Add the following to <code className="bg-slate-200 px-1.5 py-0.5 rounded text-xs">vercel.json</code>:</p>
        <pre className="bg-slate-900 text-green-400 p-4 rounded-lg text-xs overflow-x-auto">
{`{
  "crons": [{
    "path": "/api/cron/night-audit",
    "schedule": "59 23 * * *"
  }]
}`}
        </pre>
        <p className="text-xs text-slate-500">
          The cron endpoint is protected by <code>CRON_SECRET</code> environment variable.
        </p>
      </div>

      <Button
        onClick={() => update.mutate({
          nightAuditTime: form.nightAuditTime,
          timezone: form.timezone,
          loyaltyEnabled: form.loyaltyEnabled,
        })}
        disabled={update.isPending}
      >
        {update.isPending ? "Saving…" : "Save Night Audit Settings"}
      </Button>
    </div>
  );
}
