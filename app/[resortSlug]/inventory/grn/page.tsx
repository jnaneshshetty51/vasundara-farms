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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PackageCheck, Truck, InboxIcon } from "lucide-react";

type ReceivedItemState = {
  purchaseOrderItemId: string;
  inventoryItemId: string;
  receivedQty: string;
  unitCost: string;
  expiryDate: string;
};

export default function GRNPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();

  const [open, setOpen] = useState(false);
  const [activePOId, setActivePOId] = useState<string>("");
  const [receivedItems, setReceivedItems] = useState<ReceivedItemState[]>([]);
  const [notes, setNotes] = useState("");

  const { data: purchaseOrders = [], refetch } =
    api.inventory.getPurchaseOrders.useQuery({ status: "APPROVED" });

  // Load full PO details when a PO is selected for receiving
  const { data: activePOData } = api.inventory.getPurchaseOrderById.useQuery(
    { id: activePOId },
    { enabled: !!activePOId && open }
  );

  const createGRNMutation = api.inventory.createGRN.useMutation({
    onSuccess: () => {
      toast.success("Goods receipt recorded successfully");
      refetch();
      setOpen(false);
      resetForm();
    },
    onError: (err) => toast.error(err.message || "Failed to record GRN"),
  });

  function resetForm() {
    setActivePOId("");
    setReceivedItems([]);
    setNotes("");
  }

  function openReceiveDialog(poId: string) {
    setActivePOId(poId);
    setNotes("");
    setReceivedItems([]);
    setOpen(true);
  }

  // Populate received items when activePOData loads
  function initReceivedItems() {
    if (!activePOData) return;
    setReceivedItems(
      activePOData.items.map((item) => ({
        purchaseOrderItemId: item.id,
        inventoryItemId: item.inventoryItemId,
        receivedQty: String(Number(item.qty)),
        unitCost: String(Number(item.unitCost)),
        expiryDate: "",
      }))
    );
  }

  function updateItem(index: number, field: keyof ReceivedItemState, value: string) {
    setReceivedItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  }

  function handleSubmit() {
    if (!activePOId) return;

    // Init items from activePOData if not yet initialized
    const itemsToSubmit =
      receivedItems.length > 0
        ? receivedItems
        : (activePOData?.items ?? []).map((item) => ({
            purchaseOrderItemId: item.id,
            inventoryItemId: item.inventoryItemId,
            receivedQty: String(Number(item.qty)),
            unitCost: String(Number(item.unitCost)),
            expiryDate: "",
          }));

    const parsedItems = itemsToSubmit.map((ri) => ({
      purchaseOrderItemId: ri.purchaseOrderItemId,
      inventoryItemId: ri.inventoryItemId,
      receivedQty: Number(ri.receivedQty),
      unitCost: Number(ri.unitCost),
      ...(ri.expiryDate ? { expiryDate: new Date(ri.expiryDate) } : {}),
    }));

    const invalid = parsedItems.some(
      (item) => isNaN(item.receivedQty) || item.receivedQty < 0 || isNaN(item.unitCost)
    );
    if (invalid) {
      toast.error("Please enter valid quantities and costs for all items");
      return;
    }

    createGRNMutation.mutate({
      purchaseOrderId: activePOId,
      items: parsedItems,
      notes: notes.trim() || undefined,
    });
  }

  const activePO = purchaseOrders.find((po) => po.id === activePOId);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-3">
        <PackageCheck className="h-6 w-6 text-muted-foreground" />
        <h1 className="text-2xl font-semibold">Goods Receipt Notes</h1>
      </div>

      {purchaseOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center gap-3">
          <InboxIcon className="h-10 w-10 text-muted-foreground/50" />
          <p className="text-muted-foreground">
            No approved purchase orders to receive against.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {purchaseOrders.map((po) => (
            <Card key={po.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base font-mono">{po.poNumber}</CardTitle>
                  <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
                    Approved
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Truck className="h-4 w-4" />
                  <span>{po.supplier?.name ?? "Unknown Supplier"}</span>
                </div>
                <div className="text-sm text-muted-foreground">
                  {po._count.items} item{po._count.items !== 1 ? "s" : ""}
                </div>
                {po.expectedDate && (
                  <div className="text-sm text-muted-foreground">
                    Expected: {new Date(po.expectedDate).toLocaleDateString()}
                  </div>
                )}
                <Button
                  className="w-full"
                  size="sm"
                  onClick={() => openReceiveDialog(po.id)}
                >
                  Receive Goods
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Receive Goods — {activePO?.poNumber ?? ""}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {!activePOData ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                Loading order details...
              </p>
            ) : (
              <>
                {receivedItems.length === 0 && activePOData.items.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={initReceivedItems}
                  >
                    Load Items from PO
                  </Button>
                )}

                {(receivedItems.length > 0 ? receivedItems : []).map((ri, idx) => {
                  const poItem = activePOData.items[idx];
                  return (
                    <div
                      key={ri.purchaseOrderItemId}
                      className="rounded-lg border p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <p className="font-medium text-sm">
                          {poItem?.inventoryItem?.name ?? "Item"}
                        </p>
                        <span className="text-xs text-muted-foreground">
                          Unit: {poItem?.inventoryItem?.unit ?? "-"}
                        </span>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Ordered: {Number(poItem?.qty ?? 0)} &nbsp;|&nbsp; Unit Cost: ₹
                        {Number(poItem?.unitCost ?? 0).toFixed(2)}
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label className="text-xs">Received Qty</Label>
                          <Input
                            type="number"
                            min={0}
                            value={ri.receivedQty}
                            onChange={(e) =>
                              updateItem(idx, "receivedQty", e.target.value)
                            }
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs">Unit Cost (₹)</Label>
                          <Input
                            type="number"
                            min={0}
                            step="0.01"
                            value={ri.unitCost}
                            onChange={(e) =>
                              updateItem(idx, "unitCost", e.target.value)
                            }
                          />
                        </div>
                        <div className="space-y-1.5 col-span-2">
                          <Label className="text-xs">Expiry Date</Label>
                          <Input
                            type="date"
                            value={ri.expiryDate}
                            onChange={(e) =>
                              updateItem(idx, "expiryDate", e.target.value)
                            }
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </>
            )}

            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional delivery notes..."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setOpen(false); resetForm(); }}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={createGRNMutation.isPending || !activePOData}
            >
              {createGRNMutation.isPending ? "Saving..." : "Submit GRN"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
