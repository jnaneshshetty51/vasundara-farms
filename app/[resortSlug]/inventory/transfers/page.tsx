"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Plus, ArrowRight, Package, Trash2 } from "lucide-react";
import { toast } from "sonner";

function fmt(d: Date | string) {
  return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

interface TransferItem {
  inventoryItemId: string;
  qty: string;
}

export default function InventoryTransfersPage() {
  const [open, setOpen] = useState(false);
  const [fromDept, setFromDept] = useState("");
  const [toDept, setToDept] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<TransferItem[]>([{ inventoryItemId: "", qty: "" }]);

  const utils = api.useUtils();
  const { data: transfers = [], isLoading } = api.inventory.getTransfers.useQuery();
  const { data: inventoryItems = [] } = api.inventory.getItems.useQuery();
  const { data: departments = [] } = api.settings.getDepartments.useQuery();

  const create = api.inventory.createTransfer.useMutation({
    onSuccess: () => {
      utils.inventory.getTransfers.invalidate();
      setOpen(false);
      setFromDept("");
      setToDept("");
      setNotes("");
      setItems([{ inventoryItemId: "", qty: "" }]);
      toast.success("Transfer recorded");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const addItem = () => setItems((prev) => [...prev, { inventoryItemId: "", qty: "" }]);
  const removeItem = (idx: number) => setItems((prev) => prev.filter((_, i) => i !== idx));
  const updateItem = (idx: number, field: keyof TransferItem, value: string) => {
    setItems((prev) => prev.map((item, i) => i === idx ? { ...item, [field]: value } : item));
  };

  // Resolve department name from the ID selected in the dropdown
  const deptName = (id: string) =>
    (departments as any[]).find((d: any) => d.id === id)?.name ?? id;

  const handleSubmit = () => {
    if (!fromDept || !toDept) { toast.error("Select from and to departments"); return; }
    if (fromDept === toDept) { toast.error("From and To departments must differ"); return; }
    const validItems = items.filter((i) => i.inventoryItemId && i.qty && Number(i.qty) > 0);
    if (validItems.length === 0) { toast.error("Add at least one item with a quantity"); return; }
    create.mutate({
      fromDeptName: deptName(fromDept),
      toDeptName: deptName(toDept),
      notes: notes || undefined,
      items: validItems.map((i) => ({ inventoryItemId: i.inventoryItemId, qty: Number(i.qty) })),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Department Transfers</h1>
          <p className="text-sm text-slate-500 mt-1">Inter-department inventory movements</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2"><Plus className="h-4 w-4" /> New Transfer</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>New Department Transfer</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-2">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label className="text-xs">From Department *</Label>
                  <Select value={fromDept || "none"} onValueChange={(v) => setFromDept(v === "none" ? "" : v)}>
                    <SelectTrigger><SelectValue placeholder="Source" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Select dept…</SelectItem>
                      {(departments as any[]).map((d: any) => (
                        <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">To Department *</Label>
                  <Select value={toDept || "none"} onValueChange={(v) => setToDept(v === "none" ? "" : v)}>
                    <SelectTrigger><SelectValue placeholder="Destination" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Select dept…</SelectItem>
                      {(departments as any[]).map((d: any) => (
                        <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Items */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Items *</Label>
                  <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={addItem}>
                    <Plus className="h-3.5 w-3.5" /> Add Item
                  </Button>
                </div>
                {items.map((item, idx) => (
                  <div key={idx} className="flex gap-2 items-end">
                    <div className="flex-1 space-y-1">
                      {idx === 0 && <Label className="text-xs text-slate-400">Item</Label>}
                      <Select
                        value={item.inventoryItemId || "none"}
                        onValueChange={(v) => updateItem(idx, "inventoryItemId", v === "none" ? "" : v)}
                      >
                        <SelectTrigger><SelectValue placeholder="Select item" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Choose item…</SelectItem>
                          {(inventoryItems as any[]).map((inv: any) => (
                            <SelectItem key={inv.id} value={inv.id}>
                              {inv.name} · {inv.unit} (stock: {Number(inv.currentStock)})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="w-24 space-y-1">
                      {idx === 0 && <Label className="text-xs text-slate-400">Qty</Label>}
                      <Input
                        type="number"
                        min={0.01}
                        step={0.01}
                        placeholder="0"
                        value={item.qty}
                        onChange={(e) => updateItem(idx, "qty", e.target.value)}
                      />
                    </div>
                    {items.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 text-red-400 hover:text-red-600"
                        onClick={() => removeItem(idx)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Notes</Label>
                <Textarea
                  placeholder="Reason for transfer, authorised by…"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                />
              </div>

              <Button className="w-full" onClick={handleSubmit} disabled={create.isPending}>
                {create.isPending ? "Processing…" : "Submit Transfer"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Transfer list */}
      {isLoading ? (
        <div className="text-center py-16 text-slate-400">Loading…</div>
      ) : (transfers as any[]).length === 0 ? (
        <div className="text-center py-20 text-slate-400">
          <Package className="mx-auto h-10 w-10 mb-3 text-slate-300" />
          <p className="text-sm font-medium">No transfers yet</p>
          <p className="text-xs mt-1">Record your first inter-department stock transfer</p>
        </div>
      ) : (
        <div className="space-y-3">
          {(transfers as any[]).map((t: any) => {
            return (
              <div key={t.id} className="bg-white rounded-xl border border-slate-200 p-5">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">{t.fromDeptName ?? "—"}</span>
                      <ArrowRight className="h-4 w-4 text-slate-400" />
                      <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-700">{t.toDeptName ?? "—"}</span>
                    </div>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-emerald-100 text-emerald-700 font-semibold">
                      COMPLETED
                    </span>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-400">{fmt(t.transferredAt)}</p>
                    {t.transferredBy && (
                      <p className="text-xs text-slate-500 mt-0.5">By {t.transferredBy}</p>
                    )}
                  </div>
                </div>

                {/* Items breakdown */}
                <div className="mt-4 space-y-1">
                  {(t.items ?? []).map((item: any) => (
                    <div key={item.id} className="flex items-center justify-between text-sm text-slate-600 py-1 border-b border-slate-50 last:border-0">
                      <span className="font-medium">{item.inventoryItem?.name ?? "—"}</span>
                      <span className="text-slate-500">{Number(item.quantity)} {item.inventoryItem?.unit}</span>
                    </div>
                  ))}
                </div>

                {t.notes && (
                  <p className="mt-3 text-xs text-slate-400 italic">{t.notes}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
