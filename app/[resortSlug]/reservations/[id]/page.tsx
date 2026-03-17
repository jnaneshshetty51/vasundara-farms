"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft,
  User,
  BedDouble,
  CreditCard,
  LogIn,
  LogOut,
  X,
  Star,
  Phone,
  Mail,
  Plus,
  Banknote,
} from "lucide-react";
import { format } from "date-fns";

// ─── Post Charge Dialog ───────────────────────────────────────────────────────
function PostChargeDialog({ folioId, onDone }: { folioId: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    type: "MISC",
    description: "",
    qty: "1",
    unitPrice: "",
    discount: "0",
  });

  const postCharge = api.folio.postCharge.useMutation({
    onSuccess: () => { toast.success("Charge posted"); setOpen(false); onDone(); },
    onError: (e) => toast.error(e.message),
  });

  const subtotal = (parseFloat(form.qty) || 0) * (parseFloat(form.unitPrice) || 0);
  const total = subtotal - (parseFloat(form.discount) || 0);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="border-indigo-200 text-indigo-700 hover:bg-indigo-50">
          <Plus className="h-3.5 w-3.5 mr-1.5" /> Post Charge
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Post Charge</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {["ROOM_CHARGE","FB_CHARGE","SPA","LAUNDRY","MINIBAR","TELEPHONE","TRANSPORT","EVENT","MISC","SERVICE_CHARGE"].map((t) => (
                <SelectItem key={t} value={t}>{t.replace(/_/g, " ")}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input placeholder="Description *" value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <Input type="number" placeholder="Qty" value={form.qty}
              onChange={(e) => setForm({ ...form, qty: e.target.value })} />
            <Input type="number" placeholder="Unit price ₹" value={form.unitPrice}
              onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} />
          </div>
          <Input type="number" placeholder="Discount ₹ (0)" value={form.discount}
            onChange={(e) => setForm({ ...form, discount: e.target.value })} />
          {form.unitPrice && (
            <div className="text-sm text-gray-600 bg-gray-50 rounded p-2 flex justify-between">
              <span>Total</span>
              <span className="font-semibold">₹{total.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
            </div>
          )}
          <Button className="w-full bg-indigo-600 hover:bg-indigo-700"
            disabled={!form.description || !form.unitPrice || postCharge.isPending}
            onClick={() => postCharge.mutate({
              folioId,
              type: form.type as any,
              description: form.description,
              qty: parseFloat(form.qty) || 1,
              unitPrice: parseFloat(form.unitPrice) || 0,
              discount: parseFloat(form.discount) || 0,
            })}>
            {postCharge.isPending ? "Posting..." : "Post Charge"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Add Payment Dialog ───────────────────────────────────────────────────────
function AddPaymentDialog({ folioId, balance, onDone }: { folioId: string; balance: number; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ method: "CASH", amount: "", reference: "", notes: "" });

  const addPayment = api.folio.addPayment.useMutation({
    onSuccess: () => { toast.success("Payment recorded"); setOpen(false); onDone(); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="bg-green-600 hover:bg-green-700">
          <Banknote className="h-3.5 w-3.5 mr-1.5" /> Add Payment
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Record Payment</DialogTitle></DialogHeader>
        <div className="space-y-3">
          {balance > 0 && (
            <div className="bg-red-50 border border-red-200 rounded p-2 text-sm text-red-700">
              Balance due: <strong>₹{balance.toLocaleString("en-IN")}</strong>
            </div>
          )}
          <Select value={form.method} onValueChange={(v) => setForm({ ...form, method: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {["CASH","CREDIT_CARD","DEBIT_CARD","UPI","BANK_TRANSFER","TRAVEL_AGENT_VOUCHER","CITY_LEDGER","STRIPE","COMPLIMENTARY"].map((m) => (
                <SelectItem key={m} value={m}>{m.replace(/_/g, " ")}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input type="number" placeholder={`Amount ₹${balance > 0 ? ` (due: ${balance.toFixed(2)})` : ""}`}
            value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          <Input placeholder="Transaction reference (optional)" value={form.reference}
            onChange={(e) => setForm({ ...form, reference: e.target.value })} />
          <Input placeholder="Notes (optional)" value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <Button className="w-full bg-green-600 hover:bg-green-700"
            disabled={!form.amount || parseFloat(form.amount) <= 0 || addPayment.isPending}
            onClick={() => addPayment.mutate({
              folioId,
              method: form.method as any,
              amount: parseFloat(form.amount) || 0,
              transactionRef: form.reference || undefined,
              notes: form.notes || undefined,
            })}>
            {addPayment.isPending ? "Recording..." : "Record Payment"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const STATUS_COLORS: Record<string, string> = {
  INQUIRY: "bg-gray-100 text-gray-700",
  CONFIRMED: "bg-blue-100 text-blue-700",
  CHECKED_IN: "bg-green-100 text-green-700",
  CHECKED_OUT: "bg-gray-100 text-gray-500",
  CANCELLED: "bg-red-100 text-red-700",
  NO_SHOW: "bg-orange-100 text-orange-700",
  WAITLISTED: "bg-yellow-100 text-yellow-700",
};

export default function ReservationDetailPage() {
  const params = useParams();
  const router = useRouter();
  const resortSlug = params.resortSlug as string;
  const id = params.id as string;

  const { data: _reservation, isLoading, refetch } = api.reservation.getById.useQuery({ id });
  // Cast to any to handle schema field name differences
  const reservation = _reservation as any;

  const checkIn = api.reservation.checkIn.useMutation({
    onSuccess: () => { toast.success("Guest checked in"); void refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const checkOut = api.reservation.checkOut.useMutation({
    onSuccess: () => { toast.success("Guest checked out"); void refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const cancel = api.reservation.cancel.useMutation({
    onSuccess: () => { toast.success("Reservation cancelled"); void refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const markNoShow = api.reservation.markNoShow.useMutation({
    onSuccess: () => { toast.success("Marked as no-show"); void refetch(); },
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

  if (!reservation) {
    return (
      <div className="text-center py-16">
        <p className="text-gray-500">Reservation not found</p>
        <Button asChild className="mt-4" variant="outline">
          <Link href={`/${resortSlug}/reservations`}>Back to reservations</Link>
        </Button>
      </div>
    );
  }

  const firstRoom = reservation.reservationRooms[0];
  const checkInDate = firstRoom?.checkInDate ? new Date(firstRoom.checkInDate) : null;
  const checkOutDate = firstRoom?.checkOutDate ? new Date(firstRoom.checkOutDate) : null;
  const nights = checkInDate && checkOutDate
    ? Math.ceil((checkOutDate.getTime() - checkInDate.getTime()) / 86400000)
    : 0;

  const primaryFolio = reservation.folios.find((f: any) => f.type === "PRIMARY");
  const totalPayments = primaryFolio?.payments.reduce((s: number, p: any) => s + Number(p.amount), 0) ?? 0;
  const totalCharges = primaryFolio?.items.reduce((s: number, i: any) => s + Number(i.total), 0) ?? 0;
  const balance = totalCharges - totalPayments;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href={`/${resortSlug}/reservations`}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-gray-900 font-mono">{reservation.confirmationNo}</h2>
            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[reservation.status]}`}>
              {reservation.status.replace(/_/g, " ")}
            </span>
            {reservation.guest.isVIP && (
              <span className="inline-flex items-center gap-1 text-amber-500 text-xs font-medium">
                <Star className="h-3 w-3 fill-amber-500" /> VIP Guest
              </span>
            )}
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            Created {format(new Date(reservation.createdAt), "dd MMM yyyy, hh:mm a")}
          </p>
        </div>

        {/* Action buttons */}
        <div className="flex gap-2">
          {reservation.status === "CONFIRMED" && (
            <>
              <Button
                size="sm"
                className="bg-green-600 hover:bg-green-700"
                onClick={() => checkIn.mutate({ reservationId: id })}
                disabled={checkIn.isPending}
              >
                <LogIn className="h-4 w-4 mr-1.5" />
                Check In
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => markNoShow.mutate({ reservationId: id })}
                disabled={markNoShow.isPending}
              >
                No Show
              </Button>
            </>
          )}
          {reservation.status === "CHECKED_IN" && (
            <Button
              size="sm"
              className="bg-orange-600 hover:bg-orange-700"
              onClick={() => checkOut.mutate({ reservationId: id })}
              disabled={checkOut.isPending}
            >
              <LogOut className="h-4 w-4 mr-1.5" />
              Check Out
            </Button>
          )}
          {["CONFIRMED", "INQUIRY", "WAITLISTED"].includes(reservation.status) && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="sm" variant="destructive">
                  <X className="h-4 w-4 mr-1.5" />
                  Cancel
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Cancel Reservation?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will cancel reservation {reservation.confirmationNo}. This action cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep Reservation</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-red-600 hover:bg-red-700"
                    onClick={() => cancel.mutate({ reservationId: id })}
                  >
                    Cancel Reservation
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Guest</p>
            <p className="font-semibold text-gray-900 mt-1">
              {reservation.guest.firstName} {reservation.guest.lastName}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Dates</p>
            <p className="font-semibold text-gray-900 mt-1">
              {checkInDate ? format(checkInDate, "dd MMM") : "—"} → {checkOutDate ? format(checkOutDate, "dd MMM yyyy") : "—"}
            </p>
            <p className="text-xs text-gray-400">{nights} night{nights !== 1 ? "s" : ""}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Total Amount</p>
            <p className="font-semibold text-gray-900 mt-1">₹{Number(reservation.totalAmount).toLocaleString("en-IN")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Balance Due</p>
            <p className={`font-semibold mt-1 ${balance > 0 ? "text-red-600" : "text-green-600"}`}>
              ₹{Math.abs(balance).toLocaleString("en-IN")} {balance < 0 ? "(Credit)" : ""}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main content tabs */}
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="rooms">Rooms</TabsTrigger>
          <TabsTrigger value="folio">Folio</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4 mt-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Guest info */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <User className="h-4 w-4" /> Guest Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold">
                    {reservation.guest.firstName[0]}{reservation.guest.lastName[0]}
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">
                      {reservation.guest.firstName} {reservation.guest.lastName}
                    </p>
                    {reservation.guest.isVIP && (
                      <Badge className="bg-amber-100 text-amber-700 border-amber-200 text-xs">★ VIP</Badge>
                    )}
                  </div>
                </div>
                <Separator />
                {reservation.guest.phone && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Phone className="h-3.5 w-3.5 text-gray-400" />
                    {reservation.guest.phone}
                  </div>
                )}
                {reservation.guest.email && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Mail className="h-3.5 w-3.5 text-gray-400" />
                    {reservation.guest.email}
                  </div>
                )}
                {reservation.guest.preferences.length > 0 && (
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Preferences</p>
                    <div className="flex flex-wrap gap-1">
                      {reservation.guest.preferences.map((p: any) => (
                        <span key={p.id} className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                          {p.category}: {p.preference}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {reservation.specialRequests && (
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Special Requests</p>
                    <p className="text-sm text-gray-600 bg-yellow-50 border border-yellow-100 rounded px-3 py-2">
                      {reservation.specialRequests}
                    </p>
                  </div>
                )}
                {reservation.guestRequests && reservation.guestRequests.length > 0 && (
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Guest Requests</p>
                    {reservation.guestRequests.map((req: any) => (
                      <p key={req.id} className="text-sm text-gray-600 bg-blue-50 border border-blue-100 rounded px-3 py-2 mt-1">
                        {req.notes ?? req.type}
                      </p>
                    ))}
                  </div>
                )}
                <Button asChild variant="outline" size="sm" className="w-full">
                  <Link href={`/${resortSlug}/guests/${reservation.guest.id}`}>
                    View Full Guest Profile
                  </Link>
                </Button>
              </CardContent>
            </Card>

            {/* Booking info */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <BedDouble className="h-4 w-4" /> Booking Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {[
                  { label: "Source", value: reservation.source.replace(/_/g, " ") },
                  { label: "Status", value: reservation.status.replace(/_/g, " ") },
                  { label: "Check-in", value: checkInDate ? format(checkInDate, "dd MMM yyyy") : "—" },
                  { label: "Check-out", value: checkOutDate ? format(checkOutDate, "dd MMM yyyy") : "—" },
                  { label: "Actual Check-in", value: reservation.checkedInAt ? format(new Date(reservation.checkedInAt), "dd MMM yyyy, hh:mm a") : "—" },
                  { label: "Actual Check-out", value: reservation.checkedOutAt ? format(new Date(reservation.checkedOutAt), "dd MMM yyyy, hh:mm a") : "—" },
                  { label: "Deposit Paid", value: `₹${Number(reservation.depositPaid ?? 0).toLocaleString("en-IN")}` },
                ].map(({ label, value }) => (
                  <div key={label} className="flex justify-between py-1 border-b border-gray-50 last:border-0">
                    <span className="text-gray-500">{label}</span>
                    <span className="font-medium text-gray-800">{value}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="rooms" className="mt-4 space-y-3">
          {reservation.reservationRooms.map((rr: any) => {
            const ciDate = rr.checkInDate ? new Date(rr.checkInDate) : null;
            const coDate = rr.checkOutDate ? new Date(rr.checkOutDate) : null;
            const n = ciDate && coDate
              ? Math.ceil((coDate.getTime() - ciDate.getTime()) / 86400000)
              : 0;

            return (
              <Card key={rr.id}>
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <p className="font-semibold text-gray-900">{rr.roomType.name}</p>
                      {rr.room ? (
                        <p className="text-sm text-gray-500">
                          Room #{rr.room.number}
                          {rr.room.floor?.building && ` · ${rr.room.floor.building.name}`}
                        </p>
                      ) : (
                        <span className="text-xs text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full">
                          Room not assigned
                        </span>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-gray-900">
                        ₹{Number(rr.ratePerNight).toLocaleString("en-IN")}/night
                      </p>
                      <p className="text-xs text-gray-400">{n} nights · ₹{(n * Number(rr.ratePerNight)).toLocaleString("en-IN")}</p>
                    </div>
                  </div>
                  <Separator className="my-3" />
                  <div className="flex gap-6 text-sm text-gray-500">
                    <span>{ciDate ? format(ciDate, "dd MMM yyyy") : "—"} → {coDate ? format(coDate, "dd MMM yyyy") : "—"}</span>
                    <span>{rr.adults} adult{rr.adults !== 1 ? "s" : ""}{rr.children > 0 ? `, ${rr.children} child${rr.children !== 1 ? "ren" : ""}` : ""}</span>
                    {rr.ratePlan && <span>{rr.ratePlan.name}</span>}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        <TabsContent value="folio" className="mt-4">
          {primaryFolio ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <CreditCard className="h-4 w-4" /> Folio
                  <Badge variant="outline" className="ml-1">
                    {primaryFolio.status}
                  </Badge>
                  {primaryFolio.status === "OPEN" && (
                    <div className="ml-auto flex gap-2">
                      <PostChargeDialog folioId={primaryFolio.id} onDone={() => void refetch()} />
                      <AddPaymentDialog folioId={primaryFolio.id} balance={balance} onDone={() => void refetch()} />
                    </div>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {primaryFolio.items.length === 0 ? (
                  <p className="text-center text-gray-400 py-8 text-sm">No charges posted yet.</p>
                ) : (
                  <div className="space-y-1">
                    {primaryFolio.items.map((item: any) => (
                      <div key={item.id} className="flex justify-between items-center py-2 border-b last:border-0 text-sm">
                        <div>
                          <p className="font-medium text-gray-800">{item.description}</p>
                          <p className="text-xs text-gray-400">
                            {format(new Date(item.postedAt ?? item.createdAt), "dd MMM · hh:mm a")} · {item.type.replace(/_/g, " ")}
                          </p>
                        </div>
                        <span className={Number(item.total) < 0 ? "text-green-600 font-semibold" : "text-gray-900 font-medium"}>
                          ₹{Number(item.total).toLocaleString("en-IN")}
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between pt-3 font-semibold text-gray-900">
                      <span>Total Charges</span>
                      <span>₹{totalCharges.toLocaleString("en-IN")}</span>
                    </div>
                    {primaryFolio.payments.length > 0 && (
                      <div className="mt-2 space-y-1">
                        <p className="text-xs text-gray-400 uppercase tracking-wide">Payments</p>
                        {primaryFolio.payments.map((p: any) => (
                          <div key={p.id} className="flex justify-between text-sm text-green-700">
                            <span>{p.method.replace(/_/g, " ")} {p.transactionRef ? `· ${p.transactionRef}` : ""}</span>
                            <span>−₹{Number(p.amount).toLocaleString("en-IN")}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex justify-between text-green-600 font-medium">
                      <span>Total Paid</span>
                      <span>−₹{totalPayments.toLocaleString("en-IN")}</span>
                    </div>
                    <Separator />
                    <div className={`flex justify-between font-bold text-lg ${balance > 0 ? "text-red-600" : "text-green-600"}`}>
                      <span>Balance Due</span>
                      <span>₹{Math.abs(balance).toLocaleString("en-IN")}</span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <p className="text-center text-gray-400 py-8">No folio found</p>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
