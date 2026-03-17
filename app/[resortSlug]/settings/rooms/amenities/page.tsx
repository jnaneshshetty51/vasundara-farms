"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import { Label } from "@/components/ui/label";
import { Plus, Trash2, Star, Search } from "lucide-react";
import { toast } from "sonner";

export default function AmenitiesPage() {
  const [open, setOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({ name: "", icon: "" });

  const utils = api.useUtils();
  const { data: amenities = [], isLoading } = api.settings.getAmenities.useQuery();

  const create = api.settings.createAmenity.useMutation({
    onSuccess: () => {
      utils.settings.getAmenities.invalidate();
      setOpen(false);
      setForm({ name: "", icon: "" });
      toast.success("Amenity created");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const remove = api.settings.deleteAmenity.useMutation({
    onSuccess: () => {
      utils.settings.getAmenities.invalidate();
      setDeleteId(null);
      toast.success("Amenity deleted");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const filtered = amenities.filter((a: any) =>
    a.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Amenities</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage room amenities that can be assigned to room types
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Add Amenity
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input
          placeholder="Search amenities…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-slate-400">Loading…</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((amenity: any) => (
            <div
              key={amenity.id}
              className="flex items-center justify-between p-4 bg-white rounded-xl border border-slate-200 hover:shadow-sm transition"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-indigo-50 flex items-center justify-center text-lg">
                  {amenity.icon ?? <Star className="h-4 w-4 text-indigo-400" />}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">{amenity.name}</p>
                  <p className="text-xs text-slate-400">
                    {(amenity as any)._count?.roomTypeLinks ?? 0} room type
                    {((amenity as any)._count?.roomTypeLinks ?? 0) !== 1 ? "s" : ""}
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-slate-400 hover:text-red-500"
                onClick={() => setDeleteId(amenity.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
          {filtered.length === 0 && !isLoading && (
            <div className="col-span-full text-center py-12 text-slate-400">
              {search ? "No amenities match your search." : "No amenities yet. Create your first one."}
            </div>
          )}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Amenity</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                placeholder="e.g. WiFi, Sea View, Air Conditioning"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="icon">Icon / Emoji</Label>
              <Input
                id="icon"
                placeholder="e.g. 📶 🌊 ❄️"
                value={form.icon}
                onChange={(e) => setForm((f) => ({ ...f, icon: e.target.value }))}
              />
              <p className="text-xs text-slate-500">Optional emoji or symbol to represent this amenity</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!form.name.trim() || create.isPending}
              onClick={() => create.mutate({ name: form.name.trim(), icon: form.icon.trim() || undefined })}
            >
              {create.isPending ? "Creating…" : "Create Amenity"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Amenity?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the amenity and unlink it from all room types. This action cannot be undone.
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
