"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Card, CardContent } from "@/components/ui/card";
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
import { Package, AlertTriangle, Plus, ArrowUpDown, TrendingDown } from "lucide-react";
import { format } from "date-fns";

function NewItemDialog({ categories, suppliers, onCreated }: {
  categories: any[];
  suppliers: any[];
  onCreated: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "", sku: "", unit: "pcs", categoryId: "", supplierId: "",
    reorderLevel: "10", isMinibarItem: false, minibarPrice: "",
  });

  const createItem = api.inventory.createItem.useMutation({
    onSuccess: () => { toast.success("Item created"); setOpen(false); onCreated(); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-indigo-600 hover:bg-indigo-700">
          <Plus className="h-4 w-4 mr-2" /> New Item
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Add Inventory Item</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Input placeholder="Item name *" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <Input placeholder="SKU" value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })} />
            <Input placeholder="Unit (pcs, kg, L...)" value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })} />
          </div>
          <Select value={form.categoryId} onValueChange={(v) => setForm({ ...form, categoryId: v })}>
            <SelectTrigger><SelectValue placeholder="Category (optional)" /></SelectTrigger>
            <SelectContent>
              {categories.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={form.supplierId} onValueChange={(v) => setForm({ ...form, supplierId: v })}>
            <SelectTrigger><SelectValue placeholder="Supplier (optional)" /></SelectTrigger>
            <SelectContent>
              {suppliers.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input type="number" placeholder="Reorder level" value={form.reorderLevel}
            onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })} />
          <div className="flex items-center gap-2">
            <input type="checkbox" id="minibar" checked={form.isMinibarItem}
              onChange={(e) => setForm({ ...form, isMinibarItem: e.target.checked })} className="rounded" />
            <label htmlFor="minibar" className="text-sm text-gray-700">Minibar item</label>
            {form.isMinibarItem && (
              <Input type="number" placeholder="Minibar price ₹" value={form.minibarPrice}
                onChange={(e) => setForm({ ...form, minibarPrice: e.target.value })} className="ml-2 flex-1" />
            )}
          </div>
          <Button className="w-full bg-indigo-600 hover:bg-indigo-700"
            onClick={() => createItem.mutate({
              name: form.name, sku: form.sku || undefined, unit: form.unit,
              categoryId: form.categoryId || undefined, supplierId: form.supplierId || undefined,
              reorderLevel: parseFloat(form.reorderLevel) || 0,
              isMinibarItem: form.isMinibarItem,
              minibarPrice: form.minibarPrice ? parseFloat(form.minibarPrice) : undefined,
            })}
            disabled={!form.name || createItem.isPending}>
            {createItem.isPending ? "Creating..." : "Create Item"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AdjustStockDialog({ item, onDone }: { item: any; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("COUNT_CORRECTION");
  const [notes, setNotes] = useState("");

  const adjustStock = api.inventory.adjustStock.useMutation({
    onSuccess: () => { toast.success("Stock adjusted"); setOpen(false); onDone(); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="h-7 text-xs">
          <ArrowUpDown className="h-3 w-3 mr-1" /> Adjust
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Adjust Stock — {item.name}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-gray-500">Current: <strong>{Number(item.currentStock)} {item.unit}</strong></p>
          <Input type="number" placeholder="Quantity (use - for reduction)" value={qty}
            onChange={(e) => setQty(e.target.value)} />
          <Select value={reason} onValueChange={setReason}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {["RECEIVED","CONSUMED","DAMAGED","EXPIRED","STOLEN","RETURNED","COUNT_CORRECTION","TRANSFER_IN","TRANSFER_OUT","OTHER"]
                .map((r) => <SelectItem key={r} value={r}>{r.replace(/_/g, " ")}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <Button className="w-full bg-indigo-600 hover:bg-indigo-700"
            onClick={() => adjustStock.mutate({
              inventoryItemId: item.id, quantity: parseFloat(qty) || 0,
              reason: reason as any, notes: notes || undefined,
            })}
            disabled={!qty || adjustStock.isPending}>
            {adjustStock.isPending ? "Saving..." : "Save Adjustment"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function NewPODialog({ items, suppliers, onCreated }: {
  items: any[]; suppliers: any[]; onCreated: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [supplierId, setSupplierId] = useState("");
  const [poItems, setPOItems] = useState([{ inventoryItemId: "", qty: "", unitCost: "" }]);

  const createPO = api.inventory.createPurchaseOrder.useMutation({
    onSuccess: () => { toast.success("Purchase order created"); setOpen(false); onCreated(); },
    onError: (e) => toast.error(e.message),
  });

  const addLine = () => setPOItems((prev) => [...prev, { inventoryItemId: "", qty: "", unitCost: "" }]);
  const removeLine = (i: number) => setPOItems((prev) => prev.filter((_, idx) => idx !== i));
  const updateLine = (i: number, field: string, value: string) =>
    setPOItems((prev) => prev.map((line, idx) => idx === i ? { ...line, [field]: value } : line));

  const total = poItems.reduce((s, l) => s + (parseFloat(l.qty) || 0) * (parseFloat(l.unitCost) || 0), 0);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="border-indigo-200 text-indigo-700 hover:bg-indigo-50">
          <Plus className="h-4 w-4 mr-2" /> New Purchase Order
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Create Purchase Order</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <Select value={supplierId} onValueChange={setSupplierId}>
            <SelectTrigger><SelectValue placeholder="Select supplier *" /></SelectTrigger>
            <SelectContent>
              {suppliers.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-700">Line Items</p>
            {poItems.map((line, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-5">
                  <Select value={line.inventoryItemId} onValueChange={(v) => updateLine(i, "inventoryItemId", v)}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Item" /></SelectTrigger>
                    <SelectContent>
                      {items.map((item: any) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-3">
                  <Input type="number" placeholder="Qty" value={line.qty}
                    onChange={(e) => updateLine(i, "qty", e.target.value)} className="h-8 text-sm" />
                </div>
                <div className="col-span-3">
                  <Input type="number" placeholder="Unit cost ₹" value={line.unitCost}
                    onChange={(e) => updateLine(i, "unitCost", e.target.value)} className="h-8 text-sm" />
                </div>
                <button onClick={() => removeLine(i)} className="text-red-400 hover:text-red-600 text-sm">✕</button>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={addLine}>+ Add line</Button>
          </div>
          <div className="flex justify-between text-sm font-medium border-t pt-3">
            <span>Total</span>
            <span>₹{total.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
          </div>
          <Button className="w-full bg-indigo-600 hover:bg-indigo-700"
            onClick={() => createPO.mutate({
              supplierId,
              items: poItems.filter((l) => l.inventoryItemId && l.qty && l.unitCost)
                .map((l) => ({ inventoryItemId: l.inventoryItemId, qty: parseFloat(l.qty), unitCost: parseFloat(l.unitCost) })),
            })}
            disabled={!supplierId || poItems.every((l) => !l.inventoryItemId) || createPO.isPending}>
            {createPO.isPending ? "Creating..." : "Create PO"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function InventoryPage() {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const { data: statsData } = api.inventory.getDashboardStats.useQuery();
  const stats = statsData as any;

  const { data: itemsData, refetch: refetchItems } = api.inventory.getItems.useQuery({
    search: search || undefined, categoryId: categoryFilter === "all" ? undefined : categoryFilter,
  });
  const items = (itemsData ?? []) as any[];

  const { data: lowStockData } = api.inventory.getLowStockItems.useQuery();
  const lowStockItems = (lowStockData ?? []) as any[];

  const { data: categoriesData } = api.inventory.getCategories.useQuery();
  const categories = (categoriesData ?? []) as any[];

  const { data: suppliersData } = api.inventory.getSuppliers.useQuery();
  const suppliers = (suppliersData ?? []) as any[];

  const { data: posData, refetch: refetchPOs } = api.inventory.getPurchaseOrders.useQuery();
  const purchaseOrders = (posData ?? []) as any[];

  const approvePO = api.inventory.approvePurchaseOrder.useMutation({
    onSuccess: () => { toast.success("PO approved"); void refetchPOs(); },
    onError: (e) => toast.error(e.message),
  });
  const submitPO = api.inventory.submitPurchaseOrder.useMutation({
    onSuccess: () => { toast.success("PO submitted for approval"); void refetchPOs(); },
    onError: (e) => toast.error(e.message),
  });

  const PO_STATUS_COLORS: Record<string, string> = {
    DRAFT: "bg-gray-100 text-gray-600",
    PENDING_APPROVAL: "bg-yellow-100 text-yellow-700",
    APPROVED: "bg-blue-100 text-blue-700",
    ORDERED: "bg-indigo-100 text-indigo-700",
    PARTIALLY_RECEIVED: "bg-orange-100 text-orange-700",
    RECEIVED: "bg-green-100 text-green-700",
    CANCELLED: "bg-red-100 text-red-500",
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Inventory</h2>
        <p className="text-sm text-gray-500 mt-1">Stock management, purchase orders, and suppliers</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total Items", value: stats?.totalItems ?? 0, color: "" },
          { label: "Low Stock", value: stats?.lowStockCount ?? 0, color: (stats?.lowStockCount ?? 0) > 0 ? "text-red-600" : "" },
          { label: "Suppliers", value: stats?.suppliers ?? 0, color: "" },
          { label: "Open POs", value: stats?.recentPOs?.length ?? 0, color: "" },
        ].map(({ label, value, color }) => (
          <Card key={label}><CardContent className="pt-4 pb-4">
            <p className="text-xs text-gray-500 uppercase">{label}</p>
            <p className={`text-2xl font-bold mt-1 ${color || "text-gray-900"}`}>{value}</p>
          </CardContent></Card>
        ))}
      </div>

      {/* Low stock alert */}
      {lowStockItems.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="h-4 w-4 text-red-500" />
            <p className="text-sm font-semibold text-red-700">{lowStockItems.length} items below reorder level</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {lowStockItems.slice(0, 10).map((item: any) => (
              <span key={item.id} className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full">
                {item.name} ({Number(item.currentStock)} {item.unit})
              </span>
            ))}
          </div>
        </div>
      )}

      <Tabs defaultValue="items">
        <TabsList>
          <TabsTrigger value="items">Items</TabsTrigger>
          <TabsTrigger value="purchase-orders">Purchase Orders</TabsTrigger>
          <TabsTrigger value="suppliers">Suppliers</TabsTrigger>
        </TabsList>

        <TabsContent value="items" className="mt-4 space-y-4">
          <div className="flex gap-3 flex-wrap items-center">
            <Input placeholder="Search items..." value={search}
              onChange={(e) => setSearch(e.target.value)} className="max-w-xs" />
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-44"><SelectValue placeholder="All categories" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {categories.map((c: any) => (
                  <SelectItem key={c.id} value={c.id}>{c.name} ({c._count?.items ?? 0})</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="ml-auto">
              <NewItemDialog categories={categories} suppliers={suppliers} onCreated={() => void refetchItems()} />
            </div>
          </div>

          <div className="rounded-lg border bg-white overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  {["Item","Category","Stock","Reorder At","Supplier",""].map((h) => (
                    <th key={h} className={`px-4 py-3 text-xs font-semibold text-gray-500 uppercase ${h === "Stock" || h === "Reorder At" ? "text-right" : "text-left"}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-gray-400">
                      <Package className="h-10 w-10 mx-auto mb-2 text-gray-300" />No items found
                    </td>
                  </tr>
                ) : items.map((item: any) => {
                  const isLow = Number(item.currentStock) <= Number(item.reorderLevel) && Number(item.reorderLevel) > 0;
                  return (
                    <tr key={item.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900">{item.name}</p>
                        {item.sku && <p className="text-xs text-gray-400">{item.sku}</p>}
                        {item.isMinibarItem && <span className="text-xs bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded">minibar</span>}
                      </td>
                      <td className="px-4 py-3 text-gray-500">{item.category?.name ?? "—"}</td>
                      <td className="px-4 py-3 text-right">
                        <span className={`font-semibold ${isLow ? "text-red-600" : "text-gray-900"}`}>{Number(item.currentStock)}</span>
                        <span className="text-gray-400 ml-1">{item.unit}</span>
                        {isLow && <TrendingDown className="h-3 w-3 text-red-500 inline ml-1" />}
                      </td>
                      <td className="px-4 py-3 text-right text-gray-500">{Number(item.reorderLevel)} {item.unit}</td>
                      <td className="px-4 py-3 text-gray-500">{item.supplier?.name ?? "—"}</td>
                      <td className="px-4 py-3">
                        <AdjustStockDialog item={item} onDone={() => void refetchItems()} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="purchase-orders" className="mt-4 space-y-4">
          <div className="flex justify-end">
            <NewPODialog items={items} suppliers={suppliers} onCreated={() => void refetchPOs()} />
          </div>
          {purchaseOrders.length === 0 ? (
            <Card><CardContent className="py-12 text-center text-gray-400">No purchase orders yet</CardContent></Card>
          ) : (
            <div className="rounded-lg border bg-white overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    {["PO #","Supplier","Status","Total","Date",""].map((h) => (
                      <th key={h} className={`px-4 py-3 text-xs font-semibold text-gray-500 uppercase ${h === "Total" ? "text-right" : "text-left"}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {purchaseOrders.map((po: any) => (
                    <tr key={po.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-mono text-sm text-indigo-700">{po.poNumber}</td>
                      <td className="px-4 py-3 text-gray-700">{po.supplier?.name}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${PO_STATUS_COLORS[po.status]}`}>
                          {po.status.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-gray-900">
                        ₹{Number(po.total).toLocaleString("en-IN")}
                      </td>
                      <td className="px-4 py-3 text-gray-500">{format(new Date(po.createdAt), "dd MMM yyyy")}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          {po.status === "DRAFT" && (
                            <Button size="sm" variant="outline" className="h-7 text-xs"
                              onClick={() => submitPO.mutate({ id: po.id })}>Submit</Button>
                          )}
                          {po.status === "PENDING_APPROVAL" && (
                            <Button size="sm" className="h-7 text-xs bg-green-600 hover:bg-green-700"
                              onClick={() => approvePO.mutate({ id: po.id })}>Approve</Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="suppliers" className="mt-4">
          {suppliers.length === 0 ? (
            <Card><CardContent className="py-12 text-center text-gray-400">No suppliers yet</CardContent></Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {suppliers.map((supplier: any) => (
                <Card key={supplier.id}><CardContent className="pt-4 pb-4">
                  <p className="font-semibold text-gray-900">{supplier.name}</p>
                  {supplier.contactName && <p className="text-sm text-gray-500 mt-0.5">{supplier.contactName}</p>}
                  {supplier.email && <p className="text-xs text-indigo-600 mt-0.5">{supplier.email}</p>}
                  {supplier.phone && <p className="text-xs text-gray-400">{supplier.phone}</p>}
                  {supplier.paymentTerms && <p className="text-xs text-gray-400 mt-1">Terms: {supplier.paymentTerms}</p>}
                </CardContent></Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
