"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Plus, BedDouble, Users, Pencil, Trash2 } from "lucide-react";

const BED_TYPES = ["SINGLE","DOUBLE","QUEEN","KING","TWIN","BUNK","SOFA_BED"];

function RoomTypeDialog({
  roomType, amenities, onDone,
}: {
  roomType?: any;
  amenities: any[];
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: roomType?.name ?? "",
    code: roomType?.code ?? "",
    description: roomType?.description ?? "",
    bedType: roomType?.bedType ?? "DOUBLE",
    maxOccupancy: String(roomType?.maxOccupancy ?? 2),
    maxAdults: String(roomType?.maxAdults ?? 2),
    maxChildren: String(roomType?.maxChildren ?? 1),
    sizeSqm: String(roomType?.sizeSqm ?? ""),
    baseRate: String(roomType?.baseRate ?? ""),
    extraAdultRate: String(roomType?.extraAdultRate ?? 0),
    extraChildRate: String(roomType?.extraChildRate ?? 0),
    amenityIds: (roomType?.amenities?.map((a: any) => a.amenityId) ?? []) as string[],
  });

  const isEdit = !!roomType;
  const create = api.roomType.create.useMutation({
    onSuccess: () => { toast.success("Room type created"); setOpen(false); onDone(); },
    onError: (e) => toast.error(e.message),
  });
  const update = api.roomType.update.useMutation({
    onSuccess: () => { toast.success("Room type updated"); setOpen(false); onDone(); },
    onError: (e) => toast.error(e.message),
  });

  const toggleAmenity = (id: string) => {
    setForm((prev) => ({
      ...prev,
      amenityIds: prev.amenityIds.includes(id)
        ? prev.amenityIds.filter((a) => a !== id)
        : [...prev.amenityIds, id],
    }));
  };

  const handleSubmit = () => {
    const payload = {
      name: form.name,
      code: form.code || undefined,
      description: form.description || undefined,
      bedType: form.bedType as any,
      maxOccupancy: parseInt(form.maxOccupancy) || 2,
      maxAdults: parseInt(form.maxAdults) || 2,
      maxChildren: parseInt(form.maxChildren) || 0,
      sizeSqm: form.sizeSqm ? parseFloat(form.sizeSqm) : undefined,
      baseRate: parseFloat(form.baseRate) || 0,
      extraAdultRate: parseFloat(form.extraAdultRate) || 0,
      extraChildRate: parseFloat(form.extraChildRate) || 0,
      amenityIds: form.amenityIds,
      imageUrls: [],
    };
    if (isEdit) {
      update.mutate({ id: roomType.id, ...payload });
    } else {
      create.mutate(payload);
    }
  };

  const isPending = create.isPending || update.isPending;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {isEdit ? (
          <Button size="sm" variant="outline" className="h-7 text-xs gap-1">
            <Pencil className="h-3 w-3" /> Edit
          </Button>
        ) : (
          <Button className="bg-indigo-600 hover:bg-indigo-700 gap-2">
            <Plus className="h-4 w-4" /> New Room Type
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Room Type" : "Create Room Type"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Name *</label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Deluxe Ocean View" />
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Code</label>
              <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="e.g., DOV" />
            </div>
          </div>

          <div>
            <label className="text-xs text-slate-500 mb-1 block">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none h-20"
              placeholder="Spacious room with panoramic ocean views..."
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Bed Type</label>
              <select value={form.bedType} onChange={(e) => setForm({ ...form, bedType: e.target.value })}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                {BED_TYPES.map((b) => <option key={b} value={b}>{b.replace(/_/g, " ")}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Size (sq m)</label>
              <Input type="number" value={form.sizeSqm}
                onChange={(e) => setForm({ ...form, sizeSqm: e.target.value })}
                placeholder="35" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Max Occupancy</label>
              <Input type="number" min={1} value={form.maxOccupancy}
                onChange={(e) => setForm({ ...form, maxOccupancy: e.target.value })} />
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Max Adults</label>
              <Input type="number" min={1} value={form.maxAdults}
                onChange={(e) => setForm({ ...form, maxAdults: e.target.value })} />
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Max Children</label>
              <Input type="number" min={0} value={form.maxChildren}
                onChange={(e) => setForm({ ...form, maxChildren: e.target.value })} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Base Rate (₹) *</label>
              <Input type="number" value={form.baseRate}
                onChange={(e) => setForm({ ...form, baseRate: e.target.value })}
                placeholder="5000" />
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Extra Adult (₹)</label>
              <Input type="number" value={form.extraAdultRate}
                onChange={(e) => setForm({ ...form, extraAdultRate: e.target.value })} />
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Extra Child (₹)</label>
              <Input type="number" value={form.extraChildRate}
                onChange={(e) => setForm({ ...form, extraChildRate: e.target.value })} />
            </div>
          </div>

          {amenities.length > 0 && (
            <div>
              <label className="text-xs text-slate-500 mb-2 block">Amenities</label>
              <div className="flex flex-wrap gap-2">
                {amenities.map((a: any) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => toggleAmenity(a.id)}
                    className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                      form.amenityIds.includes(a.id)
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300"
                    }`}
                  >
                    {a.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <Button className="w-full bg-indigo-600 hover:bg-indigo-700"
            disabled={!form.name || !form.baseRate || isPending}
            onClick={handleSubmit}>
            {isPending ? "Saving..." : isEdit ? "Update Room Type" : "Create Room Type"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function RoomTypesSettingsPage() {
  const { data, refetch } = api.roomType.list.useQuery();
  const roomTypes = (data ?? []) as any[];
  const { data: amenitiesData } = api.settings.getAmenities.useQuery();
  const amenities = (amenitiesData ?? []) as any[];

  const deleteType = api.roomType.delete.useMutation({
    onSuccess: () => { toast.success("Room type deactivated"); void refetch(); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Room Types</h2>
          <p className="text-sm text-slate-500 mt-1">Define room categories, pricing, and amenity inclusions</p>
        </div>
        <RoomTypeDialog amenities={amenities} onDone={() => void refetch()} />
      </div>

      {roomTypes.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <BedDouble className="h-10 w-10 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 font-medium">No room types configured</p>
            <p className="text-slate-400 text-sm mt-1">Create your first room type to start adding rooms.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="rounded-xl border bg-white overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b">
              <tr>
                {["Room Type","Bed","Capacity","Base Rate","Rooms","Amenities",""].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {roomTypes.map((rt: any) => (
                <tr key={rt.id} className={`hover:bg-slate-50 ${!rt.isActive ? "opacity-40" : ""}`}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{rt.name}</p>
                    {rt.code && <p className="text-xs font-mono text-indigo-600">{rt.code}</p>}
                    {rt.description && (
                      <p className="text-xs text-slate-400 mt-0.5 max-w-[180px] truncate">{rt.description}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{rt.bedType?.replace(/_/g, " ")}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1 text-slate-500">
                      <Users className="h-3.5 w-3.5" />
                      <span>{rt.maxOccupancy}</span>
                    </div>
                    {rt.sizeSqm && <p className="text-xs text-slate-400">{rt.sizeSqm} m²</p>}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    ₹{Number(rt.baseRate ?? 0).toLocaleString("en-IN")}
                    {Number(rt.extraAdultRate) > 0 && (
                      <p className="text-xs text-slate-400 font-normal">
                        +₹{Number(rt.extraAdultRate).toLocaleString("en-IN")}/adult
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{rt._count?.rooms ?? 0} rooms</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1 max-w-[160px]">
                      {rt.amenities?.slice(0, 3).map((a: any) => (
                        <Badge key={a.amenityId} variant="secondary" className="text-[10px] px-1.5 py-0">
                          {a.amenity?.name}
                        </Badge>
                      ))}
                      {(rt.amenities?.length ?? 0) > 3 && (
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                          +{rt.amenities.length - 3}
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <RoomTypeDialog roomType={rt} amenities={amenities} onDone={() => void refetch()} />
                      {rt.isActive && (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button size="sm" variant="outline" className="h-7 text-xs text-red-600 border-red-200 hover:bg-red-50">
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Deactivate {rt.name}?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This room type will no longer be available for new reservations.
                                Existing reservations are unaffected.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction className="bg-red-600 hover:bg-red-700"
                                onClick={() => deleteType.mutate({ id: rt.id })}>
                                Deactivate
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
