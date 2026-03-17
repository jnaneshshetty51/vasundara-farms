"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Plus, Clock, IndianRupee, Sparkles } from "lucide-react";
import { toast } from "sonner";

const CATEGORY_COLORS: Record<string, string> = {
  "Massage": "bg-violet-100 text-violet-700",
  "Facial": "bg-pink-100 text-pink-700",
  "Body Treatment": "bg-amber-100 text-amber-700",
  "Ayurveda": "bg-emerald-100 text-emerald-700",
  "Wellness": "bg-cyan-100 text-cyan-700",
  "General": "bg-slate-100 text-slate-600",
};

function getCategoryColor(cat: string) {
  return CATEGORY_COLORS[cat] ?? "bg-indigo-100 text-indigo-700";
}

export default function SpaMenuPage() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    category: "",
    durationMin: "",
    price: "",
  });

  const utils = api.useUtils();
  const { data: services = [], isLoading } = api.spa.getServices.useQuery();

  const create = api.spa.upsertService.useMutation({
    onSuccess: () => {
      utils.spa.getServices.invalidate();
      setOpen(false);
      setForm({ name: "", description: "", category: "", durationMin: "", price: "" });
      toast.success("Service added");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const handleSubmit = () => {
    if (!form.name || !form.category || !form.durationMin || !form.price) {
      toast.error("All fields are required");
      return;
    }
    create.mutate({
      name: form.name,
      description: form.description || undefined,
      category: form.category,
      durationMin: Number(form.durationMin),
      price: Number(form.price),
    });
  };

  // Group by category
  const grouped = (services as any[]).reduce((acc: Record<string, any[]>, s: any) => {
    const cat = s.category || "General";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(s);
    return acc;
  }, {});

  if (isLoading) return <div className="text-center py-16 text-slate-400">Loading…</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Spa Menu</h1>
          <p className="text-sm text-slate-500 mt-1">Services & treatments offered</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" /> Add Service
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>New Spa Service</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-2">
              <div className="space-y-1">
                <Label className="text-xs">Service Name *</Label>
                <Input
                  placeholder="e.g. Swedish Massage"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Category *</Label>
                <Input
                  placeholder="e.g. Massage, Facial, Ayurveda"
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Description</Label>
                <Textarea
                  placeholder="Brief description of the treatment…"
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  rows={2}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label className="text-xs">Duration (minutes) *</Label>
                  <Input
                    type="number"
                    min={15}
                    step={15}
                    placeholder="60"
                    value={form.durationMin}
                    onChange={(e) => setForm((f) => ({ ...f, durationMin: e.target.value }))}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Price (₹) *</Label>
                  <Input
                    type="number"
                    min={0}
                    placeholder="2500"
                    value={form.price}
                    onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                  />
                </div>
              </div>
              <Button
                className="w-full"
                onClick={handleSubmit}
                disabled={create.isPending}
              >
                {create.isPending ? "Adding…" : "Add Service"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {Object.keys(grouped).length === 0 ? (
        <div className="text-center py-20 text-slate-400">
          <Sparkles className="mx-auto h-10 w-10 mb-3 text-slate-300" />
          <p className="text-sm font-medium">No services yet</p>
          <p className="text-xs mt-1">Add your first spa service to get started</p>
        </div>
      ) : (
        Object.entries(grouped).map(([cat, items]) => (
          <div key={cat}>
            <div className="flex items-center gap-2 mb-3">
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${getCategoryColor(cat)}`}>
                {cat}
              </span>
              <span className="text-xs text-slate-400">{(items as any[]).length} service{(items as any[]).length !== 1 ? "s" : ""}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
              {(items as any[]).map((svc: any) => (
                <div key={svc.id} className="bg-white rounded-xl border border-slate-200 p-5 hover:shadow-sm transition-shadow">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800 truncate">{svc.name}</p>
                      {svc.description && (
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2">{svc.description}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-1 text-slate-500">
                      <Clock className="h-3.5 w-3.5" />
                      <span className="text-xs">{svc.durationMin} min</span>
                    </div>
                    <div className="flex items-center gap-0.5 font-semibold text-indigo-600">
                      <IndianRupee className="h-3.5 w-3.5" />
                      {Number(svc.price).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
