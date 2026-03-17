"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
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
import {
  ArrowLeft,
  Star,
  ShieldAlert,
  Phone,
  Mail,
  Globe,
  Calendar,
  CalendarDays,
  Award,
  Plus,
} from "lucide-react";
import { format } from "date-fns";
import { type LoyaltyTier } from "@prisma/client";

const TIER_COLORS: Record<LoyaltyTier, string> = {
  STANDARD: "bg-gray-100 text-gray-600",
  SILVER: "bg-slate-100 text-slate-600",
  GOLD: "bg-amber-100 text-amber-700",
  PLATINUM: "bg-purple-100 text-purple-700",
  DIAMOND: "bg-sky-100 text-sky-700",
};

const TRANSACTION_COLORS: Record<string, string> = {
  EARN_STAY: "text-green-600",
  EARN_FB: "text-green-600",
  EARN_SPA: "text-green-600",
  EARN_EVENT: "text-green-600",
  BONUS: "text-green-600",
  REDEEM: "text-red-600",
  EXPIRE: "text-orange-600",
  ADJUST: "text-blue-600",
};

export default function GuestDetailPage() {
  const params = useParams();
  const resortSlug = params.resortSlug as string;
  const id = params.id as string;

  const { data: _guest, isLoading, refetch } = api.guest.getById.useQuery({ id });
  // Cast to any to handle schema field differences
  const guest = _guest as any;

  const toggleVIP = api.guest.toggleVIP.useMutation({
    onSuccess: () => { toast.success("VIP status updated"); void refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const toggleBlacklist = api.guest.toggleBlacklist.useMutation({
    onSuccess: () => { toast.success("Blacklist status updated"); void refetch(); },
    onError: (e) => toast.error(e.message),
  });

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 bg-gray-100 rounded w-64" />
        <div className="h-48 bg-gray-100 rounded" />
      </div>
    );
  }

  if (!guest) {
    return (
      <div className="text-center py-16">
        <p className="text-gray-500">Guest not found</p>
        <Button asChild className="mt-4" variant="outline">
          <Link href={`/${resortSlug}/guests`}>Back to guests</Link>
        </Button>
      </div>
    );
  }

  const totalSpend = guest.reservations.reduce(
    (sum: number, r: any) => sum + Number(r.totalAmount ?? 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href={`/${resortSlug}/guests`}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="flex items-center gap-4 flex-1">
          <div className="h-14 w-14 rounded-full bg-indigo-600 flex items-center justify-center text-white text-xl font-bold">
            {guest.firstName[0]}{guest.lastName[0]}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-gray-900">
                {guest.firstName} {guest.lastName}
              </h2>
              {guest.isVIP && (
                <span className="inline-flex items-center gap-1 text-amber-500 text-sm font-medium">
                  <Star className="h-4 w-4 fill-amber-500" /> VIP
                </span>
              )}
              {guest.isBlacklisted && (
                <Badge variant="destructive" className="text-xs">Blacklisted</Badge>
              )}
            </div>
            <div className="flex items-center gap-3 mt-0.5">
              <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${TIER_COLORS[guest.loyaltyTier as LoyaltyTier]}`}>
                {guest.loyaltyTier}
              </span>
              <span className="text-sm text-gray-400">{guest.loyaltyPoints.toLocaleString("en-IN")} points</span>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => toggleVIP.mutate({ id })}
            disabled={toggleVIP.isPending}
            className={guest.isVIP ? "border-amber-300 text-amber-700" : ""}
          >
            <Star className="h-3.5 w-3.5 mr-1.5" />
            {guest.isVIP ? "Remove VIP" : "Mark VIP"}
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className={guest.isBlacklisted ? "border-red-300 text-red-700" : ""}
              >
                <ShieldAlert className="h-3.5 w-3.5 mr-1.5" />
                {guest.isBlacklisted ? "Unblacklist" : "Blacklist"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {guest.isBlacklisted ? "Remove from blacklist?" : "Blacklist this guest?"}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {guest.isBlacklisted
                    ? "This will allow the guest to make new reservations."
                    : "Blacklisted guests cannot make new reservations."}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className={guest.isBlacklisted ? "" : "bg-red-600 hover:bg-red-700"}
                  onClick={() => toggleBlacklist.mutate({ id })}
                >
                  Confirm
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button asChild size="sm" className="bg-indigo-600 hover:bg-indigo-700">
            <Link href={`/${resortSlug}/reservations/new`}>
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              New Reservation
            </Link>
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Total Stays", value: guest._count?.reservations ?? 0, icon: CalendarDays },
          { label: "Loyalty Points", value: guest.loyaltyPoints.toLocaleString("en-IN"), icon: Award },
          { label: "Total Spend", value: `₹${totalSpend.toLocaleString("en-IN")}`, icon: Calendar },
          { label: "Tier", value: guest.loyaltyTier, icon: Star },
        ].map(({ label, value, icon: Icon }) => (
          <Card key={label}>
            <CardContent className="pt-4 pb-4 flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-indigo-50 flex items-center justify-center">
                <Icon className="h-4 w-4 text-indigo-600" />
              </div>
              <div>
                <p className="text-xs text-gray-500">{label}</p>
                <p className="font-semibold text-gray-900 text-sm">{value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="stays">Stay History</TabsTrigger>
          <TabsTrigger value="preferences">Preferences</TabsTrigger>
          <TabsTrigger value="loyalty">Loyalty</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="mt-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Personal Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {[
                  { label: "Full Name", value: `${guest.firstName} ${guest.lastName}` },
                  { label: "Email", value: guest.email ?? "—" },
                  { label: "Phone", value: guest.phone ?? "—" },
                  { label: "Nationality", value: guest.nationality ?? "—" },
                  { label: "Date of Birth", value: guest.dateOfBirth ? format(new Date(guest.dateOfBirth), "dd MMM yyyy") : "—" },
                  { label: "Gender", value: guest.gender ?? "—" },
                ].map(({ label, value }) => (
                  <div key={label} className="flex justify-between py-1.5 border-b border-gray-50 last:border-0">
                    <span className="text-gray-500">{label}</span>
                    <span className="font-medium text-gray-800 text-right max-w-[60%]">{value}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Identity & Address</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {[
                  { label: "Doc Type", value: guest.documentType ?? "—" },
                  { label: "Doc Number", value: guest.documentNo ?? "—" },
                  { label: "Doc Expiry", value: guest.documentExpiry ? format(new Date(guest.documentExpiry), "dd MMM yyyy") : "—" },
                  { label: "Address", value: guest.address ?? "—" },
                  { label: "City", value: guest.city ?? "—" },
                  { label: "Country", value: guest.country ?? "—" },
                ].map(({ label, value }) => (
                  <div key={label} className="flex justify-between py-1.5 border-b border-gray-50 last:border-0">
                    <span className="text-gray-500">{label}</span>
                    <span className="font-medium text-gray-800 text-right max-w-[60%]">{value}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            {guest.notes && (
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle className="text-base">Internal Notes</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-gray-600 bg-yellow-50 border border-yellow-100 rounded px-4 py-3">
                    {guest.notes}
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="stays" className="mt-4 space-y-3">
          {guest.reservations.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-gray-400">No stays yet</CardContent>
            </Card>
          ) : (
            guest.reservations.map((res: any) => {
              const firstRoom = res.reservationRooms[0];
              return (
                <Card key={res.id}>
                  <CardContent className="pt-4 pb-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <Link
                          href={`/${resortSlug}/reservations/${res.id}`}
                          className="font-mono text-sm text-indigo-600 hover:underline font-semibold"
                        >
                          {res.confirmationNo}
                        </Link>
                        <p className="text-sm text-gray-500 mt-0.5">
                          {res.reservationRooms.map((rr: any) => rr.roomType.name).join(", ")}
                        </p>
                        {firstRoom && (
                          <p className="text-xs text-gray-400 mt-0.5">
                            {format(new Date(firstRoom.checkInDate), "dd MMM yyyy")} →{" "}
                            {format(new Date(firstRoom.checkOutDate), "dd MMM yyyy")}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          res.status === "CHECKED_IN" ? "bg-green-100 text-green-700" :
                          res.status === "CHECKED_OUT" ? "bg-gray-100 text-gray-600" :
                          res.status === "CONFIRMED" ? "bg-blue-100 text-blue-700" :
                          "bg-red-100 text-red-700"
                        }`}>
                          {res.status.replace(/_/g, " ")}
                        </span>
                        <p className="text-sm font-semibold text-gray-900 mt-1">
                          ₹{Number(res.totalAmount).toLocaleString("en-IN")}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="preferences" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Guest Preferences</CardTitle>
            </CardHeader>
            <CardContent>
              {guest.preferences.length === 0 ? (
                <p className="text-sm text-gray-400 py-4 text-center">No preferences recorded</p>
              ) : (
                <div className="space-y-2">
                  {guest.preferences.map((p: any) => (
                    <div key={p.id} className="flex items-center justify-between py-2 border-b last:border-0">
                      <span className="text-sm text-gray-500 capitalize">{p.category.replace(/_/g, " ")}</span>
                      <span className="text-sm font-medium text-gray-800">{p.preference}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="loyalty" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Loyalty Account</CardTitle>
                <div className={`px-3 py-1 rounded-full text-sm font-medium ${TIER_COLORS[guest.loyaltyTier as LoyaltyTier]}`}>
                  {guest.loyaltyTier} — {guest.loyaltyPoints.toLocaleString("en-IN")} pts
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {/* Tier progress */}
              <div className="grid grid-cols-5 gap-1 mb-6">
                {(["STANDARD", "SILVER", "GOLD", "PLATINUM", "DIAMOND"] as LoyaltyTier[]).map((tier) => {
                  const thresholds: Record<LoyaltyTier, string> = {
                    STANDARD: "0", SILVER: "5K", GOLD: "10K", PLATINUM: "25K", DIAMOND: "50K",
                  };
                  const active = guest.loyaltyTier === tier;
                  return (
                    <div key={tier} className={`text-center p-2 rounded-lg text-xs ${active ? TIER_COLORS[tier] + " ring-2 ring-offset-1 ring-current" : "bg-gray-50 text-gray-400"}`}>
                      <p className="font-semibold">{tier}</p>
                      <p>{thresholds[tier]} pts</p>
                    </div>
                  );
                })}
              </div>
              <Separator className="mb-4" />
              {guest.loyaltyTransactions.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-4">No transactions yet</p>
              ) : (
                <div className="space-y-2">
                  {guest.loyaltyTransactions.map((tx: any) => (
                    <div key={tx.id} className="flex items-center justify-between py-2 border-b last:border-0">
                      <div>
                        <p className="text-sm font-medium text-gray-800">
                          {tx.type.replace(/_/g, " ")}
                        </p>
                        <p className="text-xs text-gray-400">
                          {format(new Date(tx.createdAt), "dd MMM yyyy")}
                          {tx.description && ` · ${tx.description}`}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className={`text-sm font-semibold ${TRANSACTION_COLORS[tx.type] ?? "text-gray-700"}`}>
                          {tx.points > 0 ? "+" : ""}{tx.points.toLocaleString("en-IN")} pts
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
