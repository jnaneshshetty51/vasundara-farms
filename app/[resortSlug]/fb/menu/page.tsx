"use client";

import { useState, useEffect } from "react";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UtensilsCrossed, Plus } from "lucide-react";

const KDS_STATIONS = [
  { value: "HOT_KITCHEN", label: "Hot Kitchen" },
  { value: "COLD_KITCHEN", label: "Cold Kitchen" },
  { value: "BAR", label: "Bar" },
  { value: "BAKERY", label: "Bakery" },
  { value: "ROOM_SERVICE", label: "Room Service" },
];

export default function MenuPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();

  const [selectedOutletId, setSelectedOutletId] = useState<string>("");

  // Section dialog
  const [sectionOpen, setSectionOpen] = useState(false);
  const [sectionName, setSectionName] = useState("");

  // Item dialog
  const [itemOpen, setItemOpen] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState("");
  const [itemName, setItemName] = useState("");
  const [itemDescription, setItemDescription] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemKdsStation, setItemKdsStation] = useState("");

  const { data: outlets = [] } = api.fb.getOutlets.useQuery();

  const { data: sections = [], refetch: refetchSections } =
    api.fb.getMenuSections.useQuery(
      { outletId: selectedOutletId },
      { enabled: !!selectedOutletId }
    );

  useEffect(() => {
    if (outlets.length > 0 && !selectedOutletId) {
      setSelectedOutletId(outlets[0].id);
    }
  }, [outlets, selectedOutletId]);

  const createSectionMutation = api.fb.createMenuSection.useMutation({
    onSuccess: () => {
      toast.success("Section created");
      refetchSections();
      setSectionOpen(false);
      setSectionName("");
    },
    onError: (err) => toast.error(err.message || "Failed to create section"),
  });

  const createItemMutation = api.fb.createMenuItem.useMutation({
    onSuccess: () => {
      toast.success("Menu item added");
      refetchSections();
      setItemOpen(false);
      resetItemForm();
    },
    onError: (err) => toast.error(err.message || "Failed to add item"),
  });

  const updateItemMutation = api.fb.updateMenuItem.useMutation({
    onSuccess: () => {
      toast.success("Availability updated");
      refetchSections();
    },
    onError: (err) => toast.error(err.message || "Failed to update item"),
  });

  function resetItemForm() {
    setItemName("");
    setItemDescription("");
    setItemPrice("");
    setItemKdsStation("");
    setActiveSectionId("");
  }

  function handleCreateSection() {
    if (!sectionName.trim()) {
      toast.error("Section name is required");
      return;
    }
    createSectionMutation.mutate({
      outletId: selectedOutletId,
      name: sectionName.trim(),
    });
  }

  function handleCreateItem() {
    if (!itemName.trim()) {
      toast.error("Item name is required");
      return;
    }
    if (!itemPrice || isNaN(Number(itemPrice)) || Number(itemPrice) < 0) {
      toast.error("Valid price is required");
      return;
    }
    createItemMutation.mutate({
      menuSectionId: activeSectionId,
      name: itemName.trim(),
      description: itemDescription.trim() || undefined,
      price: Number(itemPrice),
      kdsStation: (itemKdsStation as "HOT_KITCHEN" | "COLD_KITCHEN" | "BAR" | "BAKERY" | "ROOM_SERVICE") || "HOT_KITCHEN",
    });
  }

  function openItemDialog(sectionId: string) {
    setActiveSectionId(sectionId);
    resetItemForm();
    setActiveSectionId(sectionId);
    setItemOpen(true);
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <UtensilsCrossed className="h-6 w-6 text-muted-foreground" />
          <h1 className="text-2xl font-semibold">Menu Management</h1>
        </div>
        {selectedOutletId && (
          <Button onClick={() => setSectionOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add Section
          </Button>
        )}
      </div>

      {/* Outlet Selector */}
      {outlets.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {outlets.map((outlet) => (
            <Button
              key={outlet.id}
              variant={selectedOutletId === outlet.id ? "default" : "outline"}
              onClick={() => setSelectedOutletId(outlet.id)}
              size="sm"
            >
              {outlet.name}
            </Button>
          ))}
        </div>
      )}

      {outlets.length === 0 && (
        <p className="text-muted-foreground">No outlets configured.</p>
      )}

      {/* Sections and Items */}
      <div className="space-y-4">
        {sections.length === 0 && selectedOutletId && (
          <p className="text-muted-foreground">
            No menu sections for this outlet. Add a section to get started.
          </p>
        )}
        {sections.map((section) => (
          <Card key={section.id}>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-base">{section.name}</CardTitle>
              <Button
                size="sm"
                variant="outline"
                onClick={() => openItemDialog(section.id)}
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                Add Item
              </Button>
            </CardHeader>
            <CardContent>
              {section.menuItems.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No items in this section.
                </p>
              ) : (
                <div className="divide-y">
                  {section.menuItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between py-2"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm">{item.name}</p>
                        {item.description && (
                          <p className="text-xs text-muted-foreground truncate">
                            {item.description}
                          </p>
                        )}
                        {item.kdsStation && (
                          <Badge variant="outline" className="mt-1 text-xs">
                            {item.kdsStation}
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-3 ml-4">
                        <span className="text-sm font-semibold">
                          ₹{Number(item.price).toFixed(2)}
                        </span>
                        <button
                          onClick={() =>
                            updateItemMutation.mutate({
                              id: item.id,
                              isAvailable: !item.isAvailable,
                            })
                          }
                          className="focus:outline-none"
                        >
                          <Badge
                            className={
                              item.isAvailable
                                ? "bg-green-100 text-green-800 hover:bg-green-200 cursor-pointer"
                                : "bg-red-100 text-red-800 hover:bg-red-200 cursor-pointer"
                            }
                          >
                            {item.isAvailable ? "Available" : "Unavailable"}
                          </Badge>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Add Section Dialog */}
      <Dialog open={sectionOpen} onOpenChange={setSectionOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Add Menu Section</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="sectionName">Section Name *</Label>
              <Input
                id="sectionName"
                value={sectionName}
                onChange={(e) => setSectionName(e.target.value)}
                placeholder="e.g. Starters, Main Course"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSectionOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreateSection}
              disabled={createSectionMutation.isPending}
            >
              {createSectionMutation.isPending ? "Creating..." : "Create Section"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Item Dialog */}
      <Dialog open={itemOpen} onOpenChange={setItemOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Menu Item</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="itemName">Item Name *</Label>
              <Input
                id="itemName"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g. Grilled Salmon"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="itemDesc">Description</Label>
              <Textarea
                id="itemDesc"
                value={itemDescription}
                onChange={(e) => setItemDescription(e.target.value)}
                placeholder="Optional description"
                rows={2}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="itemPrice">Price (₹) *</Label>
              <Input
                id="itemPrice"
                type="number"
                min={0}
                step="0.01"
                value={itemPrice}
                onChange={(e) => setItemPrice(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <div className="space-y-1.5">
              <Label>KDS Station</Label>
              <Select value={itemKdsStation} onValueChange={setItemKdsStation}>
                <SelectTrigger>
                  <SelectValue placeholder="Select station" />
                </SelectTrigger>
                <SelectContent>
                  {KDS_STATIONS.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setItemOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreateItem}
              disabled={createItemMutation.isPending}
            >
              {createItemMutation.isPending ? "Adding..." : "Add Item"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
