"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Users, Shield } from "lucide-react";

const ROLES = [
  "SUPER_ADMIN","RESORT_MANAGER","FRONT_DESK","HOUSEKEEPING_SUPERVISOR",
  "HOUSEKEEPING_STAFF","FB_MANAGER","FB_STAFF","MAINTENANCE_MANAGER",
  "MAINTENANCE_STAFF","ACCOUNTANT","GUEST",
];

const ROLE_COLORS: Record<string, string> = {
  SUPER_ADMIN: "bg-purple-100 text-purple-700",
  RESORT_MANAGER: "bg-indigo-100 text-indigo-700",
  FRONT_DESK: "bg-blue-100 text-blue-700",
  HOUSEKEEPING_SUPERVISOR: "bg-teal-100 text-teal-700",
  HOUSEKEEPING_STAFF: "bg-cyan-100 text-cyan-700",
  FB_MANAGER: "bg-orange-100 text-orange-700",
  FB_STAFF: "bg-amber-100 text-amber-700",
  MAINTENANCE_MANAGER: "bg-red-100 text-red-700",
  MAINTENANCE_STAFF: "bg-rose-100 text-rose-700",
  ACCOUNTANT: "bg-green-100 text-green-700",
  GUEST: "bg-gray-100 text-gray-600",
};

function EditRoleDialog({ staff, onDone }: { staff: any; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState(staff.role);
  const [department, setDepartment] = useState(staff.department ?? "");

  const updateRole = api.settings.updateStaffRole.useMutation({
    onSuccess: () => { toast.success("Role updated"); setOpen(false); onDone(); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="h-7 text-xs">
          <Shield className="h-3 w-3 mr-1" /> Edit Role
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Edit Staff Role — {staff.firstName} {staff.lastName}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <Select value={role} onValueChange={setRole}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {ROLES.map((r) => <SelectItem key={r} value={r}>{r.replace(/_/g, " ")}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input placeholder="Department (optional)" value={department}
            onChange={(e) => setDepartment(e.target.value)} />
          <Button className="w-full bg-indigo-600 hover:bg-indigo-700"
            disabled={updateRole.isPending}
            onClick={() => updateRole.mutate({ staffId: staff.id, role: role as any, departmentId: department || undefined })}>
            {updateRole.isPending ? "Saving..." : "Update Role"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function StaffSettingsPage() {
  const [search, setSearch] = useState("");

  const { data, refetch } = api.settings.getStaff.useQuery();
  const allStaff = (data ?? []) as any[];

  const deactivate = api.settings.deactivateStaff.useMutation({
    onSuccess: () => { toast.success("Staff deactivated"); void refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const filteredStaff = allStaff.filter((s: any) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return `${s.firstName} ${s.lastName} ${s.email ?? ""} ${s.role}`.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Staff Management</h2>
        <p className="text-sm text-gray-500 mt-1">Manage roles and permissions for all staff members</p>
      </div>

      <Input
        placeholder="Search staff..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-xs"
      />

      {filteredStaff.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="h-10 w-10 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-400">{search ? "No staff matching search" : "No staff members yet"}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="rounded-lg border bg-white overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                {["Staff Member","Role","Department","Status",""].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {filteredStaff.map((staff: any) => (
                <tr key={staff.id} className={`hover:bg-gray-50 ${!staff.isActive ? "opacity-50" : ""}`}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-semibold text-xs shrink-0">
                        {staff.firstName[0]}{staff.lastName[0]}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{staff.firstName} {staff.lastName}</p>
                        <p className="text-xs text-gray-400">{staff.user?.email ?? staff.email ?? ""}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ROLE_COLORS[staff.role] ?? "bg-gray-100 text-gray-600"}`}>
                      {staff.role.replace(/_/g, " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{staff.department ?? "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${staff.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"}`}>
                      {staff.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <EditRoleDialog staff={staff} onDone={() => void refetch()} />
                      {staff.isActive && (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button size="sm" variant="outline" className="h-7 text-xs text-red-600 border-red-200 hover:bg-red-50">
                              Deactivate
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Deactivate {staff.firstName} {staff.lastName}?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This will revoke their access to the system.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction className="bg-red-600 hover:bg-red-700"
                                onClick={() => deactivate.mutate({ staffId: staff.id })}>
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
