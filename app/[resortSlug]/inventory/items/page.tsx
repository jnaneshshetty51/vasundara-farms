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
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Search, AlertTriangle, Package } from "lucide-react";

const UNITS = ["KG", "LITRE", "PIECE", "BOTTLE", "BOX", "PACK", "DOZEN", "METRE", "OTHER"] as const;
const ADJUST_REASONS = [
  "WASTAGE",
  "DAMAGED",
  "EXPIRY",
  "THEFT",
  "CORRECTION",
  "OPENING_STOCK",
  "OTHER",
] as const;

export default function InventoryItemsPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [newItemOpen, setNewItemOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustItemId, setAdjustItemId] = useState<string | null>(null);

  // New item form state
  const [newItem, setNewItem] = useState({
    name: "",
    unit: "",
    categoryId: "",
    reorderLevel: "",
    isMinibarItem: false,
  });

  // Adjust stock form state
  const [adjustForm, setAdjustForm] = useState({
    quantity: "",
    reason: "",
    notes: "",
  });

  const { data: items = [], refetch: refetchItems } = api.inventory.getItems.useQuery({
    search: search || undefined,
    categoryId: categoryFilter !== "all" ? categoryFilter : undefined,
    lowStock: lowStockOnly || undefined,
  });

  const { data: categories = [] } = api.inventory.getCategories.useQuery();

  const createItem = api.inventory.createItem.useMutation({
    onSuccess: () => {
      toast.success("Item created successfully");
      setNewItemOpen(false);
      setNewItem({ name: "", unit: "", categoryId: "", reorderLevel: "", isMinibarItem: false });
      refetchItems();
    },
    onError: (err) => toast.error(err.message),
  });

  const adjustStock = api.inventory.adjustStock.useMutation({
    onSuccess: () => {
      toast.success("Stock adjusted successfully");
      setAdjustOpen(false);
      setAdjustForm({ quantity: "", reason: "", notes: "" });
      setAdjustItemId(null);
      refetchItems();
    },
    onError: (err) => toast.error(err.message),
  });

  const handleCreateItem = () => {
    if (!newItem.name || !newItem.unit) {
      toast.error("Name and unit are required");
      return;
    }
    createItem.mutate({
      name: newItem.name,
      unit: newItem.unit,
      categoryId: newItem.categoryId || undefined,
      reorderLevel: newItem.reorderLevel ? Number(newItem.reorderLevel) : undefined,
      isMinibarItem: newItem.isMinibarItem,
    });
  };

  const handleAdjustStock = () => {
    if (!adjustItemId || !adjustForm.quantity || !adjustForm.reason) {
      toast.error("Item, quantity and reason are required");
      return;
    }
    adjustStock.mutate({
      inventoryItemId: adjustItemId,
      quantity: Number(adjustForm.quantity),
      reason: adjustForm.reason as typeof ADJUST_REASONS[number],
      notes: adjustForm.notes || undefined,
    });
  };

  const openAdjust = (itemId: string) => {
    setAdjustItemId(itemId);
    setAdjustForm({ quantity: "", reason: "", notes: "" });
    setAdjustOpen(true);
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Inventory Items</h1>
          <p className="text-sm text-gray-500 mt-1">
            {items.length} {items.length === 1 ? "item" : "items"} total
          </p>
        </div>
        <Button
          className="bg-indigo-600 hover:bg-indigo-700"
          onClick={() => setNewItemOpen(true)}
        >
          <Plus className="h-4 w-4 mr-2" />
          New Item
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search items..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((cat: { id: string; name: string }) => (
              <SelectItem key={cat.id} value={cat.id}>
                {cat.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <Checkbox
            id="lowStock"
            checked={lowStockOnly}
            onCheckedChange={(v) => setLowStockOnly(Boolean(v))}
          />
          <Label htmlFor="lowStock" className="cursor-pointer text-sm">
            Low Stock Only
          </Label>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-md border bg-white overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-gray-50">
              <TableHead>Name</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead>Current Stock</TableHead>
              <TableHead>Reorder Level</TableHead>
              <TableHead>Cost Price</TableHead>
              <TableHead>Minibar</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-12 text-gray-500">
                  <Package className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                  No items found
                </TableCell>
              </TableRow>
            ) : (
              items.map((item) => {
                const isLowStock =
                  item.reorderLevel != null && Number(item.currentStock) <= Number(item.reorderLevel);
                return (
                  <TableRow
                    key={item.id}
                    className={isLowStock ? "bg-red-50" : undefined}
                  >
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        {isLowStock && (
                          <AlertTriangle className="h-4 w-4 text-red-500" />
                        )}
                        {item.name}
                      </div>
                    </TableCell>
                    <TableCell>{item.category?.name ?? "—"}</TableCell>
                    <TableCell>{item.unit}</TableCell>
                    <TableCell>
                      <span
                        className={
                          isLowStock
                            ? "font-semibold text-red-600"
                            : "text-gray-900"
                        }
                      >
                        {Number(item.currentStock)}
                      </span>
                    </TableCell>
                    <TableCell>{item.reorderLevel != null ? Number(item.reorderLevel) : "—"}</TableCell>
                    <TableCell>
                      {"—"}
                    </TableCell>
                    <TableCell>
                      {item.isMinibarItem ? (
                        <Badge variant="secondary">Minibar</Badge>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openAdjust(item.id)}
                      >
                        Adjust Stock
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* New Item Dialog */}
      <Dialog open={newItemOpen} onOpenChange={setNewItemOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New Inventory Item</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Name *</Label>
              <Input
                placeholder="Item name"
                value={newItem.name}
                onChange={(e) => setNewItem((p) => ({ ...p, name: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Unit *</Label>
              <Select
                value={newItem.unit}
                onValueChange={(v) => setNewItem((p) => ({ ...p, unit: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select unit" />
                </SelectTrigger>
                <SelectContent>
                  {UNITS.map((u) => (
                    <SelectItem key={u} value={u}>
                      {u}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Category</Label>
              <Select
                value={newItem.categoryId}
                onValueChange={(v) => setNewItem((p) => ({ ...p, categoryId: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((cat: { id: string; name: string }) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {cat.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Reorder Level</Label>
                <Input
                  type="number"
                  placeholder="0"
                  value={newItem.reorderLevel}
                  onChange={(e) =>
                    setNewItem((p) => ({ ...p, reorderLevel: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="isMinibar"
                checked={newItem.isMinibarItem}
                onCheckedChange={(v) =>
                  setNewItem((p) => ({ ...p, isMinibarItem: Boolean(v) }))
                }
              />
              <Label htmlFor="isMinibar" className="cursor-pointer">
                Minibar Item
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewItemOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-indigo-600 hover:bg-indigo-700"
              onClick={handleCreateItem}
              disabled={createItem.isPending}
            >
              {createItem.isPending ? "Creating..." : "Create Item"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Adjust Stock Dialog */}
      <Dialog open={adjustOpen} onOpenChange={setAdjustOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Adjust Stock</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-gray-500">
              Enter a positive number to add stock, negative to reduce.
            </p>
            <div className="space-y-1">
              <Label>Quantity *</Label>
              <Input
                type="number"
                placeholder="e.g. 10 or -5"
                value={adjustForm.quantity}
                onChange={(e) =>
                  setAdjustForm((p) => ({ ...p, quantity: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Reason *</Label>
              <Select
                value={adjustForm.reason}
                onValueChange={(v) => setAdjustForm((p) => ({ ...p, reason: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select reason" />
                </SelectTrigger>
                <SelectContent>
                  {ADJUST_REASONS.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r.replace(/_/g, " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Notes</Label>
              <Textarea
                placeholder="Optional notes..."
                value={adjustForm.notes}
                onChange={(e) =>
                  setAdjustForm((p) => ({ ...p, notes: e.target.value }))
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdjustOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-indigo-600 hover:bg-indigo-700"
              onClick={handleAdjustStock}
              disabled={adjustStock.isPending}
            >
              {adjustStock.isPending ? "Saving..." : "Save Adjustment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
