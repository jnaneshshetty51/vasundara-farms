"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Building2, Plus, Layers, Trash2, ChevronDown, ChevronRight } from "lucide-react";

function BuildingDialog({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", code: "" });

  const create = api.settings.createBuilding.useMutation({
    onSuccess: () => { toast.success("Building created"); setOpen(false); setForm({ name: "", code: "" }); onDone(); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-indigo-600 hover:bg-indigo-700 gap-2">
          <Plus className="h-4 w-4" /> Add Building
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Add Building</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Name *</label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Main Block" />
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Code (optional)</label>
            <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })}
              placeholder="e.g., MB" />
          </div>
          <Button className="w-full bg-indigo-600 hover:bg-indigo-700"
            disabled={!form.name || create.isPending}
            onClick={() => create.mutate({ name: form.name, code: form.code || undefined })}>
            {create.isPending ? "Creating..." : "Create Building"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AddFloorDialog({ buildingId, onDone }: { buildingId: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ number: "", name: "" });

  const addFloor = api.settings.addFloor.useMutation({
    onSuccess: () => { toast.success("Floor added"); setOpen(false); setForm({ number: "", name: "" }); onDone(); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="h-7 text-xs gap-1">
          <Plus className="h-3 w-3" /> Add Floor
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xs">
        <DialogHeader><DialogTitle>Add Floor</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Floor Number *</label>
            <Input type="number" min={0} value={form.number}
              onChange={(e) => setForm({ ...form, number: e.target.value })}
              placeholder="e.g., 1" />
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Label (optional)</label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Ground Floor" />
          </div>
          <Button className="w-full bg-indigo-600 hover:bg-indigo-700"
            disabled={!form.number || addFloor.isPending}
            onClick={() => addFloor.mutate({
              buildingId,
              number: parseInt(form.number),
              name: form.name || undefined,
            })}>
            {addFloor.isPending ? "Adding..." : "Add Floor"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function BuildingCard({ building, onRefetch }: { building: any; onRefetch: () => void }) {
  const [expanded, setExpanded] = useState(true);

  const deleteBuilding = api.settings.deleteBuilding.useMutation({
    onSuccess: () => { toast.success("Building deleted"); onRefetch(); },
    onError: (e) => toast.error(e.message),
  });

  const deleteFloor = api.settings.deleteFloor.useMutation({
    onSuccess: () => { toast.success("Floor removed"); onRefetch(); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Card>
      <CardContent className="p-0">
        {/* Building header */}
        <div className="flex items-center justify-between px-4 py-3 border-b bg-slate-50 rounded-t-xl">
          <button
            className="flex items-center gap-2 flex-1 text-left"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
            <Building2 className="h-4 w-4 text-indigo-500" />
            <span className="font-semibold text-slate-900">{building.name}</span>
            {building.code && (
              <span className="text-xs font-mono bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded">
                {building.code}
              </span>
            )}
            <span className="text-xs text-slate-400 ml-1">
              {building._count?.rooms ?? 0} rooms · {building.floors?.length ?? 0} floors
            </span>
          </button>
          <div className="flex gap-2">
            <AddFloorDialog buildingId={building.id} onDone={onRefetch} />
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="sm" variant="outline" className="h-7 text-xs text-red-600 border-red-200 hover:bg-red-50">
                  <Trash2 className="h-3 w-3" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete {building.name}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete the building and all its floor definitions.
                    Rooms assigned to this building must be reassigned first.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction className="bg-red-600 hover:bg-red-700"
                    onClick={() => deleteBuilding.mutate({ id: building.id })}>
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        {/* Floors */}
        {expanded && (
          <div>
            {building.floors?.length === 0 ? (
              <div className="px-6 py-6 text-center text-sm text-slate-400">
                No floors added yet. Use &ldquo;Add Floor&rdquo; to define the floor structure.
              </div>
            ) : (
              <div className="divide-y">
                {building.floors.map((floor: any) => (
                  <div key={floor.id} className="flex items-center justify-between px-6 py-2.5 hover:bg-slate-50">
                    <div className="flex items-center gap-3">
                      <Layers className="h-3.5 w-3.5 text-slate-400" />
                      <span className="text-sm text-slate-700">
                        Floor {floor.number}
                        {floor.name && (
                          <span className="text-slate-400 ml-1.5">— {floor.name}</span>
                        )}
                      </span>
                    </div>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-slate-400 hover:text-red-500">
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Remove Floor {floor.number}?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Rooms on this floor must be moved first.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction className="bg-red-600 hover:bg-red-700"
                            onClick={() => deleteFloor.mutate({ id: floor.id })}>
                            Remove
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function BuildingsSettingsPage() {
  const { data, refetch } = api.settings.getBuildings.useQuery();
  const buildings = (data ?? []) as any[];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Buildings & Floors</h2>
          <p className="text-sm text-slate-500 mt-1">Define the physical structure of your property</p>
        </div>
        <BuildingDialog onDone={() => void refetch()} />
      </div>

      {buildings.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Building2 className="h-10 w-10 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 font-medium">No buildings configured</p>
            <p className="text-slate-400 text-sm mt-1">
              Add buildings to organise rooms by block and floor.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {buildings.map((building: any) => (
            <BuildingCard key={building.id} building={building} onRefetch={() => void refetch()} />
          ))}
        </div>
      )}
    </div>
  );
}
