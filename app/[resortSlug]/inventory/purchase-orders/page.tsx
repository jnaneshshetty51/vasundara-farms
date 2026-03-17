"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Trash2, ShoppingCart } from "lucide-react";

type POStatus =
  | "DRAFT"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "ORDERED"
  | "PARTIALLY_RECEIVED"
  | "RECEIVED"
  | "CANCELLED";

const STATUS_COLORS: Record<POStatus, string> = {
  DRAFT: "bg-gray-100 text-gray-700",
  PENDING_APPROVAL: "bg-yellow-100 text-yellow-700",
  APPROVED: "bg-blue-100 text-blue-700",
  ORDERED: "bg-indigo-100 text-indigo-700",
  PARTIALLY_RECEIVED: "bg-orange-100 text-orange-700",
  RECEIVED: "bg-green-100 text-green-700",
  CANCELLED: "bg-red-100 text-red-700",
};

const STATUS_TABS: { label: string; value: POStatus | "all" }[] = [
  { label: "All", value: "all" },
  { label: "Draft", value: "DRAFT" },
  { label: "Pending", value: "PENDING_APPROVAL" },
  { label: "Approved", value: "APPROVED" },
  { label: "Ordered", value: "ORDERED" },
  { label: "Received", value: "RECEIVED" },
];

interface LineItem {
  itemId: string;
  quantity: string;
  unitCost: string;
}

export default function PurchaseOrdersPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();

  const [statusFilter, setStatusFilter] = useState<POStatus | "all">("all");
  const [newPOOpen, setNewPOOpen] = useState(false);

  const [poForm, setPOForm] = useState({
    supplierId: "",
    expectedDelivery: "",
  });
  const [lineItems, setLineItems] = useState<LineItem[]>([
    { itemId: "", quantity: "", unitCost: "" },
  ]);

  const { data: purchaseOrders = [], refetch } = api.inventory.getPurchaseOrders.useQuery(
    statusFilter !== "all" ? { status: statusFilter } : {}
  );

  const { data: suppliers = [] } = api.inventory.getSuppliers.useQuery();
  const { data: items = [] } = api.inventory.getItems.useQuery({});

  const createPO = api.inventory.createPurchaseOrder.useMutation({
    onSuccess: () => {
      toast.success("Purchase order created");
      setNewPOOpen(false);
      setPOForm({ supplierId: "", expectedDelivery: "" });
      setLineItems([{ itemId: "", quantity: "", unitCost: "" }]);
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const submitPO = api.inventory.submitPurchaseOrder.useMutation({
    onSuccess: () => {
      toast.success("Purchase order submitted for approval");
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const approvePO = api.inventory.approvePurchaseOrder.useMutation({
    onSuccess: () => {
      toast.success("Purchase order approved");
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const addLineItem = () => {
    setLineItems((p) => [...p, { itemId: "", quantity: "", unitCost: "" }]);
  };

  const removeLineItem = (index: number) => {
    setLineItems((p) => p.filter((_, i) => i !== index));
  };

  const updateLineItem = (index: number, field: keyof LineItem, value: string) => {
    setLineItems((p) => p.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  };

  const handleCreatePO = () => {
    if (!poForm.supplierId) {
      toast.error("Please select a supplier");
      return;
    }
    const validItems = lineItems.filter((l) => l.itemId && l.quantity && l.unitCost);
    if (validItems.length === 0) {
      toast.error("Add at least one line item");
      return;
    }
    createPO.mutate({
      supplierId: poForm.supplierId,
      expectedDate: poForm.expectedDelivery || undefined,
      items: validItems.map((l) => ({
        inventoryItemId: l.itemId,
        qty: Number(l.quantity),
        unitCost: Number(l.unitCost),
      })),
    });
  };

  const formatDate = (date: string | null | undefined) => {
    if (!date) return "—";
    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Purchase Orders</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage procurement and supplier orders
          </p>
        </div>
        <Button
          className="bg-indigo-600 hover:bg-indigo-700"
          onClick={() => setNewPOOpen(true)}
        >
          <Plus className="h-4 w-4 mr-2" />
          New PO
        </Button>
      </div>

      {/* Status Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-lg w-fit">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setStatusFilter(tab.value)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
              statusFilter === tab.value
                ? "bg-white shadow text-gray-900"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="rounded-md border bg-white overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-gray-50">
              <TableHead>PO #</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Items</TableHead>
              <TableHead>Total Amount</TableHead>
              <TableHead>Expected Delivery</TableHead>
              <TableHead>Created At</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {purchaseOrders.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-12 text-gray-500">
                  <ShoppingCart className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                  No purchase orders found
                </TableCell>
              </TableRow>
            ) : (
              purchaseOrders.map(
                (po) => (
                  <TableRow key={po.id}>
                    <TableCell className="font-mono text-xs">
                      {po.id.slice(0, 8).toUpperCase()}
                    </TableCell>
                    <TableCell>{po.supplier?.name ?? "—"}</TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          STATUS_COLORS[po.status] ?? "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {po.status.replace(/_/g, " ")}
                      </span>
                    </TableCell>
                    <TableCell>
                      {po._count?.items ?? "—"}
                    </TableCell>
                    <TableCell>
                      {po.total != null ? `₹${Number(po.total).toFixed(2)}` : "—"}
                    </TableCell>
                    <TableCell>{formatDate(po.expectedDate ? new Date(po.expectedDate).toISOString() : null)}</TableCell>
                    <TableCell>{formatDate(new Date(po.createdAt).toISOString())}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        {po.status === "DRAFT" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => submitPO.mutate({ id: po.id })}
                            disabled={submitPO.isPending}
                          >
                            Submit
                          </Button>
                        )}
                        {po.status === "PENDING_APPROVAL" && (
                          <Button
                            size="sm"
                            className="bg-indigo-600 hover:bg-indigo-700 text-white"
                            onClick={() => approvePO.mutate({ id: po.id })}
                            disabled={approvePO.isPending}
                          >
                            Approve
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                )
              )
            )}
          </TableBody>
        </Table>
      </div>

      {/* New PO Dialog */}
      <Dialog open={newPOOpen} onOpenChange={setNewPOOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Purchase Order</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Supplier *</Label>
                <Select
                  value={poForm.supplierId}
                  onValueChange={(v) => setPOForm((p) => ({ ...p, supplierId: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select supplier" />
                  </SelectTrigger>
                  <SelectContent>
                    {suppliers.map((s: { id: string; name: string }) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Expected Delivery</Label>
                <Input
                  type="date"
                  value={poForm.expectedDelivery}
                  onChange={(e) =>
                    setPOForm((p) => ({ ...p, expectedDelivery: e.target.value }))
                  }
                />
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Line Items</Label>
                <Button size="sm" variant="outline" onClick={addLineItem}>
                  <Plus className="h-4 w-4 mr-1" />
                  Add Row
                </Button>
              </div>
              <div className="rounded-md border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gray-50">
                      <TableHead>Item</TableHead>
                      <TableHead className="w-24">Qty</TableHead>
                      <TableHead className="w-28">Unit Cost (₹)</TableHead>
                      <TableHead className="w-10"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lineItems.map((line, idx) => (
                      <TableRow key={idx}>
                        <TableCell>
                          <Select
                            value={line.itemId}
                            onValueChange={(v) => updateLineItem(idx, "itemId", v)}
                          >
                            <SelectTrigger className="h-8">
                              <SelectValue placeholder="Select item" />
                            </SelectTrigger>
                            <SelectContent>
                              {items.map((item: { id: string; name: string; unit: string }) => (
                                <SelectItem key={item.id} value={item.id}>
                                  {item.name} ({item.unit})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            className="h-8"
                            placeholder="0"
                            value={line.quantity}
                            onChange={(e) =>
                              updateLineItem(idx, "quantity", e.target.value)
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            className="h-8"
                            placeholder="0.00"
                            value={line.unitCost}
                            onChange={(e) =>
                              updateLineItem(idx, "unitCost", e.target.value)
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 w-8 p-0 text-red-500 hover:text-red-700"
                            onClick={() => removeLineItem(idx)}
                            disabled={lineItems.length === 1}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {/* Total */}
              <div className="flex justify-end">
                <p className="text-sm font-semibold text-gray-700">
                  Total: ₹
                  {lineItems
                    .reduce(
                      (sum, l) =>
                        sum + (Number(l.quantity) || 0) * (Number(l.unitCost) || 0),
                      0
                    )
                    .toFixed(2)}
                </p>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewPOOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-indigo-600 hover:bg-indigo-700"
              onClick={handleCreatePO}
              disabled={createPO.isPending}
            >
              {createPO.isPending ? "Creating..." : "Create PO"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
