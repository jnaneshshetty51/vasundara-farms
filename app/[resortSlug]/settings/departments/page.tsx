"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Plus, Pencil, Trash2, Building2, Users, ChevronRight } from "lucide-react";
import { toast } from "sonner";

const DEFAULT_FORM = { name: "", parentId: "" };

export default function DepartmentsPage() {
  const [open, setOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({ ...DEFAULT_FORM });

  const utils = api.useUtils();
  const { data: departments = [], isLoading } = api.settings.getDepartments.useQuery();

  const create = api.settings.createDepartment.useMutation({
    onSuccess: () => {
      utils.settings.getDepartments.invalidate();
      setOpen(false);
      setForm({ ...DEFAULT_FORM });
      toast.success("Department created");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const update = api.settings.updateDepartment.useMutation({
    onSuccess: () => {
      utils.settings.getDepartments.invalidate();
      setOpen(false);
      setEditing(null);
      toast.success("Department updated");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const remove = api.settings.deleteDepartment.useMutation({
    onSuccess: () => {
      utils.settings.getDepartments.invalidate();
      setDeleteId(null);
      toast.success("Department deleted");
    },
    onError: (e: any) => toast.error(e.message),
  });

  function openEdit(dept: any) {
    setEditing(dept.id);
    setForm({ name: dept.name, parentId: dept.parentId ?? "" });
    setOpen(true);
  }

  function openNew() {
    setEditing(null);
    setForm({ ...DEFAULT_FORM });
    setOpen(true);
  }

  function handleSubmit() {
    const payload = { name: form.name.trim(), parentId: form.parentId || undefined };
    if (editing) {
      update.mutate({ id: editing, ...payload });
    } else {
      create.mutate(payload);
    }
  }

  // Build tree: top-level departments first, then children
  const topLevel = departments.filter((d: any) => !d.parentId);
  const children = departments.filter((d: any) => d.parentId);

  const availableParents = departments.filter((d: any) => d.id !== editing && !d.parentId);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Departments</h1>
          <p className="text-sm text-slate-500 mt-1">
            Organize staff into departments with optional sub-departments
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4 mr-2" />
          New Department
        </Button>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-slate-400">Loading…</div>
      ) : departments.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <Building2 className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="text-lg font-medium">No departments yet</p>
          <p className="text-sm mt-1">Create departments to organize your staff</p>
        </div>
      ) : (
        <div className="space-y-3">
          {topLevel.map((dept: any) => {
            const subdepts = children.filter((c: any) => c.parentId === dept.id);
            return (
              <div key={dept.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                {/* Parent */}
                <div className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-indigo-50 flex items-center justify-center">
                      <Building2 className="h-4 w-4 text-indigo-500" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{dept.name}</p>
                      <p className="text-xs text-slate-400">
                        {(dept as any)._count?.staff ?? 0} staff · {subdepts.length} sub-department{subdepts.length !== 1 ? "s" : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(dept)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-red-400 hover:text-red-600"
                      onClick={() => setDeleteId(dept.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                {/* Sub-departments */}
                {subdepts.map((sub: any, idx: number) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between px-4 py-3 bg-slate-50 border-t border-slate-100"
                  >
                    <div className="flex items-center gap-3 pl-6">
                      <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                      <div>
                        <p className="text-sm font-medium text-slate-800">{sub.name}</p>
                        <p className="text-xs text-slate-400">{(sub as any)._count?.staff ?? 0} staff</p>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(sub)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-red-400 hover:text-red-600"
                        onClick={() => setDeleteId(sub.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditing(null); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Department" : "New Department"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Department Name *</Label>
              <Input
                placeholder="e.g. Front Office, Housekeeping"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Parent Department (optional)</Label>
              <Select
                value={form.parentId || "none"}
                onValueChange={(v) => setForm((f) => ({ ...f, parentId: v === "none" ? "" : v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Top-level department" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Top-level —</SelectItem>
                  {availableParents.map((p: any) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              disabled={!form.name.trim() || create.isPending || update.isPending}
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
            <AlertDialogTitle>Delete Department?</AlertDialogTitle>
            <AlertDialogDescription>
              Staff assigned to this department will be unlinked. Sub-departments must be deleted first.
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
