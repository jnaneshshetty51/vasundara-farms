"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import { Search, Plus, PackageSearch, CheckCircle2, Archive, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { format } from "date-fns";

const STATUS_CONFIG = {
  active:    { label: "Unclaimed", color: "bg-amber-100 text-amber-700", icon: Clock },
  claimed:   { label: "Claimed",   color: "bg-green-100 text-green-700", icon: CheckCircle2 },
  disposed:  { label: "Disposed",  color: "bg-slate-100 text-slate-600", icon: Archive },
};

function getItemStatus(item: any) {
  if (item.disposedAt) return "disposed";
  if (item.isClaimed)  return "claimed";
  return "active";
}

export default function LostFoundPage() {
  const utils = api.useUtils();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "claimed">("all");
  const [addOpen, setAddOpen] = useState(false);
  const [claimDialog, setClaimDialog] = useState<any | null>(null);

  const [form, setForm] = useState({
    itemName: "", description: "", foundLocation: "", foundBy: "", guestName: "",
    foundAt: new Date().toISOString().slice(0, 10),
  });
  const [claimForm, setClaimForm] = useState({ claimedBy: "", claimNotes: "" });

  const { data: items = [], isLoading } = api.housekeeping.getLostFound.useQuery(
    { claimed: filter === "all" ? undefined : filter === "claimed" },
    { refetchOnWindowFocus: false }
  );

  const create = api.housekeeping.createLostFound.useMutation({
    onSuccess: () => {
      utils.housekeeping.getLostFound.invalidate();
      toast.success("Item logged");
      setAddOpen(false);
      setForm({ itemName: "", description: "", foundLocation: "", foundBy: "", guestName: "", foundAt: new Date().toISOString().slice(0, 10) });
    },
    onError: (e) => toast.error(e.message),
  });

  const claim = api.housekeeping.claimLostFound.useMutation({
    onSuccess: () => {
      utils.housekeeping.getLostFound.invalidate();
      toast.success("Item marked as claimed");
      setClaimDialog(null);
    },
    onError: (e) => toast.error(e.message),
  });

  const dispose = api.housekeeping.disposeLostFound.useMutation({
    onSuccess: () => { utils.housekeeping.getLostFound.invalidate(); toast.success("Item disposed"); },
    onError: (e) => toast.error(e.message),
  });

  const filtered = (items as any[]).filter((item) => {
    const matchSearch = !search ||
      item.itemName.toLowerCase().includes(search.toLowerCase()) ||
      (item.guestName ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (item.foundLocation ?? "").toLowerCase().includes(search.toLowerCase());
    const status = getItemStatus(item);
    const matchFilter = filter === "all" || status === filter;
    return matchSearch && matchFilter;
  });

  const counts = {
    all: (items as any[]).length,
    active: (items as any[]).filter((i) => getItemStatus(i) === "active").length,
    claimed: (items as any[]).filter((i) => getItemStatus(i) === "claimed").length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <PackageSearch className="h-6 w-6 text-indigo-600" /> Lost & Found
          </h1>
          <p className="text-sm text-slate-500 mt-1">Log, track and return guest belongings</p>
        </div>
        <Button className="gap-2" onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" /> Log Item
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {(["all", "active", "claimed"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-all
              ${filter === f ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}`}
          >
            {f === "all" ? "All" : f === "active" ? "Unclaimed" : "Claimed"}
            <span className="ml-1.5 opacity-70">({counts[f]})</span>
          </button>
        ))}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input placeholder="Search items…" className="pl-9 h-9" value={search}
            onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      {/* List */}
      {isLoading ? (
        <div className="space-y-3">{[1,2,3,4].map((i) => <div key={i} className="h-20 bg-slate-100 rounded-xl animate-pulse" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <PackageSearch className="h-12 w-12 mx-auto mb-3 text-slate-300" />
          <p className="font-medium">No items found</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {filtered.map((item: any) => {
            const status = getItemStatus(item);
            const cfg = STATUS_CONFIG[status as keyof typeof STATUS_CONFIG];
            const Icon = cfg.icon;
            return (
              <div key={item.id} className="flex items-center gap-4 px-5 py-4">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${cfg.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-slate-900">{item.itemName}</p>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${cfg.color}`}>{cfg.label}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    Found: {item.foundLocation ?? "Unknown location"} · {format(new Date(item.foundAt), "dd MMM yyyy")}
                    {item.guestName && ` · Guest: ${item.guestName}`}
                  </p>
                  {item.description && (
                    <p className="text-xs text-slate-400 truncate mt-0.5">{item.description}</p>
                  )}
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  {status === "active" && (
                    <>
                      <Button size="sm" variant="outline"
                        onClick={() => { setClaimDialog(item); setClaimForm({ claimedBy: item.guestName ?? "", claimNotes: "" }); }}>
                        Mark Claimed
                      </Button>
                      <Button size="sm" variant="ghost" className="text-slate-400"
                        onClick={() => dispose.mutate({ id: item.id })}
                        disabled={dispose.isPending}>
                        Dispose
                      </Button>
                    </>
                  )}
                  {status === "claimed" && (
                    <p className="text-xs text-slate-400">Claimed by {item.claimedBy} · {item.claimedAt ? format(new Date(item.claimedAt), "dd MMM") : ""}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Item Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Log Lost & Found Item</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Item Name *</Label>
              <Input placeholder="e.g. Blue iPhone 14" value={form.itemName}
                onChange={(e) => setForm((f) => ({ ...f, itemName: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Found Location</Label>
                <Input placeholder="e.g. Room 202" value={form.foundLocation}
                  onChange={(e) => setForm((f) => ({ ...f, foundLocation: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Found Date</Label>
                <Input type="date" value={form.foundAt}
                  onChange={(e) => setForm((f) => ({ ...f, foundAt: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Found By (Staff)</Label>
                <Input placeholder="Staff name" value={form.foundBy}
                  onChange={(e) => setForm((f) => ({ ...f, foundBy: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Guest Name</Label>
                <Input placeholder="If known" value={form.guestName}
                  onChange={(e) => setForm((f) => ({ ...f, guestName: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Description</Label>
              <Textarea placeholder="Describe the item…" rows={2} value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button
              disabled={!form.itemName.trim() || create.isPending}
              onClick={() => create.mutate({
                itemName: form.itemName,
                description: form.description || undefined,
                foundLocation: form.foundLocation || undefined,
                foundBy: form.foundBy || undefined,
                guestName: form.guestName || undefined,
                foundAt: new Date(form.foundAt),
              })}
            >
              {create.isPending ? "Saving…" : "Log Item"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Claim Dialog */}
      <Dialog open={!!claimDialog} onOpenChange={(o) => !o && setClaimDialog(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Mark as Claimed</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Claimed By *</Label>
              <Input placeholder="Guest name" value={claimForm.claimedBy}
                onChange={(e) => setClaimForm((f) => ({ ...f, claimedBy: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Notes</Label>
              <Textarea placeholder="Verification method, ID shown, etc." rows={2} value={claimForm.claimNotes}
                onChange={(e) => setClaimForm((f) => ({ ...f, claimNotes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setClaimDialog(null)}>Cancel</Button>
            <Button
              disabled={!claimForm.claimedBy.trim() || claim.isPending}
              onClick={() => claimDialog && claim.mutate({
                id: claimDialog.id,
                claimedBy: claimForm.claimedBy,
                claimNotes: claimForm.claimNotes || undefined,
              })}
            >
              {claim.isPending ? "Saving…" : "Confirm Claim"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
