"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";

const STEPS = [
  { num: 1, label: "Search" }, { num: 2, label: "Rooms" },
  { num: 3, label: "Extras" }, { num: 4, label: "Details" }, { num: 5, label: "Payment" },
];

function StepBar({ current }: { current: number }) {
  return (
    <div className="flex items-center justify-center gap-0 mb-8">
      {STEPS.map((s, i) => (
        <div key={s.num} className="flex items-center">
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors
            ${s.num === current ? "bg-indigo-600 text-white"
              : s.num < current ? "bg-indigo-100 text-indigo-700"
              : "bg-slate-100 text-slate-400"}`}>
            <span className="w-4 h-4 rounded-full flex items-center justify-center bg-white/20 text-[10px] font-bold">
              {s.num < current ? "✓" : s.num}
            </span>
            <span className="hidden sm:inline">{s.label}</span>
          </div>
          {i < STEPS.length - 1 && (
            <div className={`w-6 h-0.5 ${s.num < current ? "bg-indigo-300" : "bg-slate-200"}`} />
          )}
        </div>
      ))}
    </div>
  );
}

export default function DetailsPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();
  const router = useRouter();
  const sp = useSearchParams();

  const checkIn = sp.get("checkIn") ?? "";
  const checkOut = sp.get("checkOut") ?? "";
  const adults = sp.get("adults") ?? "1";
  const children = sp.get("children") ?? "0";
  const roomTypeId = sp.get("roomTypeId") ?? "";
  const roomTypeName = sp.get("roomTypeName") ?? "";
  const ratePlanId = sp.get("ratePlanId") ?? "";
  const ratePerNight = parseFloat(sp.get("ratePerNight") ?? "0");
  const subtotal = parseFloat(sp.get("subtotal") ?? "0");
  const extrasParam = sp.get("extras") ?? "[]";

  const nights = checkIn && checkOut
    ? Math.max(1, Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86_400_000))
    : 1;

  const [form, setForm] = useState({
    firstName: "", lastName: "", email: "", phone: "", nationality: "", specialRequests: "",
  });
  const [promoCode, setPromoCode] = useState("");
  const [promoResult, setPromoResult] = useState<{ valid: boolean; discountAmount?: number; description?: string; promoCodeId?: string; error?: string } | null>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!roomTypeId) router.push(`/book/${resortSlug}`);
  }, [roomTypeId, resortSlug, router]);

  const discountAmount = promoResult?.valid ? (promoResult.discountAmount ?? 0) : 0;
  const taxable = subtotal - discountAmount;
  const taxAmount = Math.round(taxable * 0.18 * 100) / 100;
  const total = taxable + taxAmount;

  const checkPromo = async () => {
    if (!promoCode.trim()) return;
    setCheckingPromo(true);
    setPromoResult(null);
    try {
      const res = await fetch(`/api/booking/${resortSlug}/promo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: promoCode, subtotal, nights, roomTypeId }),
      });
      const data = await res.json();
      setPromoResult(data);
    } catch {
      setPromoResult({ valid: false, error: "Failed to check promo code" });
    } finally {
      setCheckingPromo(false);
    }
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.firstName.trim()) e.firstName = "Required";
    if (!form.lastName.trim()) e.lastName = "Required";
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = "Valid email required";
    if (!form.phone.trim()) e.phone = "Required";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleContinue = async () => {
    if (!validate()) return;
    setSubmitting(true);

    try {
      const res = await fetch(`/api/booking/${resortSlug}/reserve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          checkIn, checkOut, nights, adults: parseInt(adults), children: parseInt(children),
          selectedRoomTypeId: roomTypeId,
          selectedRoomTypeName: roomTypeName,
          selectedRatePlanId: ratePlanId || null,
          extras: JSON.parse(extrasParam),
          guestFirstName: form.firstName,
          guestLastName: form.lastName,
          guestEmail: form.email,
          guestPhone: form.phone,
          guestNationality: form.nationality || null,
          specialRequests: form.specialRequests || null,
          promoCodeId: promoResult?.promoCodeId ?? null,
          promoCodeText: promoResult?.valid ? promoCode : null,
          subtotal,
          discountAmount,
          taxAmount,
          total,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.sessionToken) {
        alert(data.error ?? "Something went wrong. Please try again.");
        return;
      }

      const qs = new URLSearchParams({
        sessionToken: data.sessionToken,
        clientSecret: data.clientSecret,
        total: String(data.total),
      }).toString();
      router.push(`/book/${resortSlug}/payment?${qs}`);
    } catch {
      alert("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const field = (k: keyof typeof form) => ({
    value: form[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm(f => ({ ...f, [k]: e.target.value })),
    className: `w-full rounded-lg border px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500
      ${errors[k] ? "border-red-400" : "border-slate-300"}`,
  });

  return (
    <div>
      <StepBar current={4} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold text-slate-900">Your Details</h2>
              <button onClick={() => router.back()} className="text-xs text-indigo-600 hover:underline">← Back</button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-slate-700">First Name *</label>
                  <input type="text" placeholder="John" {...field("firstName")} />
                  {errors.firstName && <p className="text-xs text-red-500">{errors.firstName}</p>}
                </div>
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-slate-700">Last Name *</label>
                  <input type="text" placeholder="Doe" {...field("lastName")} />
                  {errors.lastName && <p className="text-xs text-red-500">{errors.lastName}</p>}
                </div>
                <div className="space-y-1.5 col-span-2">
                  <label className="block text-sm font-medium text-slate-700">Email *</label>
                  <input type="email" placeholder="john@example.com" {...field("email")} />
                  {errors.email && <p className="text-xs text-red-500">{errors.email}</p>}
                </div>
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-slate-700">Phone *</label>
                  <input type="tel" placeholder="+91 98765 43210" {...field("phone")} />
                  {errors.phone && <p className="text-xs text-red-500">{errors.phone}</p>}
                </div>
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-slate-700">Nationality</label>
                  <input type="text" placeholder="Indian" {...field("nationality")} />
                </div>
                <div className="space-y-1.5 col-span-2">
                  <label className="block text-sm font-medium text-slate-700">Special Requests</label>
                  <textarea rows={3} placeholder="High floor, extra pillows, anniversary setup…"
                    value={form.specialRequests}
                    onChange={e => setForm(f => ({ ...f, specialRequests: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none" />
                </div>
              </div>
            </div>
          </div>

          {/* Promo Code */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h3 className="font-semibold text-slate-900 mb-3">Promo Code</h3>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Enter promo code"
                value={promoCode}
                onChange={e => { setPromoCode(e.target.value.toUpperCase()); setPromoResult(null); }}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 uppercase"
              />
              <button
                onClick={checkPromo}
                disabled={!promoCode.trim() || checkingPromo}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-900 disabled:bg-slate-200 text-white text-sm font-medium rounded-lg transition-colors"
              >
                {checkingPromo ? "..." : "Apply"}
              </button>
            </div>
            {promoResult && (
              <div className={`mt-2 text-sm flex items-center gap-2 ${promoResult.valid ? "text-emerald-700" : "text-red-600"}`}>
                <span>{promoResult.valid ? "✓" : "✗"}</span>
                <span>
                  {promoResult.valid
                    ? `${promoResult.description ?? "Discount applied"} — saving ₹${promoResult.discountAmount?.toLocaleString()}`
                    : promoResult.error}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Order Summary */}
        <div className="lg:col-span-1">
          <div className="sticky top-24 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-semibold text-slate-900">Order Summary</h3>
            <div className="text-sm space-y-1.5 text-slate-600">
              <div className="flex justify-between">
                <span>{roomTypeName}</span>
                <span>₹{subtotal.toLocaleString()}</span>
              </div>
              <div className="text-xs text-slate-400 flex justify-between">
                <span>₹{ratePerNight.toLocaleString()} × {nights} nights</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Promo ({promoCode})</span>
                  <span>−₹{discountAmount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-500">
                <span>GST (18%)</span>
                <span>₹{taxAmount.toLocaleString()}</span>
              </div>
            </div>
            <div className="border-t border-slate-100 pt-3 flex justify-between font-bold text-lg text-slate-900">
              <span>Total</span>
              <span>₹{total.toLocaleString()}</span>
            </div>

            <button
              onClick={handleContinue}
              disabled={submitting}
              className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-semibold py-3 rounded-xl text-sm transition-colors"
            >
              {submitting ? "Processing…" : "Proceed to Payment →"}
            </button>

            <div className="text-center text-xs text-slate-400 space-y-0.5">
              <p>🔒 Secure payment via Stripe</p>
              <p>Your card will be charged ₹{total.toLocaleString()}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
