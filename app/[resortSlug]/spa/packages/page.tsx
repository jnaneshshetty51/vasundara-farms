"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
    Plus, Gift, Package, Ticket, IndianRupee, Search, Check, X, Trash2, ChevronDown, ChevronRight,
} from "lucide-react";
import { format } from "date-fns";

/* ═══════════════════════════════════════════════════════════════ */
export default function PackagesPage() {
    const utils = api.useUtils();

    /* ─── Data ────────────────────────────────────────────────── */
    const { data: packages = [], isLoading: pkgLoading } = api.spa.getPackages.useQuery({ includeInactive: false });
    const { data: services = [] } = api.spa.getServices.useQuery();
    const [voucherSearch, setVoucherSearch] = useState("");
    const { data: vouchers = [], isLoading: vchLoading } = api.spa.getVouchers.useQuery(
        voucherSearch ? { search: voucherSearch } : {}
    );

    /* ─── Mutations ─────────────────────────────────────────── */
    const upsertPkg = api.spa.upsertPackage.useMutation({
        onSuccess: () => { utils.spa.getPackages.invalidate(); toast.success("Package saved"); },
        onError: (e: any) => toast.error(e.message),
    });
    const deletePkg = api.spa.deletePackage.useMutation({
        onSuccess: () => { utils.spa.getPackages.invalidate(); toast.success("Package removed"); },
        onError: (e: any) => toast.error(e.message),
    });
    const addItem = api.spa.addPackageItem.useMutation({
        onSuccess: () => { utils.spa.getPackages.invalidate(); toast.success("Item added"); },
        onError: (e: any) => toast.error(e.message),
    });
    const removeItem = api.spa.removePackageItem.useMutation({
        onSuccess: () => { utils.spa.getPackages.invalidate(); toast.success("Item removed"); },
        onError: (e: any) => toast.error(e.message),
    });
    const issueVoucher = api.spa.issueVoucher.useMutation({
        onSuccess: () => { utils.spa.getVouchers.invalidate(); toast.success("Voucher issued"); },
        onError: (e: any) => toast.error(e.message),
    });

    /* ─── Expandable package state ──────────────────────────── */
    const [expanded, setExpanded] = useState<Set<string>>(new Set());
    const toggle = (id: string) => {
        setExpanded((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
        });
    };

    if (pkgLoading) return <div className="text-center py-16 text-slate-400">Loading…</div>;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                    <Gift className="h-6 w-6 text-indigo-600" /> Packages &amp; Vouchers
                </h1>
                <p className="text-sm text-slate-500 mt-1">Bundled treatments &amp; gift vouchers</p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-3">
                {[
                    { label: "Packages", value: (packages as any[]).length, icon: Package },
                    { label: "Total Vouchers", value: (vouchers as any[]).length, icon: Ticket },
                    { label: "Services", value: (services as any[]).length, icon: Gift },
                ].map(({ label, value, icon: Icon }) => (
                    <Card key={label}><CardContent className="pt-4 pb-4">
                        <div className="flex items-center gap-2 text-slate-500">
                            <Icon className="h-4 w-4" />
                            <p className="text-xs uppercase tracking-wide">{label}</p>
                        </div>
                        <p className="text-2xl font-bold mt-1 text-slate-900">{value}</p>
                    </CardContent></Card>
                ))}
            </div>

            <Tabs defaultValue="packages">
                <TabsList>
                    <TabsTrigger value="packages">Packages</TabsTrigger>
                    <TabsTrigger value="vouchers">Vouchers</TabsTrigger>
                </TabsList>

                {/* ─── PACKAGES TAB ──────────────────────────────────── */}
                <TabsContent value="packages" className="mt-4 space-y-4">
                    <div className="flex justify-end">
                        <AddPackageDialog onSave={(d) => upsertPkg.mutate(d)} saving={upsertPkg.isPending} />
                    </div>

                    {(packages as any[]).length === 0 ? (
                        <Card><CardContent className="py-16 text-center text-slate-400">
                            <Package className="mx-auto h-10 w-10 mb-3 text-slate-300" />
                            <p className="text-sm font-medium">No packages yet</p>
                        </CardContent></Card>
                    ) : (
                        <div className="space-y-3">
                            {(packages as any[]).map((pkg: any) => (
                                <div key={pkg.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden hover:shadow-sm transition-shadow">
                                    {/* Package header */}
                                    <div className="p-5">
                                        <div className="flex items-start justify-between gap-3">
                                            <button className="flex items-center gap-2 text-left" onClick={() => toggle(pkg.id)}>
                                                {expanded.has(pkg.id) ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
                                                <div>
                                                    <p className="font-semibold text-slate-800">{pkg.name}</p>
                                                    {pkg.description && <p className="text-xs text-slate-500 mt-0.5">{pkg.description}</p>}
                                                </div>
                                            </button>
                                            <div className="flex items-center gap-3">
                                                <span className="flex items-center gap-0.5 font-bold text-indigo-600">
                                                    <IndianRupee className="h-4 w-4" />{Number(pkg.price).toLocaleString("en-IN")}
                                                </span>
                                                <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-slate-400 hover:text-red-500"
                                                    onClick={() => deletePkg.mutate({ id: pkg.id })}>
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </Button>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-4 mt-3 text-xs text-slate-500">
                                            <span>Valid: {pkg.validityDays} days</span>
                                            <span>{pkg.items?.length ?? 0} services included</span>
                                            <span>{pkg._count?.vouchers ?? 0} vouchers issued</span>
                                        </div>
                                    </div>

                                    {/* Expanded items */}
                                    {expanded.has(pkg.id) && (
                                        <div className="border-t bg-slate-50 px-5 py-4 space-y-3">
                                            <div className="flex items-center justify-between">
                                                <p className="text-xs font-semibold text-slate-600 uppercase">Included Services</p>
                                                <AddPackageItemDialog packageId={pkg.id} services={services as any[]}
                                                    onSave={(d) => addItem.mutate(d)} saving={addItem.isPending} />
                                            </div>
                                            {(pkg.items?.length ?? 0) === 0 ? (
                                                <p className="text-xs text-slate-400">No services added yet</p>
                                            ) : (
                                                <div className="space-y-2">
                                                    {pkg.items.map((item: any) => (
                                                        <div key={item.id} className="flex items-center justify-between bg-white rounded-lg border px-3 py-2">
                                                            <div className="flex items-center gap-3">
                                                                <span className="text-sm font-medium text-slate-800">{item.service?.name}</span>
                                                                <span className="text-xs text-slate-400">{item.service?.category} · {item.service?.durationMin}min</span>
                                                                <span className="text-xs bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded font-medium">×{item.qty}</span>
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-sm font-medium text-indigo-600">₹{Number(item.service?.price ?? 0).toLocaleString("en-IN")}</span>
                                                                <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-slate-400 hover:text-red-500"
                                                                    onClick={() => removeItem.mutate({ id: item.id })}>
                                                                    <X className="h-3 w-3" />
                                                                </Button>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </TabsContent>

                {/* ─── VOUCHERS TAB ──────────────────────────────────── */}
                <TabsContent value="vouchers" className="mt-4 space-y-4">
                    <div className="flex items-center gap-3 flex-wrap">
                        <div className="relative flex-1 max-w-sm">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                            <Input placeholder="Search by code or guest…" className="pl-9"
                                value={voucherSearch} onChange={(e) => setVoucherSearch(e.target.value)} />
                        </div>
                        <IssueVoucherDialog packages={packages as any[]} services={services as any[]}
                            onSave={(d) => issueVoucher.mutate(d)} saving={issueVoucher.isPending} />
                    </div>

                    {vchLoading ? (
                        <div className="text-center py-8 text-slate-400">Loading…</div>
                    ) : (vouchers as any[]).length === 0 ? (
                        <Card><CardContent className="py-12 text-center text-slate-400">
                            <Ticket className="mx-auto h-10 w-10 mb-3 text-slate-300" />
                            <p className="text-sm font-medium">No vouchers found</p>
                        </CardContent></Card>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b text-left text-xs text-slate-500 uppercase">
                                        <th className="py-2 pr-4">Code</th>
                                        <th className="py-2 pr-4">Guest</th>
                                        <th className="py-2 pr-4">Type</th>
                                        <th className="py-2 pr-4">Amount</th>
                                        <th className="py-2 pr-4">Issued</th>
                                        <th className="py-2 pr-4">Expires</th>
                                        <th className="py-2">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(vouchers as any[]).map((v: any) => (
                                        <tr key={v.id} className="border-b last:border-0 hover:bg-slate-50">
                                            <td className="py-2.5 pr-4 font-mono text-xs text-slate-800">{v.code}</td>
                                            <td className="py-2.5 pr-4 text-slate-700">{v.guestName}</td>
                                            <td className="py-2.5 pr-4 text-xs text-slate-500">
                                                {v.package?.name ?? v.service?.name ?? "General"}
                                            </td>
                                            <td className="py-2.5 pr-4 font-semibold text-indigo-600">₹{Number(v.amount).toLocaleString("en-IN")}</td>
                                            <td className="py-2.5 pr-4 text-xs text-slate-500">{format(new Date(v.issuedAt), "dd MMM yyyy")}</td>
                                            <td className="py-2.5 pr-4 text-xs text-slate-500">
                                                {v.expiresAt ? format(new Date(v.expiresAt), "dd MMM yyyy") : "—"}
                                            </td>
                                            <td className="py-2.5">
                                                {v.isRedeemed ? (
                                                    <span className="inline-flex items-center gap-1 text-xs text-green-700 bg-green-100 px-2 py-0.5 rounded-full font-medium">
                                                        <Check className="h-3 w-3" /> Redeemed
                                                    </span>
                                                ) : (
                                                    <span className="text-xs text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full font-medium">Active</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </TabsContent>
            </Tabs>
        </div>
    );
}

/* ═══════════════════════════════════════════════════════════════
   DIALOGS
   ═══════════════════════════════════════════════════════════════ */

function AddPackageDialog({ onSave, saving }: { onSave: (d: any) => void; saving: boolean }) {
    const [open, setOpen] = useState(false);
    const [f, setF] = useState({ name: "", description: "", price: "", validityDays: "365" });

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button className="gap-2"><Plus className="h-4 w-4" /> Add Package</Button></DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader><DialogTitle>New Package</DialogTitle></DialogHeader>
                <div className="space-y-3 mt-2">
                    <div className="space-y-1"><Label className="text-xs">Name *</Label>
                        <Input placeholder="e.g. Weekend Bliss" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
                    <div className="space-y-1"><Label className="text-xs">Description</Label>
                        <Textarea placeholder="What's included…" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} rows={2} /></div>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1"><Label className="text-xs">Price (₹) *</Label>
                            <Input type="number" min={0} placeholder="5000" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></div>
                        <div className="space-y-1"><Label className="text-xs">Validity (days)</Label>
                            <Input type="number" min={1} value={f.validityDays} onChange={(e) => setF({ ...f, validityDays: e.target.value })} /></div>
                    </div>
                    <Button className="w-full" disabled={!f.name || !f.price || saving}
                        onClick={() => {
                            onSave({ name: f.name, description: f.description || undefined, price: Number(f.price), validityDays: Number(f.validityDays) });
                            setOpen(false);
                        }}>
                        {saving ? "Saving…" : "Create Package"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}

function AddPackageItemDialog({ packageId, services, onSave, saving }: {
    packageId: string; services: any[]; onSave: (d: any) => void; saving: boolean;
}) {
    const [open, setOpen] = useState(false);
    const [f, setF] = useState({ serviceId: "", qty: "1" });

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button size="sm" variant="outline" className="h-7 text-xs gap-1"><Plus className="h-3 w-3" /> Add Service</Button></DialogTrigger>
            <DialogContent className="sm:max-w-sm">
                <DialogHeader><DialogTitle>Add Service to Package</DialogTitle></DialogHeader>
                <div className="space-y-3 mt-2">
                    <Select value={f.serviceId} onValueChange={(v) => setF({ ...f, serviceId: v })}>
                        <SelectTrigger><SelectValue placeholder="Select service" /></SelectTrigger>
                        <SelectContent>
                            {services.map((s: any) => (
                                <SelectItem key={s.id} value={s.id}>{s.name} — {s.category} · ₹{Number(s.price).toLocaleString("en-IN")}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <div className="space-y-1"><Label className="text-xs">Quantity</Label>
                        <Input type="number" min={1} value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} /></div>
                    <Button className="w-full" disabled={!f.serviceId || saving}
                        onClick={() => {
                            onSave({ packageId, serviceId: f.serviceId, qty: Number(f.qty) });
                            setOpen(false);
                        }}>
                        {saving ? "Adding…" : "Add to Package"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}

function IssueVoucherDialog({ packages, services, onSave, saving }: {
    packages: any[]; services: any[]; onSave: (d: any) => void; saving: boolean;
}) {
    const [open, setOpen] = useState(false);
    const [f, setF] = useState({ guestName: "", amount: "", packageId: "", serviceId: "", expiresAt: "", notes: "" });

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button className="gap-2"><Ticket className="h-4 w-4" /> Issue Voucher</Button></DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader><DialogTitle>Issue Spa Voucher</DialogTitle></DialogHeader>
                <div className="space-y-3 mt-2">
                    <div className="space-y-1"><Label className="text-xs">Guest Name *</Label>
                        <Input placeholder="Guest name" value={f.guestName} onChange={(e) => setF({ ...f, guestName: e.target.value })} /></div>
                    <div className="space-y-1"><Label className="text-xs">Amount (₹) *</Label>
                        <Input type="number" min={1} placeholder="2000" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></div>
                    <div className="space-y-1"><Label className="text-xs">Package (optional)</Label>
                        <Select value={f.packageId} onValueChange={(v) => setF({ ...f, packageId: v })}>
                            <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="">None</SelectItem>
                                {packages.map((p: any) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-1"><Label className="text-xs">Service (optional)</Label>
                        <Select value={f.serviceId} onValueChange={(v) => setF({ ...f, serviceId: v })}>
                            <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="">None</SelectItem>
                                {services.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-1"><Label className="text-xs">Expires</Label>
                        <Input type="date" value={f.expiresAt} onChange={(e) => setF({ ...f, expiresAt: e.target.value })} /></div>
                    <div className="space-y-1"><Label className="text-xs">Notes</Label>
                        <Input placeholder="Optional" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></div>
                    <Button className="w-full" disabled={!f.guestName || !f.amount || saving}
                        onClick={() => {
                            onSave({
                                guestName: f.guestName,
                                amount: Number(f.amount),
                                packageId: f.packageId || undefined,
                                serviceId: f.serviceId || undefined,
                                expiresAt: f.expiresAt ? new Date(f.expiresAt) : undefined,
                                notes: f.notes || undefined,
                            });
                            setOpen(false);
                        }}>
                        {saving ? "Issuing…" : "Issue Voucher"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
