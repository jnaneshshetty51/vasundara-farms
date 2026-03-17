"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Trash2, Percent } from "lucide-react";

const APPLICABLE_TO_OPTIONS = [
  "ROOM_CHARGE", "FB_CHARGE", "SPA", "LAUNDRY", "MINIBAR",
  "TELEPHONE", "TRANSPORT", "EVENT", "MISC",
];

const TAX_TYPES = [
  "CGST", "SGST", "IGST", "GST", "VAT", "SERVICE_CHARGE", "TOURISM_LEVY", "OTHER",
];

function TaxRuleDialog({ rule, onDone }: { rule?: any; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: rule?.name ?? "",
    type: rule?.type ?? "GST",
    rate: rule?.rate ? (Number(rule.rate) * 100).toFixed(2) : "",
    applicableTo: rule?.applicableTo ?? [] as string[],
    priority: String(rule?.priority ?? 0),
    isActive: rule?.isActive ?? true,
  });

  const upsert = api.settings.upsertTaxRule.useMutation({
    onSuccess: () => { toast.success(rule ? "Tax rule updated" : "Tax rule created"); setOpen(false); onDone(); },
    onError: (e) => toast.error(e.message),
  });

  const toggleApplicableTo = (item: string) => {
    setForm((prev) => ({
      ...prev,
      applicableTo: prev.applicableTo.includes(item)
        ? prev.applicableTo.filter((a: string) => a !== item)
        : [...prev.applicableTo, item],
    }));
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {rule ? (
          <Button size="sm" variant="outline" className="h-7 text-xs">Edit</Button>
        ) : (
          <Button className="bg-indigo-600 hover:bg-indigo-700">
            <Plus className="h-4 w-4 mr-2" /> Add Tax Rule
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{rule ? "Edit Tax Rule" : "Add Tax Rule"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Name *</label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., CGST 9%" />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Type</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                {TAX_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Rate (%)</label>
              <div className="relative">
                <Input type="number" step="0.01" value={form.rate}
                  onChange={(e) => setForm({ ...form, rate: e.target.value })}
                  placeholder="9.00" className="pr-6" />
                <Percent className="absolute right-2 top-1/2 -translate-y-1/2 h-3 w-3 text-gray-400" />
              </div>
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Priority</label>
              <Input type="number" value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })} />
            </div>
          </div>

          <div>
            <label className="text-xs text-gray-500 mb-2 block">Applicable To</label>
            <div className="flex flex-wrap gap-2">
              {APPLICABLE_TO_OPTIONS.map((item) => (
                <button
                  key={item}
                  onClick={() => toggleApplicableTo(item)}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                    form.applicableTo.includes(item)
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white text-gray-600 border-gray-200 hover:border-indigo-300"
                  }`}
                >
                  {item.replace(/_/g, " ")}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input type="checkbox" id="isActive" checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            <label htmlFor="isActive" className="text-sm text-gray-700">Active</label>
          </div>

          <Button className="w-full bg-indigo-600 hover:bg-indigo-700"
            disabled={!form.name || !form.rate || upsert.isPending}
            onClick={() => upsert.mutate({
              id: rule?.id,
              name: form.name,
              type: form.type,
              rate: parseFloat(form.rate) || 0,
              applicableTo: form.applicableTo,
              isActive: form.isActive,
              priority: parseInt(form.priority) || 0,
            })}>
            {upsert.isPending ? "Saving..." : rule ? "Update" : "Create"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function TaxesSettingsPage() {
  const { data, refetch } = api.settings.getTaxRules.useQuery();
  const taxRules = (data ?? []) as any[];

  const deleteRule = api.settings.deleteTaxRule.useMutation({
    onSuccess: () => { toast.success("Tax rule deleted"); void refetch(); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Tax Rules</h2>
        <p className="text-sm text-gray-500 mt-1">Configure GST, service charges, and other taxes</p>
      </div>

      <div className="flex justify-end">
        <TaxRuleDialog onDone={() => void refetch()} />
      </div>

      {taxRules.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Percent className="h-10 w-10 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">No tax rules configured</p>
            <p className="text-gray-400 text-sm mt-1">Add GST, service charges, and other tax rates.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {taxRules.map((rule: any) => (
            <Card key={rule.id} className={!rule.isActive ? "opacity-50" : ""}>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-gray-900">{rule.name}</p>
                      <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{rule.type}</span>
                      {!rule.isActive && (
                        <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full">Inactive</span>
                      )}
                    </div>
                    <p className="text-2xl font-bold text-indigo-700">
                      {(Number(rule.rate) * 100).toFixed(2)}%
                    </p>
                    {rule.applicableTo?.length > 0 && (
                      <p className="text-xs text-gray-500">
                        Applies to: {rule.applicableTo.map((a: string) => a.replace(/_/g, " ")).join(", ")}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <TaxRuleDialog rule={rule} onDone={() => void refetch()} />
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs text-red-600 border-red-200 hover:bg-red-50"
                      onClick={() => deleteRule.mutate({ id: rule.id })}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card className="bg-blue-50 border-blue-200">
        <CardHeader>
          <CardTitle className="text-sm text-blue-800">Indian GST Reference</CardTitle>
          <CardDescription className="text-blue-700 text-xs">
            Room tariff ≤ ₹1,000/night: NIL | ₹1,001–₹7,500: 12% (CGST 6% + SGST 6%) | &gt;₹7,500: 18% (CGST 9% + SGST 9%)
            <br />F&B at restaurants: 5% GST | Standalone bar: 18% | Spa: 18%
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
