"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import {
  MapPin, Plus, Star, Globe, Phone, Tag, Edit2, Trash2,
  Utensils, Waves, ShoppingBag, Car, Camera, Dumbbell, Moon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";

const CATEGORIES = [
  { key: "DINING",       label: "Dining",          icon: Utensils },
  { key: "ACTIVITY",     label: "Activities",       icon: Waves    },
  { key: "SHOPPING",     label: "Shopping",         icon: ShoppingBag },
  { key: "TRANSPORT",    label: "Transport",        icon: Car      },
  { key: "SIGHTSEEING",  label: "Sightseeing",      icon: Camera   },
  { key: "WELLNESS",     label: "Wellness",         icon: Dumbbell },
  { key: "NIGHTLIFE",    label: "Nightlife",        icon: Moon     },
  { key: "OTHER",        label: "Other",            icon: MapPin   },
];

const PRICE_RANGES = ["$", "$$", "$$$", "$$$$"];

const emptyForm = {
  category: "DINING", name: "", description: "", address: "",
  distance: "", website: "", phone: "", imageUrl: "",
  rating: "", priceRange: "", tags: "", sortOrder: "0", isActive: true,
};

export default function ConciergeTipsPage() {
  const utils = api.useUtils();
  const [catFilter, setCatFilter] = useState("ALL");
  const [open, setOpen] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [form, setForm] = useState(emptyForm);

  const { data: recs = [], isLoading } = api.loyalty.getRecommendations.useQuery({
    category: catFilter !== "ALL" ? catFilter : undefined,
    includeInactive: true,
  });

  const upsert = api.loyalty.upsertRecommendation.useMutation({
    onSuccess: () => {
      utils.loyalty.getRecommendations.invalidate();
      toast.success("Recommendation saved");
      setOpen(false);
      setEditItem(null);
      setForm(emptyForm);
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteRec = api.loyalty.deleteRecommendation.useMutation({
    onSuccess: () => { utils.loyalty.getRecommendations.invalidate(); toast.success("Removed"); },
    onError:   (e) => toast.error(e.message),
  });

  const openAdd = () => { setEditItem(null); setForm(emptyForm); setOpen(true); };
  const openEdit = (r: any) => {
    setEditItem(r);
    setForm({
      category: r.category, name: r.name, description: r.description ?? "",
      address: r.address ?? "", distance: r.distance ?? "",
      website: r.website ?? "", phone: r.phone ?? "", imageUrl: r.imageUrl ?? "",
      rating: r.rating ? String(r.rating) : "", priceRange: r.priceRange ?? "",
      tags: (r.tags ?? []).join(", "), sortOrder: String(r.sortOrder ?? 0), isActive: r.isActive,
    });
    setOpen(true);
  };

  const filtered = (recs as any[]).filter((r: any) => catFilter === "ALL" || r.category === catFilter);

  const grouped: Record<string, any[]> = {};
  filtered.forEach((r: any) => {
    if (!grouped[r.category]) grouped[r.category] = [];
    grouped[r.category]!.push(r);
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <MapPin className="h-6 w-6 text-indigo-600" /> Concierge Recommendations
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Curated local tips shown to guests in the digital guest portal
          </p>
        </div>
        <Button className="gap-2 h-9" onClick={openAdd}>
          <Plus className="h-4 w-4" /> Add Recommendation
        </Button>
      </div>

      {/* Category filter */}
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => setCatFilter("ALL")}
          className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-all ${
            catFilter === "ALL" ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-600 border-slate-200"
          }`}
        >
          All
        </button>
        {CATEGORIES.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setCatFilter(key)}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-medium border transition-all ${
              catFilter === key ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-600 border-slate-200"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Grid of recommendations */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1,2,3,4,5,6].map((i) => <div key={i} className="h-40 bg-slate-100 rounded-xl animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <MapPin className="h-12 w-12 mx-auto mb-3 text-slate-300" />
          <p className="font-medium">No recommendations yet</p>
          <p className="text-sm mt-1">Add local restaurants, activities and tips for your guests</p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([cat, items]) => {
            const catCfg = CATEGORIES.find((c) => c.key === cat);
            const CatIcon = catCfg?.icon ?? MapPin;
            return (
              <div key={cat}>
                <h3 className="font-semibold text-slate-700 flex items-center gap-2 mb-3">
                  <CatIcon className="h-4 w-4 text-indigo-600" />
                  {catCfg?.label ?? cat}
                  <span className="text-xs text-slate-400 font-normal">({items.length})</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {items.map((r: any) => (
                    <div key={r.id}
                      className={`bg-white rounded-xl border p-4 space-y-2 ${r.isActive ? "border-slate-200" : "border-slate-100 opacity-60"}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-slate-900 truncate">{r.name}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            {r.rating && (
                              <span className="flex items-center gap-0.5 text-xs text-amber-600 font-semibold">
                                <Star className="h-3 w-3 fill-current" /> {Number(r.rating).toFixed(1)}
                              </span>
                            )}
                            {r.priceRange && (
                              <span className="text-xs text-slate-500 font-medium">{r.priceRange}</span>
                            )}
                            {r.distance && (
                              <span className="text-xs text-slate-400">{r.distance}</span>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-1 flex-shrink-0">
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0"
                            onClick={() => openEdit(r)}>
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-red-400"
                            onClick={() => deleteRec.mutate({ id: r.id })}
                            disabled={deleteRec.isPending}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                      {r.description && (
                        <p className="text-xs text-slate-500 line-clamp-2">{r.description}</p>
                      )}
                      {r.address && (
                        <p className="text-xs text-slate-400 flex items-center gap-1">
                          <MapPin className="h-3 w-3" /> {r.address}
                        </p>
                      )}
                      {(r.tags ?? []).length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {(r.tags as string[]).map((t) => (
                            <span key={t} className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">{t}</span>
                          ))}
                        </div>
                      )}
                      <div className="flex gap-2 pt-1">
                        {r.website && (
                          <a href={r.website} target="_blank" rel="noopener noreferrer"
                            className="text-xs text-indigo-600 flex items-center gap-1 hover:underline">
                            <Globe className="h-3 w-3" /> Website
                          </a>
                        )}
                        {r.phone && (
                          <a href={`tel:${r.phone}`}
                            className="text-xs text-indigo-600 flex items-center gap-1 hover:underline">
                            <Phone className="h-3 w-3" /> Call
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editItem ? "Edit" : "Add"} Recommendation</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Category</Label>
                <Select value={form.category} onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map(({ key, label }) => (
                      <SelectItem key={key} value={key}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Name *</Label>
                <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Description</Label>
              <Textarea rows={2} value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Address</Label>
                <Input value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Distance (e.g. 2 km)</Label>
                <Input value={form.distance} onChange={(e) => setForm((f) => ({ ...f, distance: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Rating (0-5)</Label>
                <Input type="number" min={0} max={5} step={0.1} value={form.rating}
                  onChange={(e) => setForm((f) => ({ ...f, rating: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Price Range</Label>
                <Select value={form.priceRange} onValueChange={(v) => setForm((f) => ({ ...f, priceRange: v }))}>
                  <SelectTrigger className="h-9"><SelectValue placeholder="–" /></SelectTrigger>
                  <SelectContent>
                    {PRICE_RANGES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Sort Order</Label>
                <Input type="number" min={0} value={form.sortOrder}
                  onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Website URL</Label>
                <Input placeholder="https://..." value={form.website}
                  onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Phone</Label>
                <Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Tags (comma-separated)</Label>
              <Input placeholder="beachfront, family-friendly, halal" value={form.tags}
                onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              disabled={!form.name.trim() || upsert.isPending}
              onClick={() => upsert.mutate({
                id: editItem?.id,
                category: form.category,
                name: form.name,
                description: form.description || undefined,
                address: form.address || undefined,
                distance: form.distance || undefined,
                website: form.website || undefined,
                phone: form.phone || undefined,
                rating: form.rating ? parseFloat(form.rating) : undefined,
                priceRange: form.priceRange || undefined,
                tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
                sortOrder: parseInt(form.sortOrder) || 0,
                isActive: form.isActive,
              })}
            >
              {upsert.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
