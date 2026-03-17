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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Package, Plus, CheckCircle } from "lucide-react";

export default function LostFoundPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();

  const [logOpen, setLogOpen] = useState(false);
  const [claimOpen, setClaimOpen] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string>("");

  const [itemName, setItemName] = useState("");
  const [description, setDescription] = useState("");
  const [foundLocation, setFoundLocation] = useState("");
  const [foundBy, setFoundBy] = useState("");

  const [guestName, setGuestName] = useState("");
  const [claimNotes, setClaimNotes] = useState("");

  const { data: items = [], refetch } = api.frontDesk.getLostAndFound.useQuery();

  const createMutation = api.frontDesk.createLostFound.useMutation({
    onSuccess: () => {
      toast.success("Item logged successfully");
      refetch();
      setLogOpen(false);
      setItemName("");
      setDescription("");
      setFoundLocation("");
      setFoundBy("");
    },
    onError: (err) => {
      toast.error(err.message || "Failed to log item");
    },
  });

  const claimMutation = api.frontDesk.claimLostFound.useMutation({
    onSuccess: () => {
      toast.success("Item marked as claimed");
      refetch();
      setClaimOpen(false);
      setGuestName("");
      setClaimNotes("");
    },
    onError: (err) => {
      toast.error(err.message || "Failed to claim item");
    },
  });

  const unclaimedCount = items.filter((i) => !i.isClaimed).length;

  function handleLogSubmit() {
    if (!itemName.trim()) {
      toast.error("Item name is required");
      return;
    }
    createMutation.mutate({
      itemName: itemName.trim(),
      description: description.trim() || undefined,
      foundLocation: foundLocation.trim() || undefined,
      foundBy: foundBy.trim() || undefined,
    });
  }

  function handleClaimSubmit() {
    if (!guestName.trim()) {
      toast.error("Guest name is required");
      return;
    }
    claimMutation.mutate({
      id: selectedItemId,
      guestName: guestName.trim(),
      claimNotes: claimNotes.trim() || undefined,
    });
  }

  function openClaimDialog(id: string) {
    setSelectedItemId(id);
    setGuestName("");
    setClaimNotes("");
    setClaimOpen(true);
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Package className="h-6 w-6 text-muted-foreground" />
          <h1 className="text-2xl font-semibold">Lost &amp; Found</h1>
          {unclaimedCount > 0 && (
            <Badge variant="destructive">{unclaimedCount} unclaimed</Badge>
          )}
        </div>
        <Button onClick={() => setLogOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Log New Item
        </Button>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Item Name</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Found Location</TableHead>
              <TableHead>Found By</TableHead>
              <TableHead>Found At</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Guest Name</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                  No lost and found items recorded.
                </TableCell>
              </TableRow>
            ) : (
              items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.itemName}</TableCell>
                  <TableCell className="max-w-[160px] truncate text-muted-foreground">
                    {item.description || "-"}
                  </TableCell>
                  <TableCell>{item.foundLocation || "-"}</TableCell>
                  <TableCell>{item.foundBy || "-"}</TableCell>
                  <TableCell>
                    {new Date(item.foundAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    {item.isClaimed ? (
                      <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
                        Claimed
                      </Badge>
                    ) : (
                      <Badge variant="secondary">Unclaimed</Badge>
                    )}
                  </TableCell>
                  <TableCell>{item.guestName || "-"}</TableCell>
                  <TableCell>
                    {!item.isClaimed && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openClaimDialog(item.id)}
                      >
                        <CheckCircle className="h-3.5 w-3.5 mr-1" />
                        Claim
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Log New Item Dialog */}
      <Dialog open={logOpen} onOpenChange={setLogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Log New Lost &amp; Found Item</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="itemName">Item Name *</Label>
              <Input
                id="itemName"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g. Blue umbrella"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional description"
                rows={3}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="foundLocation">Found Location</Label>
              <Input
                id="foundLocation"
                value={foundLocation}
                onChange={(e) => setFoundLocation(e.target.value)}
                placeholder="e.g. Pool area, Room 204"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="foundBy">Found By (Staff Name)</Label>
              <Input
                id="foundBy"
                value={foundBy}
                onChange={(e) => setFoundBy(e.target.value)}
                placeholder="Staff member who found it"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleLogSubmit} disabled={createMutation.isPending}>
              {createMutation.isPending ? "Logging..." : "Log Item"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Claim Dialog */}
      <Dialog open={claimOpen} onOpenChange={setClaimOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Mark Item as Claimed</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="guestName">Guest Name *</Label>
              <Input
                id="guestName"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Name of guest claiming the item"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="claimNotes">Claim Notes</Label>
              <Textarea
                id="claimNotes"
                value={claimNotes}
                onChange={(e) => setClaimNotes(e.target.value)}
                placeholder="Optional notes about the claim"
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setClaimOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleClaimSubmit} disabled={claimMutation.isPending}>
              {claimMutation.isPending ? "Saving..." : "Confirm Claim"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
