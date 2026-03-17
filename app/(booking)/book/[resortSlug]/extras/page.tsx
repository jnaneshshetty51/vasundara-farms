"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";

const STEPS = [
  { num: 1, label: "Search" },
  { num: 2, label: "Rooms" },
  { num: 3, label: "Extras" },
  { num: 4, label: "Details" },
  { num: 5, label: "Payment" },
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

interface Extra {
  id: string;
  icon: string;
  title: string;
  description: string;
  price: number;
  unit: string;
  category: "MEAL" | "TRANSFER" | "UPGRADE" | "EXPERIENCE";
}

// Static upsell catalog — in production these could be fetched from the DB (SpaService, EventBooking, etc.)
const EXTRAS: Extra[] = [
  { id: "early_checkin", icon: "🌅", title: "Early Check-in (10 AM)", description: "Guaranteed room access from 10 AM instead of standard check-in time", price: 1500, unit: "per booking", category: "UPGRADE" },
  { id: "late_checkout", icon: "🌙", title: "Late Check-out (2 PM)", description: "Extend your stay until 2 PM with a guaranteed late check-out", price: 1500, unit: "per booking", category: "UPGRADE" },
  { id: "airport_pickup", icon: "✈️", title: "Airport Transfer", description: "AC sedan pickup from the nearest airport", price: 2500, unit: "per trip", category: "TRANSFER" },
  { id: "breakfast", icon: "☕", title: "Breakfast Package", description: "Continental & Indian breakfast for all guests each morning", price: 800, unit: "per person / night", category: "MEAL" },
  { id: "honeymoon", icon: "🌹", title: "Honeymoon Décor", description: "Rose petals, candles & a bottle of bubbly waiting in your room", price: 3500, unit: "per booking", category: "EXPERIENCE" },
  { id: "spa_couple", icon: "💆", title: "Couple Spa Session", description: "60-minute relaxation massage for two at our spa", price: 4500, unit: "per couple", category: "EXPERIENCE" },
];

export default function ExtrasPage() {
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

  const nights = checkIn && checkOut
    ? Math.max(1, Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86_400_000))
    : 1;

  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!roomTypeId) router.push(`/book/${resortSlug}`);
  }, [roomTypeId, resortSlug, router]);

  const toggle = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const extrasTotal = EXTRAS.filter(e => selected.has(e.id)).reduce((sum, e) => sum + e.price, 0);
  const newSubtotal = subtotal + extrasTotal;

  const handleContinue = () => {
    const extrasJson = JSON.stringify(
      EXTRAS.filter(e => selected.has(e.id)).map(e => ({ id: e.id, title: e.title, price: e.price }))
    );
    const qs = new URLSearchParams({
      checkIn, checkOut, adults, children,
      roomTypeId, roomTypeName, ratePlanId,
      ratePerNight: String(ratePerNight),
      subtotal: String(newSubtotal),
      extras: extrasJson,
    }).toString();
    router.push(`/book/${resortSlug}/details?${qs}`);
  };

  return (
    <div>
      <StepBar current={3} />

      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-slate-900">Enhance Your Stay</h2>
        <button onClick={() => router.back()} className="text-xs text-indigo-600 hover:underline">← Back</button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          {(["UPGRADE", "MEAL", "TRANSFER", "EXPERIENCE"] as const).map((cat) => {
            const items = EXTRAS.filter(e => e.category === cat);
            const catLabel: Record<string, string> = {
              UPGRADE: "Room Upgrades", MEAL: "Meal Packages",
              TRANSFER: "Transfers", EXPERIENCE: "Experiences",
            };
            return (
              <div key={cat}>
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">{catLabel[cat]}</h3>
                <div className="space-y-2">
                  {items.map((extra) => {
                    const checked = selected.has(extra.id);
                    return (
                      <button
                        key={extra.id}
                        onClick={() => toggle(extra.id)}
                        className={`w-full text-left bg-white rounded-xl border transition-all p-4 flex gap-3
                          ${checked ? "border-indigo-400 ring-1 ring-indigo-400 bg-indigo-50" : "border-slate-200 hover:border-slate-300"}`}
                      >
                        <div className="text-2xl flex-shrink-0">{extra.icon}</div>
                        <div className="flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-sm text-slate-900">{extra.title}</p>
                            <div className="text-right flex-shrink-0">
                              <p className="font-bold text-sm text-slate-900">₹{extra.price.toLocaleString()}</p>
                              <p className="text-xs text-slate-400">{extra.unit}</p>
                            </div>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">{extra.description}</p>
                        </div>
                        <div className={`w-5 h-5 rounded-full border-2 flex-shrink-0 self-center transition-all
                          ${checked ? "bg-indigo-600 border-indigo-600" : "border-slate-300"}`}>
                          {checked && <span className="text-white text-[10px] flex items-center justify-center h-full">✓</span>}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Summary */}
        <div className="lg:col-span-1">
          <div className="sticky top-24 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-semibold text-slate-900">Booking Summary</h3>
            <div className="text-sm text-slate-600 space-y-1">
              <div className="flex justify-between">
                <span>{roomTypeName}</span>
                <span>₹{subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-400">
                <span>₹{ratePerNight.toLocaleString()} × {nights} nights</span>
              </div>
              {selected.size > 0 && EXTRAS.filter(e => selected.has(e.id)).map(e => (
                <div key={e.id} className="flex justify-between text-emerald-700">
                  <span>+ {e.title}</span>
                  <span>₹{e.price.toLocaleString()}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-slate-100 pt-3 flex justify-between font-bold text-slate-900">
              <span>Subtotal</span>
              <span>₹{newSubtotal.toLocaleString()}</span>
            </div>
            <p className="text-xs text-slate-400">+ taxes & fees at checkout</p>

            <button
              onClick={handleContinue}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 rounded-xl text-sm transition-colors"
            >
              Continue →
            </button>
            <button
              onClick={handleContinue}
              className="w-full text-xs text-slate-400 hover:text-slate-600 py-1"
            >
              Skip — no extras
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
