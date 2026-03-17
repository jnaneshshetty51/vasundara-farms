"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Pencil, Mail, CheckCircle, XCircle } from "lucide-react";
import { toast } from "sonner";

const TEMPLATE_TYPES = [
  { type: "BOOKING_CONFIRMATION", label: "Booking Confirmation", description: "Sent when a reservation is confirmed" },
  { type: "PRE_ARRIVAL", label: "Pre-Arrival", description: "Sent 2 days before check-in" },
  { type: "CHECK_IN_WELCOME", label: "Check-In Welcome", description: "Sent upon check-in" },
  { type: "CHECKOUT_RECEIPT", label: "Checkout Receipt", description: "Sent at checkout with invoice" },
  { type: "CANCELLATION", label: "Cancellation", description: "Sent when a reservation is cancelled" },
  { type: "NIGHT_AUDIT_SUMMARY", label: "Night Audit Summary", description: "Sent to managers after night audit" },
  { type: "PAYMENT_RECEIPT", label: "Payment Receipt", description: "Sent when a payment is collected" },
  { type: "LOYALTY_POINTS", label: "Loyalty Points Update", description: "Sent when points are earned or redeemed" },
];

const DEFAULT_SUBJECTS: Record<string, string> = {
  BOOKING_CONFIRMATION: "Your Reservation at {{resort_name}} — Confirmed",
  PRE_ARRIVAL: "We're Looking Forward to Your Visit, {{guest_name}}",
  CHECK_IN_WELCOME: "Welcome to {{resort_name}}!",
  CHECKOUT_RECEIPT: "Thank You for Staying at {{resort_name}}",
  CANCELLATION: "Reservation Cancellation — {{confirmation_no}}",
  NIGHT_AUDIT_SUMMARY: "Night Audit Report — {{business_date}}",
  PAYMENT_RECEIPT: "Payment Receipt — {{resort_name}}",
  LOYALTY_POINTS: "Your Loyalty Points Update — {{resort_name}}",
};

const DEFAULT_BODIES: Record<string, string> = {
  BOOKING_CONFIRMATION: `<h2>Reservation Confirmed</h2>
<p>Dear {{guest_name}},</p>
<p>Your reservation at <strong>{{resort_name}}</strong> has been confirmed.</p>
<ul>
  <li>Confirmation No: <strong>{{confirmation_no}}</strong></li>
  <li>Check-In: <strong>{{check_in_date}}</strong></li>
  <li>Check-Out: <strong>{{check_out_date}}</strong></li>
  <li>Room Type: <strong>{{room_type}}</strong></li>
</ul>
<p>We look forward to welcoming you!</p>`,
  PRE_ARRIVAL: `<h2>Your Stay is Coming Up</h2>
<p>Dear {{guest_name}},</p>
<p>We look forward to welcoming you to <strong>{{resort_name}}</strong> on <strong>{{check_in_date}}</strong>.</p>
<p>Your check-in time is {{check_in_time}}.</p>`,
  CHECKOUT_RECEIPT: `<h2>Thank You for Your Stay</h2>
<p>Dear {{guest_name}},</p>
<p>Thank you for staying at <strong>{{resort_name}}</strong>. Please find your invoice attached.</p>`,
};

export default function EmailTemplatesPage() {
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({ type: "", subject: "", bodyHtml: "", isActive: true });

  const utils = api.useUtils();
  const { data: templates = [] } = api.settings.getEmailTemplates.useQuery();

  const upsert = api.settings.upsertEmailTemplate.useMutation({
    onSuccess: () => {
      utils.settings.getEmailTemplates.invalidate();
      setEditing(null);
      toast.success("Template saved");
    },
    onError: (e: any) => toast.error(e.message),
  });

  function openEdit(type: string) {
    const existing = templates.find((t: any) => t.type === type);
    setForm({
      type,
      subject: existing?.subject ?? DEFAULT_SUBJECTS[type] ?? "",
      bodyHtml: existing?.bodyHtml ?? DEFAULT_BODIES[type] ?? "",
      isActive: existing?.isActive ?? true,
    });
    setEditing(type);
  }

  function templateStatus(type: string) {
    return templates.find((t: any) => t.type === type);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Email Templates</h1>
        <p className="text-sm text-slate-500 mt-1">
          Customize the emails sent to guests and staff. Use <code>{"{{variable}}"}</code> placeholders.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {TEMPLATE_TYPES.map(({ type, label, description }) => {
          const existing = templateStatus(type);
          return (
            <div
              key={type}
              className="bg-white rounded-xl border border-slate-200 p-5 flex items-start justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Mail className="h-4 w-4 text-blue-500" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900">{label}</p>
                    {existing ? (
                      existing.isActive ? (
                        <CheckCircle className="h-3.5 w-3.5 text-green-500" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-slate-300" />
                      )
                    ) : (
                      <Badge variant="outline" className="text-xs">Default</Badge>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{description}</p>
                  {existing && (
                    <p className="text-xs text-slate-400 mt-1 truncate max-w-xs">{existing.subject}</p>
                  )}
                </div>
              </div>
              <Button variant="outline" size="sm" className="flex-shrink-0" onClick={() => openEdit(type)}>
                <Pencil className="h-3.5 w-3.5 mr-1" />
                Edit
              </Button>
            </div>
          );
        })}
      </div>

      {/* Edit Dialog */}
      <Dialog open={!!editing} onOpenChange={(v) => { if (!v) setEditing(null); }}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {TEMPLATE_TYPES.find((t) => t.type === editing)?.label ?? "Edit Template"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Subject Line *</Label>
              <Input
                value={form.subject}
                onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                placeholder="Email subject with {{variables}}"
              />
            </div>
            <div className="space-y-2">
              <Label>HTML Body *</Label>
              <Textarea
                value={form.bodyHtml}
                onChange={(e) => setForm((f) => ({ ...f, bodyHtml: e.target.value }))}
                rows={12}
                className="font-mono text-xs"
                placeholder="<h2>Hello {{guest_name}}</h2><p>Your stay details…</p>"
              />
              <p className="text-xs text-slate-400">
                Available variables: {"{{"}<span>guest_name</span>{"}}"}, {"{{"}<span>resort_name</span>{"}}"}, {"{{"}<span>confirmation_no</span>{"}}"}, {"{{"}<span>check_in_date</span>{"}}"}, {"{{"}<span>check_out_date</span>{"}}"}, {"{{"}<span>room_type</span>{"}}"}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Switch
                checked={form.isActive}
                onCheckedChange={(v) => setForm((f) => ({ ...f, isActive: v }))}
              />
              <Label>Active (send this template)</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button
              disabled={!form.subject.trim() || !form.bodyHtml.trim() || upsert.isPending}
              onClick={() => upsert.mutate({ type: form.type, subject: form.subject, bodyHtml: form.bodyHtml, isActive: form.isActive })}
            >
              {upsert.isPending ? "Saving…" : "Save Template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
