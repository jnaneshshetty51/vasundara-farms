"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import {
  Award, Plus, Gift, Star, TrendingUp, Users, Crown,
  Sparkles, ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format } from "date-fns";

const TIER_CFG = {
  STANDARD: { color: "bg-gray-100 text-gray-600",     label: "Standard", icon: "🥉" },
  SILVER:   { color: "bg-slate-100 text-slate-600",   label: "Silver",   icon: "🥈" },
  GOLD:     { color: "bg-amber-100 text-amber-700",   label: "Gold",     icon: "🥇" },
  PLATINUM: { color: "bg-purple-100 text-purple-700", label: "Platinum", icon: "💎" },
  DIAMOND:  { color: "bg-sky-100 text-sky-700",       label: "Diamond",  icon: "👑" },
};

const REWARD_CATEGORIES = [
  "FREE_NIGHT", "SPA_TREATMENT", "DINING", "UPGRADE", "AMENITY", "DISCOUNT", "OTHER"
];

const CAT_LABELS: Record<string, string> = {
  FREE_NIGHT:    "Free Night",
  SPA_TREATMENT: "Spa Treatment",
  DINING:        "F&B Credit",
  UPGRADE:       "Room Upgrade",
  AMENITY:       "Amenity",
  DISCOUNT:      "Discount",
  OTHER:         "Other",
};

export default function LoyaltyPage() {
  const utils = api.useUtils();
  const [tab, setTab] = useState("dashboard");
  const [rewardOpen, setRewardOpen] = useState(false);
  const [editReward, setEditReward] = useState<any>(null);
  const [redeemOpen, setRedeemOpen] = useState<any>(null);
  const [redeemForm, setRedeemForm] = useState({ guestId: "", notes: "" });

  const [form, setForm] = useState({
    name: "", description: "", category: "SPA_TREATMENT", pointsCost: "5000",
    limitPerGuest: "", validityDays: "365", isActive: true,
  });

  const { data: dashboard } = api.loyalty.getDashboard.useQuery(undefined, { staleTime: 60_000 });
  const { data: rewards = [] } = api.loyalty.getRewards.useQuery({ includeInactive: true });
  const { data: redemptions = [] } = api.loyalty.getRedemptions.useQuery({ limit: 50 });

  const upsertReward = api.loyalty.upsertReward.useMutation({
    onSuccess: () => {
      utils.loyalty.getRewards.invalidate();
      utils.loyalty.getDashboard.invalidate();
      toast.success("Reward saved");
      setRewardOpen(false);
      setEditReward(null);
      setForm({ name: "", description: "", category: "SPA_TREATMENT", pointsCost: "5000", limitPerGuest: "", validityDays: "365", isActive: true });
    },
    onError: (e) => toast.error(e.message),
  });

  const redeemReward = api.loyalty.redeemReward.useMutation({
    onSuccess: () => {
      utils.loyalty.getRedemptions.invalidate();
      utils.loyalty.getDashboard.invalidate();
      toast.success("Reward redeemed");
      setRedeemOpen(null);
      setRedeemForm({ guestId: "", notes: "" });
    },
    onError: (e) => toast.error(e.message),
  });

  const markUsed = api.loyalty.markRedemptionUsed.useMutation({
    onSuccess: () => { utils.loyalty.getRedemptions.invalidate(); toast.success("Marked as used"); },
    onError: (e) => toast.error(e.message),
  });

  const openEdit = (r: any) => {
    setEditReward(r);
    setForm({
      name: r.name, description: r.description ?? "", category: r.category,
      pointsCost: String(r.pointsCost), limitPerGuest: r.limitPerGuest ? String(r.limitPerGuest) : "",
      validityDays: String(r.validityDays), isActive: r.isActive,
    });
    setRewardOpen(true);
  };

  const tierData = dashboard?.tierDistribution ?? [];
  const topGuests = dashboard?.topGuests ?? [];
  const thresholds = dashboard?.tierThresholds ?? {};

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Crown className="h-6 w-6 text-amber-500" /> Loyalty Engine
          </h1>
          <p className="text-sm text-slate-500 mt-1">Manage rewards catalog, redemptions, and tier distribution</p>
        </div>
        <Button className="gap-2 h-9" onClick={() => { setEditReward(null); setRewardOpen(true); }}>
          <Plus className="h-4 w-4" /> Add Reward
        </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="rewards">Rewards Catalog</TabsTrigger>
          <TabsTrigger value="redemptions">Redemptions</TabsTrigger>
        </TabsList>

        {/* ── Dashboard ── */}
        <TabsContent value="dashboard" className="space-y-4 mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Tier distribution */}
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
                <Users className="h-4 w-4 text-indigo-600" /> Guest Tier Distribution
              </h3>
              <div className="space-y-3">
                {Object.entries(TIER_CFG).map(([tier, cfg]) => {
                  const entry = tierData.find((t: any) => t.loyaltyTier === tier);
                  const count = entry?._count?.id ?? 0;
                  const total = tierData.reduce((s: number, t: any) => s + (t._count?.id ?? 0), 0) || 1;
                  const pct   = Math.round((count / total) * 100);
                  return (
                    <div key={tier} className="flex items-center gap-3">
                      <span className="text-lg w-8 text-center">{cfg.icon}</span>
                      <div className="flex-1">
                        <div className="flex justify-between text-sm mb-1">
                          <span className="font-medium text-slate-700">{cfg.label}</span>
                          <span className="text-slate-500">{count} guests</span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full">
                          <div className="h-2 bg-indigo-600 rounded-full transition-all" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Top loyalty guests */}
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
                <Star className="h-4 w-4 text-amber-500" /> Top Loyalty Guests
              </h3>
              <div className="space-y-3">
                {(topGuests as any[]).map((g: any, i) => {
                  const tierCfg = TIER_CFG[g.loyaltyTier as keyof typeof TIER_CFG] ?? TIER_CFG.STANDARD;
                  return (
                    <div key={g.id} className="flex items-center gap-3">
                      <span className="text-sm font-bold text-slate-400 w-6">#{i + 1}</span>
                      <div className="flex-1">
                        <p className="font-semibold text-slate-900 text-sm">
                          {g.firstName} {g.lastName}
                        </p>
                        <p className="text-xs text-slate-500">{g.loyaltyPoints.toLocaleString()} pts</p>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${tierCfg.color}`}>
                        {tierCfg.icon} {tierCfg.label}
                      </span>
                    </div>
                  );
                })}
                {topGuests.length === 0 && <p className="text-sm text-slate-400">No loyalty guests yet</p>}
              </div>
            </div>

            {/* Recent redemptions */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 lg:col-span-2">
              <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
                <Gift className="h-4 w-4 text-purple-600" /> Recent Redemptions
              </h3>
              <div className="divide-y divide-slate-100">
                {(dashboard?.recentRedemptions ?? []).map((r: any) => (
                  <div key={r.id} className="py-2.5 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm text-slate-900">
                        {r.guest.firstName} {r.guest.lastName}
                        <span className="ml-2 text-xs text-slate-500">redeemed {r.reward.name}</span>
                      </p>
                    </div>
                    <span className="text-xs text-slate-400">
                      {r.pointsUsed.toLocaleString()} pts
                    </span>
                  </div>
                ))}
                {(dashboard?.recentRedemptions ?? []).length === 0 && (
                  <p className="text-sm text-slate-400 py-4 text-center">No redemptions yet</p>
                )}
              </div>
            </div>
          </div>
        </TabsContent>

        {/* ── Rewards Catalog ── */}
        <TabsContent value="rewards" className="mt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(rewards as any[]).map((r: any) => (
              <div key={r.id}
                className={`bg-white rounded-xl border p-4 space-y-2 ${r.isActive ? "border-slate-200" : "border-slate-100 opacity-60"}`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">{r.name}</p>
                    <p className="text-xs text-slate-500">{CAT_LABELS[r.category] ?? r.category}</p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${r.isActive ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-500"}`}>
                    {r.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
                {r.description && <p className="text-xs text-slate-400 line-clamp-2">{r.description}</p>}
                <div className="flex items-center gap-2">
                  <span className="text-lg font-black text-indigo-600">{r.pointsCost.toLocaleString()}</span>
                  <span className="text-xs text-slate-400">pts</span>
                  <span className="ml-auto text-xs text-slate-400">{r._count.redemptions} redeemed</span>
                </div>
                <div className="flex gap-2 pt-1">
                  <Button size="sm" variant="outline" className="flex-1" onClick={() => openEdit(r)}>Edit</Button>
                  <Button size="sm" className="flex-1 bg-indigo-600 hover:bg-indigo-700"
                    onClick={() => setRedeemOpen(r)}>
                    Redeem
                  </Button>
                </div>
              </div>
            ))}
            {(rewards as any[]).length === 0 && (
              <div className="col-span-3 text-center py-16 text-slate-400">
                <Gift className="h-12 w-12 mx-auto mb-3 text-slate-300" />
                <p className="font-medium">No rewards yet</p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* ── Redemptions ── */}
        <TabsContent value="redemptions" className="mt-4">
          <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
            {(redemptions as any[]).length === 0 ? (
              <div className="text-center py-16 text-slate-400">
                <Award className="h-12 w-12 mx-auto mb-3 text-slate-300" />
                <p>No redemptions yet</p>
              </div>
            ) : (redemptions as any[]).map((red: any) => {
              const tierCfg = TIER_CFG[red.guest?.loyaltyTier as keyof typeof TIER_CFG] ?? TIER_CFG.STANDARD;
              return (
                <div key={red.id} className="flex items-center gap-4 px-5 py-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-slate-900 text-sm">
                        {red.guest?.firstName} {red.guest?.lastName}
                      </p>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${tierCfg.color}`}>
                        {tierCfg.label}
                      </span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        red.status === "USED" ? "bg-green-100 text-green-700"
                        : red.status === "CANCELLED" ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-700"
                      }`}>{red.status}</span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {red.reward?.name} · {red.pointsUsed.toLocaleString()} pts
                      {red.expiresAt && ` · Expires ${format(new Date(red.expiresAt), "dd MMM yyyy")}`}
                    </p>
                  </div>
                  {red.status === "CONFIRMED" && (
                    <Button size="sm" variant="outline" onClick={() => markUsed.mutate({ id: red.id })}
                      disabled={markUsed.isPending}>
                      Mark Used
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>

      {/* Add/Edit Reward Dialog */}
      <Dialog open={rewardOpen} onOpenChange={setRewardOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editReward ? "Edit Reward" : "Add Reward"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Name *</Label>
              <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Category</Label>
                <Select value={form.category} onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {REWARD_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>{CAT_LABELS[c] ?? c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Points Cost *</Label>
                <Input type="number" min={1} value={form.pointsCost}
                  onChange={(e) => setForm((f) => ({ ...f, pointsCost: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Limit per Guest</Label>
                <Input type="number" min={1} placeholder="Unlimited" value={form.limitPerGuest}
                  onChange={(e) => setForm((f) => ({ ...f, limitPerGuest: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Validity (days)</Label>
                <Input type="number" min={1} value={form.validityDays}
                  onChange={(e) => setForm((f) => ({ ...f, validityDays: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Description</Label>
              <Textarea rows={2} value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRewardOpen(false)}>Cancel</Button>
            <Button
              disabled={!form.name.trim() || !form.pointsCost || upsertReward.isPending}
              onClick={() => upsertReward.mutate({
                id: editReward?.id,
                name: form.name,
                description: form.description || undefined,
                category: form.category,
                pointsCost: parseInt(form.pointsCost),
                limitPerGuest: form.limitPerGuest ? parseInt(form.limitPerGuest) : undefined,
                validityDays: parseInt(form.validityDays) || 365,
                isActive: form.isActive,
              })}
            >
              {upsertReward.isPending ? "Saving…" : "Save Reward"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Redeem dialog */}
      <Dialog open={!!redeemOpen} onOpenChange={(o) => !o && setRedeemOpen(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Redeem: {redeemOpen?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="bg-indigo-50 rounded-lg p-3 text-sm text-indigo-800">
              Cost: <strong>{redeemOpen?.pointsCost?.toLocaleString()} points</strong>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Guest ID *</Label>
              <Input placeholder="Guest profile ID" value={redeemForm.guestId}
                onChange={(e) => setRedeemForm((f) => ({ ...f, guestId: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Notes</Label>
              <Input placeholder="Optional notes" value={redeemForm.notes}
                onChange={(e) => setRedeemForm((f) => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRedeemOpen(null)}>Cancel</Button>
            <Button
              disabled={!redeemForm.guestId.trim() || redeemReward.isPending}
              onClick={() => redeemReward.mutate({
                guestId: redeemForm.guestId,
                rewardId: redeemOpen?.id,
                notes: redeemForm.notes || undefined,
              })}
            >
              {redeemReward.isPending ? "Processing…" : "Confirm Redemption"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
