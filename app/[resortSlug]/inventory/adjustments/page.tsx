"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { SlidersHorizontal, Plus } from "lucide-react";

const REASONS = [
  { value: "WASTAGE", label: "Wastage", description: "Items discarded due to wastage" },
  { value: "DAMAGED", label: "Damaged", description: "Items physically damaged" },
  { value: "EXPIRY", label: "Expiry", description: "Items past expiry date" },
  { value: "THEFT", label: "Theft", description: "Items reported stolen" },
  { value: "CORRECTION", label: "Correction", description: "Correct a data entry error" },
  { value: "OPENING_STOCK", label: "Opening Stock", description: "Set initial stock levels" },
  { value: "OTHER", label: "Other", description: "Other reason" },
];

export default function StockAdjustmentsPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();

  const [open, setOpen] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");

  const { data: items = [] } = api.inventory.getItems.useQuery();

  const adjustMutation = api.inventory.adjustStock.useMutation({
    onSuccess: () => {
      toast.success("Stock adjustment saved");
      setOpen(false);
      resetForm();
    },
    onError: (err) => toast.error(err.message || "Failed to save adjustment"),
  });

  function resetForm() {
    setSelectedItemId("");
    setQuantity("");
    setReason("");
    setNotes("");
  }

  function handleSubmit() {
    if (!selectedItemId) {
      toast.error("Please select an item");
      return;
    }
    if (!quantity || isNaN(Number(quantity))) {
      toast.error("Please enter a valid quantity");
      return;
    }
    if (!reason) {
      toast.error("Please select a reason");
      return;
    }
    adjustMutation.mutate({
      inventoryItemId: selectedItemId,
      quantity: Number(quantity),
      reason: reason as
        | "WASTAGE"
        | "DAMAGED"
        | "EXPIRY"
        | "THEFT"
        | "CORRECTION"
        | "OPENING_STOCK"
        | "OTHER",
      notes: notes.trim() || undefined,
    });
  }

  const selectedItem = items.find((i) => i.id === selectedItemId);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <SlidersHorizontal className="h-6 w-6 text-muted-foreground" />
          <h1 className="text-2xl font-semibold">Stock Adjustments</h1>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          New Adjustment
        </Button>
      </div>

      {/* Items Reference Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Item Name</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead>Current Stock</TableHead>
              <TableHead>Category</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                  No inventory items found.
                </TableCell>
              </TableRow>
            ) : (
              items.map((item) => {
                const isLow =
                  item.reorderLevel != null &&
                  Number(item.currentStock) < Number(item.reorderLevel);
                return (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell className="text-muted-foreground">{item.unit}</TableCell>
                    <TableCell>
                      <span
                        className={
                          isLow ? "font-semibold text-red-600" : "text-foreground"
                        }
                      >
                        {Number(item.currentStock).toFixed(2)}
                        {isLow && (
                          <Badge
                            variant="destructive"
                            className="ml-2 text-xs py-0"
                          >
                            Low
                          </Badge>
                        )}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {item.category?.name || "-"}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* New Adjustment Dialog */}
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Stock Adjustment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Item *</Label>
              <Select value={selectedItemId} onValueChange={setSelectedItemId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select inventory item" />
                </SelectTrigger>
                <SelectContent>
                  {items.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name} ({item.unit}) — Stock:{" "}
                      {Number(item.currentStock).toFixed(2)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedItem && (
                <p className="text-xs text-muted-foreground">
                  Current stock: {Number(selectedItem.currentStock).toFixed(2)}{" "}
                  {selectedItem.unit}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qty">
                Quantity *{" "}
                <span className="text-muted-foreground font-normal">
                  (positive = add, negative = remove)
                </span>
              </Label>
              <Input
                id="qty"
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="e.g. -5 or 10"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Reason *</Label>
              <Select value={reason} onValueChange={setReason}>
                <SelectTrigger>
                  <SelectValue placeholder="Select reason" />
                </SelectTrigger>
                <SelectContent>
                  {REASONS.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      <div>
                        <span className="font-medium">{r.label}</span>
                        <span className="text-muted-foreground ml-2 text-xs">
                          — {r.description}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adjNotes">Notes</Label>
              <Textarea
                id="adjNotes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional notes about this adjustment"
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setOpen(false); resetForm(); }}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={adjustMutation.isPending}>
              {adjustMutation.isPending ? "Saving..." : "Save Adjustment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
