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
import { Textarea } from "@/components/ui/textarea";
import { Plus, Pencil, Trash2, Shield, ChevronDown, ChevronUp } from "lucide-react";
import { toast } from "sonner";

const SYSTEM_ROLES = [
  "SUPER_ADMIN", "RESORT_MANAGER", "FRONT_DESK", "HOUSEKEEPING_SUPERVISOR",
  "HOUSEKEEPING_STAFF", "FB_MANAGER", "FB_STAFF", "MAINTENANCE_MANAGER",
  "MAINTENANCE_STAFF", "ACCOUNTANT", "GUEST",
] as const;

const PERMISSION_RESOURCES = [
  { resource: "reservations", actions: ["view", "create", "edit", "delete", "check_in", "check_out"] },
  { resource: "guests", actions: ["view", "create", "edit", "toggle_vip", "toggle_blacklist"] },
  { resource: "folio", actions: ["view", "post_charge", "void", "comp", "collect_payment", "close"] },
  { resource: "housekeeping", actions: ["view", "assign", "update_status", "inspect"] },
  { resource: "fb", actions: ["view", "create_order", "update_kds", "charge_to_folio"] },
  { resource: "maintenance", actions: ["view", "create", "assign", "update_status"] },
  { resource: "inventory", actions: ["view", "adjust", "create_po", "approve_po"] },
  { resource: "night_audit", actions: ["view", "run", "rollback"] },
  { resource: "reports", actions: ["view", "export"] },
  { resource: "settings", actions: ["view", "edit"] },
];

const DEFAULT_FORM = { name: "", description: "", baseRole: "FRONT_DESK" as typeof SYSTEM_ROLES[number] };

export default function RolesPage() {
  const [open, setOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({ ...DEFAULT_FORM });
  const [expandedRole, setExpandedRole] = useState<string | null>(null);

  const utils = api.useUtils();
  const { data: roles = [], isLoading } = api.settings.getResortRoles.useQuery();

  const upsert = api.settings.upsertResortRole.useMutation({
    onSuccess: () => {
      utils.settings.getResortRoles.invalidate();
      setOpen(false);
      setEditing(null);
      setForm({ ...DEFAULT_FORM });
      toast.success(editing ? "Role updated" : "Role created");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const remove = api.settings.deleteResortRole.useMutation({
    onSuccess: () => {
      utils.settings.getResortRoles.invalidate();
      setDeleteId(null);
      toast.success("Role deleted");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const setPermission = api.settings.setRolePermission.useMutation({
    onSuccess: () => utils.settings.getResortRoles.invalidate(),
    onError: (e: any) => toast.error(e.message),
  });

  function openEdit(role: any) {
    setEditing(role.id);
    setForm({ name: role.name, description: role.description ?? "", baseRole: role.baseRole });
    setOpen(true);
  }

  function openNew() {
    setEditing(null);
    setForm({ ...DEFAULT_FORM });
    setOpen(true);
  }

  function getPermission(role: any, resource: string, action: string): boolean {
    const perm = role.permissions?.find(
      (p: any) => p.resource === resource && p.action === action
    );
    return perm?.granted ?? false;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Custom Roles</h1>
          <p className="text-sm text-slate-500 mt-1">
            Create custom roles with fine-grained permission overrides
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4 mr-2" />
          New Role
        </Button>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-slate-400">Loading…</div>
      ) : roles.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <Shield className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="text-lg font-medium">No custom roles</p>
          <p className="text-sm mt-1">Create roles to fine-tune staff permissions beyond the system defaults</p>
        </div>
      ) : (
        <div className="space-y-4">
          {roles.map((role: any) => (
            <div key={role.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="flex items-center justify-between p-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-violet-50 flex items-center justify-center">
                    <Shield className="h-4 w-4 text-violet-500" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{role.name}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <Badge variant="secondary" className="text-xs">
                        Based on: {role.baseRole.replace(/_/g, " ")}
                      </Badge>
                      <span className="text-xs text-slate-400">
                        {role.permissions?.length ?? 0} overrides
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setExpandedRole(expandedRole === role.id ? null : role.id)}
                  >
                    {expandedRole === role.id ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(role)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-red-400 hover:text-red-600"
                    onClick={() => setDeleteId(role.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {expandedRole === role.id && (
                <div className="border-t border-slate-100 p-4 space-y-4">
                  <p className="text-xs text-slate-500">
                    Toggle permissions to override the base role's defaults
                  </p>
                  {PERMISSION_RESOURCES.map((pr) => (
                    <div key={pr.resource} className="space-y-2">
                      <p className="text-xs font-semibold text-slate-700 uppercase tracking-wide">
                        {pr.resource.replace(/_/g, " ")}
                      </p>
                      <div className="flex flex-wrap gap-3">
                        {pr.actions.map((action) => {
                          const granted = getPermission(role, pr.resource, action);
                          return (
                            <div key={action} className="flex items-center gap-2">
                              <Switch
                                checked={granted}
                                onCheckedChange={(v) =>
                                  setPermission.mutate({
                                    resortRoleId: role.id,
                                    resource: pr.resource,
                                    action,
                                    granted: v,
                                  })
                                }
                              />
                              <span className="text-xs text-slate-600 capitalize">
                                {action.replace(/_/g, " ")}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditing(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Role" : "New Custom Role"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Role Name *</Label>
              <Input
                placeholder="e.g. Senior Housekeeper, Assistant Manager"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Base System Role *</Label>
              <Select
                value={form.baseRole}
                onValueChange={(v) => setForm((f) => ({ ...f, baseRole: v as any }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SYSTEM_ROLES.map((r) => (
                    <SelectItem key={r} value={r}>{r.replace(/_/g, " ")}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-slate-500">Inherits default permissions from this system role</p>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                placeholder="Brief description of this role's responsibilities"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              disabled={!form.name.trim() || upsert.isPending}
              onClick={() => upsert.mutate({
                ...(editing ? { id: editing } : {}),
                name: form.name.trim(),
                description: form.description.trim() || undefined,
                baseRole: form.baseRole,
              })}
            >
              {upsert.isPending ? "Saving…" : editing ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Role?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the custom role and all its permission overrides.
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
