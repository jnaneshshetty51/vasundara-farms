"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Plus, Pencil, Trash2, UtensilsCrossed, Wine, Coffee, Phone, Building2 } from "lucide-react";
import { toast } from "sonner";

type OutletType = "RESTAURANT" | "BAR" | "POOL_BAR" | "ROOM_SERVICE" | "BANQUET" | "CAFE" | "SPA_CAFE";

const OUTLET_TYPE_LABELS: Record<OutletType, string> = {
  RESTAURANT: "Restaurant",
  BAR: "Bar",
  POOL_BAR: "Pool Bar",
  ROOM_SERVICE: "Room Service",
  BANQUET: "Banquet",
  CAFE: "Café",
  SPA_CAFE: "Spa Café",
};

const OUTLET_ICONS: Record<OutletType, React.ReactNode> = {
  RESTAURANT: <UtensilsCrossed className="h-5 w-5" />,
  BAR: <Wine className="h-5 w-5" />,
  POOL_BAR: <Wine className="h-5 w-5" />,
  ROOM_SERVICE: <Phone className="h-5 w-5" />,
  BANQUET: <Building2 className="h-5 w-5" />,
  CAFE: <Coffee className="h-5 w-5" />,
  SPA_CAFE: <Coffee className="h-5 w-5" />,
};

const DEFAULT_FORM = {
  name: "",
  slug: "",
  type: "RESTAURANT" as OutletType,
  description: "",
  openTime: "",
  closeTime: "",
  capacity: "",
};

function slugify(s: string) {
  return s.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

export default function OutletsPage() {
  const [open, setOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({ ...DEFAULT_FORM });

  const utils = api.useUtils();
  const { data: outlets = [], isLoading } = api.settings.getOutlets.useQuery();

  const create = api.settings.createOutlet.useMutation({
    onSuccess: () => {
      utils.settings.getOutlets.invalidate();
      setOpen(false);
      setForm({ ...DEFAULT_FORM });
      toast.success("Outlet created");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const update = api.settings.updateOutlet.useMutation({
    onSuccess: () => {
      utils.settings.getOutlets.invalidate();
      setOpen(false);
      setEditing(null);
      toast.success("Outlet updated");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const toggle = api.settings.toggleOutlet.useMutation({
    onSuccess: () => utils.settings.getOutlets.invalidate(),
    onError: (e: any) => toast.error(e.message),
  });

  const remove = api.settings.deleteOutlet.useMutation({
    onSuccess: () => {
      utils.settings.getOutlets.invalidate();
      setDeleteId(null);
      toast.success("Outlet deleted");
    },
    onError: (e: any) => toast.error(e.message),
  });

  function openEdit(outlet: any) {
    setEditing(outlet.id);
    setForm({
      name: outlet.name,
      slug: outlet.slug,
      type: outlet.type,
      description: outlet.description ?? "",
      openTime: outlet.openTime ?? "",
      closeTime: outlet.closeTime ?? "",
      capacity: outlet.capacity?.toString() ?? "",
    });
    setOpen(true);
  }

  function openNew() {
    setEditing(null);
    setForm({ ...DEFAULT_FORM });
    setOpen(true);
  }

  function handleSubmit() {
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      openTime: form.openTime || undefined,
      closeTime: form.closeTime || undefined,
      capacity: form.capacity ? parseInt(form.capacity) : undefined,
    };
    if (editing) {
      update.mutate({ id: editing, ...payload });
    } else {
      create.mutate({ ...payload, slug: form.slug, type: form.type });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">F&B Outlets</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage food & beverage outlets, restaurants, and bars
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4 mr-2" />
          New Outlet
        </Button>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-slate-400">Loading…</div>
      ) : outlets.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <UtensilsCrossed className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="text-lg font-medium">No outlets configured</p>
          <p className="text-sm mt-1">Create your first F&B outlet to start taking orders</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {outlets.map((outlet: any) => (
            <div
              key={outlet.id}
              className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    {OUTLET_ICONS[outlet.type as OutletType] ?? <UtensilsCrossed className="h-5 w-5" />}
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{outlet.name}</h3>
                    <Badge variant="secondary" className="text-xs mt-0.5">
                      {OUTLET_TYPE_LABELS[outlet.type as OutletType] ?? outlet.type}
                    </Badge>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={outlet.isActive}
                    onCheckedChange={() => toggle.mutate({ id: outlet.id })}
                  />
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(outlet)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-red-400 hover:text-red-600"
                    onClick={() => setDeleteId(outlet.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {outlet.description && (
                <p className="text-sm text-slate-500">{outlet.description}</p>
              )}

              <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                {outlet.openTime && outlet.closeTime && (
                  <span>🕐 {outlet.openTime} – {outlet.closeTime}</span>
                )}
                {outlet.capacity && (
                  <span>👥 {outlet.capacity} capacity</span>
                )}
                <span className="text-slate-400">/{outlet.slug}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditing(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Outlet" : "New Outlet"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Name *</Label>
              <Input
                placeholder="e.g. The Grand Restaurant"
                value={form.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setForm((f) => ({ ...f, name, slug: editing ? f.slug : slugify(name) }));
                }}
              />
            </div>
            {!editing && (
              <>
                <div className="space-y-2">
                  <Label>URL Slug *</Label>
                  <Input
                    placeholder="e.g. grand-restaurant"
                    value={form.slug}
                    onChange={(e) => setForm((f) => ({ ...f, slug: slugify(e.target.value) }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Type *</Label>
                  <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v as OutletType }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(OUTLET_TYPE_LABELS).map(([v, l]) => (
                        <SelectItem key={v} value={v}>{l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
            <div className="space-y-2">
              <Label>Description</Label>
              <Input
                placeholder="Brief description"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Opens At</Label>
                <Input
                  type="time"
                  value={form.openTime}
                  onChange={(e) => setForm((f) => ({ ...f, openTime: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Closes At</Label>
                <Input
                  type="time"
                  value={form.closeTime}
                  onChange={(e) => setForm((f) => ({ ...f, closeTime: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Seating Capacity</Label>
              <Input
                type="number"
                min={1}
                placeholder="e.g. 80"
                value={form.capacity}
                onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              disabled={!form.name.trim() || (!editing && !form.slug.trim()) || create.isPending || update.isPending}
              onClick={handleSubmit}
            >
              {create.isPending || update.isPending ? "Saving…" : editing ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Outlet?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the outlet. This cannot be undone if the outlet has no orders.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={() => deleteId && remove.mutate({ id: deleteId })}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
