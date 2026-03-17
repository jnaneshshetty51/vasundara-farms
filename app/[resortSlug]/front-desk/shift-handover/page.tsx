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
import { ArrowLeftRight, Plus, X } from "lucide-react";

const SHIFT_OPTIONS = [
  { value: "MORNING", label: "Morning" },
  { value: "AFTERNOON", label: "Afternoon" },
  { value: "NIGHT", label: "Night" },
];

const SHIFT_COLORS: Record<string, string> = {
  MORNING: "bg-yellow-100 text-yellow-800",
  AFTERNOON: "bg-blue-100 text-blue-800",
  NIGHT: "bg-indigo-100 text-indigo-800",
};

export default function ShiftHandoverPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();

  const [open, setOpen] = useState(false);
  const [shift, setShift] = useState("");
  const [notes, setNotes] = useState("");
  const [cashFloat, setCashFloat] = useState("");
  const [pendingItems, setPendingItems] = useState<string[]>([]);
  const [pendingInput, setPendingInput] = useState("");

  const { data: handovers = [], refetch } =
    api.frontDesk.getShiftHandovers.useQuery({ limit: 20 });

  const createMutation = api.frontDesk.createShiftHandover.useMutation({
    onSuccess: () => {
      toast.success("Shift handover recorded");
      refetch();
      setOpen(false);
      resetForm();
    },
    onError: (err) => {
      toast.error(err.message || "Failed to record handover");
    },
  });

  function resetForm() {
    setShift("");
    setNotes("");
    setCashFloat("");
    setPendingItems([]);
    setPendingInput("");
  }

  function addPendingItem() {
    const trimmed = pendingInput.trim();
    if (!trimmed) return;
    setPendingItems((prev) => [...prev, trimmed]);
    setPendingInput("");
  }

  function removePendingItem(index: number) {
    setPendingItems((prev) => prev.filter((_, i) => i !== index));
  }

  function handleSubmit() {
    if (!shift) {
      toast.error("Please select a shift");
      return;
    }
    createMutation.mutate({
      shift: shift as "MORNING" | "AFTERNOON" | "NIGHT",
      notes: notes.trim() || undefined,
      cashFloat: cashFloat ? Number(cashFloat) : undefined,
      pendingItems: pendingItems.length > 0 ? pendingItems : undefined,
    });
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ArrowLeftRight className="h-6 w-6 text-muted-foreground" />
          <h1 className="text-2xl font-semibold">Shift Handover</h1>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          New Handover
        </Button>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Shift</TableHead>
              <TableHead>Staff</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Cash Float</TableHead>
              <TableHead>Pending Items</TableHead>
              <TableHead>Notes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {handovers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                  No shift handovers recorded yet.
                </TableCell>
              </TableRow>
            ) : (
              handovers.map((h) => {
                const staffName = h.staff?.user
                  ? `${h.staff.user.firstName} ${h.staff.user.lastName}`
                  : "-";
                const pendingCount = Array.isArray(h.pendingItems)
                  ? h.pendingItems.length
                  : 0;
                return (
                  <TableRow key={h.id}>
                    <TableCell>
                      <Badge
                        className={
                          SHIFT_COLORS[h.shift] ||
                          "bg-gray-100 text-gray-800"
                        }
                      >
                        {h.shift}
                      </Badge>
                    </TableCell>
                    <TableCell>{staffName}</TableCell>
                    <TableCell>
                      {new Date(h.date).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      {h.cashFloat != null
                        ? `₹${Number(h.cashFloat).toFixed(2)}`
                        : "-"}
                    </TableCell>
                    <TableCell>
                      {pendingCount > 0 ? (
                        <Badge variant="secondary">{pendingCount} items</Badge>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate text-muted-foreground">
                      {h.notes || "-"}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New Shift Handover</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Shift *</Label>
              <Select value={shift} onValueChange={setShift}>
                <SelectTrigger>
                  <SelectValue placeholder="Select shift" />
                </SelectTrigger>
                <SelectContent>
                  {SHIFT_OPTIONS.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="notes">Summary / Notes</Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Handover summary..."
                rows={3}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cashFloat">Cash Float (₹)</Label>
              <Input
                id="cashFloat"
                type="number"
                min={0}
                value={cashFloat}
                onChange={(e) => setCashFloat(e.target.value)}
                placeholder="0.00"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Pending Items</Label>
              <div className="flex gap-2">
                <Input
                  value={pendingInput}
                  onChange={(e) => setPendingInput(e.target.value)}
                  placeholder="Add a pending item..."
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addPendingItem();
                    }
                  }}
                />
                <Button type="button" variant="outline" onClick={addPendingItem}>
                  Add
                </Button>
              </div>
              {pendingItems.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {pendingItems.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-center justify-between rounded bg-muted px-3 py-1.5 text-sm"
                    >
                      <span>{item}</span>
                      <button
                        type="button"
                        onClick={() => removePendingItem(idx)}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setOpen(false); resetForm(); }}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={createMutation.isPending}>
              {createMutation.isPending ? "Saving..." : "Record Handover"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
