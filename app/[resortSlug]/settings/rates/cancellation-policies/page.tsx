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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Pencil, Trash2, Star, X } from "lucide-react";
import { toast } from "sonner";

type PolicyType = "FLEXIBLE" | "MODERATE" | "STRICT" | "NON_REFUNDABLE";

interface RefundSlab {
  daysBeforeArrival: number;
  refundPercent: number;
}

const POLICY_TYPE_LABELS: Record<PolicyType, string> = {
  FLEXIBLE: "Flexible",
  MODERATE: "Moderate",
  STRICT: "Strict",
  NON_REFUNDABLE: "Non-Refundable",
};

const POLICY_TYPE_COLORS: Record<PolicyType, string> = {
  FLEXIBLE: "bg-green-100 text-green-700",
  MODERATE: "bg-amber-100 text-amber-700",
  STRICT: "bg-orange-100 text-orange-700",
  NON_REFUNDABLE: "bg-red-100 text-red-700",
};

const DEFAULT_FORM = {
  name: "",
  type: "FLEXIBLE" as PolicyType,
  description: "",
  isDefault: false,
  refundSlabs: [{ daysBeforeArrival: 0, refundPercent: 0 }] as RefundSlab[],
};

export default function CancellationPoliciesPage() {
  const [open, setOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({ ...DEFAULT_FORM });

  const utils = api.useUtils();
  const { data: policies = [], isLoading } = api.settings.getCancellationPolicies.useQuery();

  const upsert = api.settings.upsertCancellationPolicy.useMutation({
    onSuccess: () => {
      utils.settings.getCancellationPolicies.invalidate();
      setOpen(false);
      setEditing(null);
      setForm({ ...DEFAULT_FORM });
      toast.success(editing ? "Policy updated" : "Policy created");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const remove = api.settings.deleteCancellationPolicy.useMutation({
    onSuccess: () => {
      utils.settings.getCancellationPolicies.invalidate();
      setDeleteId(null);
      toast.success("Policy deleted");
    },
    onError: (e: any) => toast.error(e.message),
  });

  function openEdit(policy: any) {
    setEditing(policy.id);
    setForm({
      name: policy.name,
      type: policy.type,
      description: policy.description ?? "",
      isDefault: policy.isDefault,
      refundSlabs: Array.isArray(policy.refundSlabs) ? policy.refundSlabs : [],
    });
    setOpen(true);
  }

  function openNew() {
    setEditing(null);
    setForm({ ...DEFAULT_FORM });
    setOpen(true);
  }

  function addSlab() {
    setForm((f) => ({
      ...f,
      refundSlabs: [...f.refundSlabs, { daysBeforeArrival: 0, refundPercent: 0 }],
    }));
  }

  function removeSlab(i: number) {
    setForm((f) => ({ ...f, refundSlabs: f.refundSlabs.filter((_, idx) => idx !== i) }));
  }

  function updateSlab(i: number, field: keyof RefundSlab, value: number) {
    setForm((f) => ({
      ...f,
      refundSlabs: f.refundSlabs.map((s, idx) => (idx === i ? { ...s, [field]: value } : s)),
    }));
  }

  function handleSubmit() {
    upsert.mutate({
      ...(editing ? { id: editing } : {}),
      name: form.name.trim(),
      type: form.type,
      description: form.description.trim() || undefined,
      isDefault: form.isDefault,
      refundSlabs: form.refundSlabs,
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Cancellation Policies</h1>
          <p className="text-sm text-slate-500 mt-1">
            Define refund slabs for each cancellation policy
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4 mr-2" />
          New Policy
        </Button>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-slate-400">Loading…</div>
      ) : policies.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <p className="text-lg font-medium">No cancellation policies</p>
          <p className="text-sm mt-1">Create your first policy to attach to reservations</p>
        </div>
      ) : (
        <div className="space-y-4">
          {policies.map((policy: any) => (
            <div
              key={policy.id}
              className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold ${POLICY_TYPE_COLORS[policy.type as PolicyType] ?? ""}`}
                  >
                    {POLICY_TYPE_LABELS[policy.type as PolicyType] ?? policy.type}
                  </span>
                  {policy.isDefault && (
                    <span className="flex items-center gap-1 text-xs font-semibold text-amber-600">
                      <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                      Default
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(policy)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-red-400 hover:text-red-600"
                    onClick={() => setDeleteId(policy.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">{policy.name}</h3>
                {policy.description && (
                  <p className="text-sm text-slate-500 mt-1">{policy.description}</p>
                )}
              </div>
              <div className="flex items-center gap-3 text-sm text-slate-500">
                <span>{(policy as any)._count?.reservations ?? 0} reservations</span>
              </div>
              {Array.isArray(policy.refundSlabs) && policy.refundSlabs.length > 0 && (
                <div className="border border-slate-100 rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500">
                        <th className="text-left px-4 py-2 font-medium">Days Before Arrival</th>
                        <th className="text-right px-4 py-2 font-medium">Refund %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(policy.refundSlabs as RefundSlab[])
                        .sort((a, b) => b.daysBeforeArrival - a.daysBeforeArrival)
                        .map((slab, i) => (
                          <tr key={i} className="border-t border-slate-100">
                            <td className="px-4 py-2 text-slate-700">
                              {slab.daysBeforeArrival === 0
                                ? "Day of arrival (no-show)"
                                : `≥ ${slab.daysBeforeArrival} days`}
                            </td>
                            <td className="px-4 py-2 text-right font-semibold text-slate-900">
                              {slab.refundPercent}%
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditing(null); }}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Policy" : "New Cancellation Policy"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Policy Name *</Label>
              <Input
                placeholder="e.g. Flexible 7-Day"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Type *</Label>
              <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v as PolicyType }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(POLICY_TYPE_LABELS).map(([v, l]) => (
                    <SelectItem key={v} value={v}>{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                placeholder="Describe the policy terms…"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                rows={2}
              />
            </div>
            <div className="flex items-center gap-3">
              <Switch
                checked={form.isDefault}
                onCheckedChange={(v) => setForm((f) => ({ ...f, isDefault: v }))}
              />
              <Label>Set as default policy</Label>
            </div>

            {/* Refund slabs */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Refund Slabs</Label>
                <Button type="button" variant="outline" size="sm" onClick={addSlab}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add Slab
                </Button>
              </div>
              {form.refundSlabs.map((slab, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="flex-1 space-y-1">
                    <Label className="text-xs text-slate-500">Days before arrival</Label>
                    <Input
                      type="number"
                      min={0}
                      value={slab.daysBeforeArrival}
                      onChange={(e) => updateSlab(i, "daysBeforeArrival", Number(e.target.value))}
                    />
                  </div>
                  <div className="flex-1 space-y-1">
                    <Label className="text-xs text-slate-500">Refund %</Label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      value={slab.refundPercent}
                      onChange={(e) => updateSlab(i, "refundPercent", Number(e.target.value))}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="mt-5 h-8 w-8 text-slate-400 hover:text-red-500"
                    onClick={() => removeSlab(i)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              {form.refundSlabs.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-2">No slabs — 0% refund for all cancellations</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={!form.name.trim() || upsert.isPending} onClick={handleSubmit}>
              {upsert.isPending ? "Saving…" : editing ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Policy?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the cancellation policy. Reservations using it will retain the policy name but lose the link.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={() => deleteId && remove.mutate({ id: deleteId })}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
