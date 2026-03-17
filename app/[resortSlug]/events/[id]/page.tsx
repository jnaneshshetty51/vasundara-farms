"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft, Plus, Trash2, CalendarDays, Users, MapPin,
  CheckCircle2, Clock, CircleDot, XCircle, IndianRupee,
} from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

const STATUS_CONFIG = {
  INQUIRY:     { label: "Inquiry",     color: "bg-yellow-100 text-yellow-700 border-yellow-200", icon: CircleDot },
  QUOTED:      { label: "Quoted",      color: "bg-blue-100 text-blue-700 border-blue-200",       icon: Clock },
  CONFIRMED:   { label: "Confirmed",   color: "bg-emerald-100 text-emerald-700 border-emerald-200", icon: CheckCircle2 },
  IN_PROGRESS: { label: "In Progress", color: "bg-indigo-100 text-indigo-700 border-indigo-200", icon: Clock },
  COMPLETED:   { label: "Completed",   color: "bg-slate-100 text-slate-600 border-slate-200",    icon: CheckCircle2 },
  CANCELLED:   { label: "Cancelled",   color: "bg-red-100 text-red-700 border-red-200",          icon: XCircle },
} as const;

type EventStatus = keyof typeof STATUS_CONFIG;

function fmt(d: Date | string) {
  return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default function EventDetailPage() {
  const params = useParams();
  const resortSlug = params.resortSlug as string;
  const id = params.id as string;

  const [newStatus, setNewStatus] = useState<EventStatus | "">("");
  const [totalAmount, setTotalAmount] = useState("");
  const [billingForm, setBillingForm] = useState({
    description: "",
    category: "VENUE",
    qty: "1",
    unitPrice: "",
  });

  const utils = api.useUtils();
  const { data: booking, isLoading } = api.event.getBookingById.useQuery({ id });

  const updateStatus = api.event.updateBookingStatus.useMutation({
    onSuccess: () => {
      utils.event.getBookingById.invalidate({ id });
      setNewStatus("");
      setTotalAmount("");
      toast.success("Status updated");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const addBilling = api.event.addBillingItem.useMutation({
    onSuccess: () => {
      utils.event.getBookingById.invalidate({ id });
      setBillingForm({ description: "", category: "VENUE", qty: "1", unitPrice: "" });
      toast.success("Billing item added");
    },
    onError: (e: any) => toast.error(e.message),
  });

  if (isLoading) return <div className="text-center py-16 text-slate-400">Loading…</div>;
  if (!booking) return <div className="text-center py-16 text-slate-400">Event not found</div>;

  const b = booking as any;
  const statusCfg = STATUS_CONFIG[b.status as EventStatus];
  const StatusIcon = statusCfg?.icon ?? CircleDot;
  const billingTotal = (b.billing ?? []).reduce((sum: number, item: any) => sum + Number(item.total), 0);

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Back */}
      <Link href={`/${resortSlug}/events`}
        className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft className="h-4 w-4" /> Events
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border ${statusCfg?.color}`}>
              <StatusIcon className="h-3.5 w-3.5" />
              {statusCfg?.label ?? b.status}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{b.title}</h1>
          <p className="text-sm text-slate-500 mt-1">
            Created {fmt(b.createdAt)}
            {b.venue && ` · ${b.venue.name}`}
          </p>
        </div>
        {b.quotedAmount > 0 && (
          <div className="text-right">
            <p className="text-xs text-slate-500">Quoted Amount</p>
            <p className="text-2xl font-bold text-slate-900">₹{Number(b.quotedAmount).toLocaleString()}</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Details + Billing */}
        <div className="lg:col-span-2 space-y-4">
          {/* Overview */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-800">Event Overview</h2>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="flex items-start gap-2">
                <CalendarDays className="h-4 w-4 text-slate-400 mt-0.5" />
                <div>
                  <p className="text-xs font-medium text-slate-500">Dates</p>
                  <p className="text-slate-700">{fmt(b.startDate)} — {fmt(b.endDate)}</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Users className="h-4 w-4 text-slate-400 mt-0.5" />
                <div>
                  <p className="text-xs font-medium text-slate-500">Guest Count</p>
                  <p className="text-slate-700">{b.guestCount} guests</p>
                </div>
              </div>
              {b.venue && (
                <div className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 text-slate-400 mt-0.5" />
                  <div>
                    <p className="text-xs font-medium text-slate-500">Venue</p>
                    <p className="text-slate-700">{b.venue.name}</p>
                    <p className="text-xs text-slate-400">Capacity: {b.venue.capacity} pax</p>
                  </div>
                </div>
              )}
              {b.setupType && (
                <div>
                  <p className="text-xs font-medium text-slate-500">Setup Type</p>
                  <p className="text-slate-700">{b.setupType}</p>
                </div>
              )}
              {b.fbPackage && (
                <div className="col-span-2">
                  <p className="text-xs font-medium text-slate-500">F&B Package</p>
                  <p className="text-slate-700">{b.fbPackage}</p>
                </div>
              )}
              {b.avRequirements && (
                <div className="col-span-2">
                  <p className="text-xs font-medium text-slate-500">AV Requirements</p>
                  <p className="text-slate-700 whitespace-pre-wrap">{b.avRequirements}</p>
                </div>
              )}
              {b.specialReqs && (
                <div className="col-span-2">
                  <p className="text-xs font-medium text-slate-500">Special Requests</p>
                  <p className="text-slate-700 whitespace-pre-wrap">{b.specialReqs}</p>
                </div>
              )}
            </div>

            {/* Client info */}
            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold text-slate-500 mb-2">Client</p>
              <div className="grid grid-cols-3 gap-4 text-sm">
                <div>
                  <p className="text-xs text-slate-400">Name</p>
                  <p className="text-slate-700 font-medium">{b.clientName}</p>
                </div>
                {b.clientEmail && (
                  <div>
                    <p className="text-xs text-slate-400">Email</p>
                    <p className="text-slate-700">{b.clientEmail}</p>
                  </div>
                )}
                {b.clientPhone && (
                  <div>
                    <p className="text-xs text-slate-400">Phone</p>
                    <p className="text-slate-700">{b.clientPhone}</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Billing items */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-800">Billing</h2>
              {billingTotal > 0 && (
                <p className="text-sm font-bold text-slate-800">
                  Total: ₹{billingTotal.toLocaleString()}
                </p>
              )}
            </div>

            {/* Add billing item */}
            {!["COMPLETED", "CANCELLED"].includes(b.status) && (
              <div className="bg-slate-50 rounded-lg p-4 space-y-3">
                <p className="text-xs font-semibold text-slate-600">Add Billing Item</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2 space-y-1">
                    <Label className="text-xs">Description *</Label>
                    <Input
                      placeholder="e.g. Venue hire, Flower arrangement"
                      value={billingForm.description}
                      onChange={(e) => setBillingForm((f) => ({ ...f, description: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Category</Label>
                    <Select value={billingForm.category} onValueChange={(v) => setBillingForm((f) => ({ ...f, category: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {["VENUE", "FB", "AV", "DECORATION", "STAFFING", "TRANSPORT", "MISC"].map((c) => (
                          <SelectItem key={c} value={c}>{c}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Qty</Label>
                      <Input
                        type="number" min={1}
                        value={billingForm.qty}
                        onChange={(e) => setBillingForm((f) => ({ ...f, qty: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Unit Price (₹)</Label>
                      <Input
                        type="number" min={0}
                        placeholder="0"
                        value={billingForm.unitPrice}
                        onChange={(e) => setBillingForm((f) => ({ ...f, unitPrice: e.target.value }))}
                      />
                    </div>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1"
                  disabled={!billingForm.description || !billingForm.unitPrice || addBilling.isPending}
                  onClick={() => addBilling.mutate({
                    eventBookingId: id,
                    description: billingForm.description,
                    category: billingForm.category,
                    qty: Number(billingForm.qty),
                    unitPrice: Number(billingForm.unitPrice),
                  })}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {addBilling.isPending ? "Adding…" : "Add Item"}
                </Button>
              </div>
            )}

            {/* Billing list */}
            {(b.billing ?? []).length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-4">No billing items yet</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className="text-left pb-2 text-xs font-semibold text-slate-500">Description</th>
                    <th className="text-center pb-2 text-xs font-semibold text-slate-500">Cat</th>
                    <th className="text-right pb-2 text-xs font-semibold text-slate-500">Qty</th>
                    <th className="text-right pb-2 text-xs font-semibold text-slate-500">Unit</th>
                    <th className="text-right pb-2 text-xs font-semibold text-slate-500">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {(b.billing as any[]).map((item: any) => (
                    <tr key={item.id}>
                      <td className="py-2 text-slate-700">{item.description}</td>
                      <td className="py-2 text-center">
                        <span className="px-1.5 py-0.5 rounded text-xs bg-slate-100 text-slate-600">{item.category}</span>
                      </td>
                      <td className="py-2 text-right text-slate-600">{item.qty}</td>
                      <td className="py-2 text-right text-slate-600">₹{Number(item.unitPrice).toLocaleString()}</td>
                      <td className="py-2 text-right font-semibold text-slate-800">₹{Number(item.total).toLocaleString()}</td>
                    </tr>
                  ))}
                  <tr className="border-t border-slate-200">
                    <td colSpan={4} className="pt-3 text-right font-semibold text-slate-700">Grand Total</td>
                    <td className="pt-3 text-right font-bold text-indigo-700 text-base">
                      ₹{billingTotal.toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Right: Actions */}
        <div className="space-y-4">
          {!["COMPLETED", "CANCELLED"].includes(b.status) && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <h2 className="text-sm font-semibold text-slate-800">Update Status</h2>
              <Select
                value={newStatus}
                onValueChange={(v) => setNewStatus(v as EventStatus)}
              >
                <SelectTrigger><SelectValue placeholder="Select new status" /></SelectTrigger>
                <SelectContent>
                  {(["QUOTED", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as EventStatus[])
                    .filter((s) => s !== b.status)
                    .map((s) => (
                      <SelectItem key={s} value={s}>{STATUS_CONFIG[s].label}</SelectItem>
                    ))}
                </SelectContent>
              </Select>
              {newStatus === "CONFIRMED" && (
                <div className="space-y-1">
                  <Label className="text-xs">Final Amount (₹)</Label>
                  <Input
                    type="number"
                    min={0}
                    placeholder={b.quotedAmount?.toString() ?? "0"}
                    value={totalAmount}
                    onChange={(e) => setTotalAmount(e.target.value)}
                  />
                </div>
              )}
              <Button
                className="w-full"
                disabled={!newStatus || updateStatus.isPending}
                onClick={() => updateStatus.mutate({
                  id,
                  status: newStatus as EventStatus,
                  totalAmount: totalAmount ? Number(totalAmount) : undefined,
                })}
              >
                {updateStatus.isPending ? "Updating…" : "Update Status"}
              </Button>
            </div>
          )}

          {/* Summary card */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-800">Quick Info</h2>
            <div className="space-y-2 text-sm">
              {b.totalAmount && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Amount</span>
                  <span className="font-semibold text-slate-800">₹{Number(b.totalAmount).toLocaleString()}</span>
                </div>
              )}
              {billingTotal > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Billed Items</span>
                  <span className="font-semibold text-slate-800">₹{billingTotal.toLocaleString()}</span>
                </div>
              )}
              {b.notes && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-xs font-medium text-slate-500 mb-1">Notes</p>
                  <p className="text-xs text-slate-600 whitespace-pre-wrap">{b.notes}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
