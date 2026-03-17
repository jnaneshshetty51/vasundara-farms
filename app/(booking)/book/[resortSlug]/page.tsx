"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";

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
            ${s.num === current
              ? "bg-indigo-600 text-white"
              : s.num < current
                ? "bg-indigo-100 text-indigo-700"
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

export default function BookingSearchPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();
  const router = useRouter();

  const today = new Date().toISOString().split("T")[0];
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().split("T")[0];

  const [checkIn, setCheckIn] = useState(today);
  const [checkOut, setCheckOut] = useState(tomorrow);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);

  const nights = checkIn && checkOut
    ? Math.max(1, Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86_400_000))
    : 1;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const qs = new URLSearchParams({
      checkIn, checkOut,
      adults: String(adults),
      children: String(children),
    }).toString();
    router.push(`/book/${resortSlug}/rooms?${qs}`);
  };

  return (
    <div>
      <StepBar current={1} />

      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-slate-900">Check Availability</h1>
          <p className="text-slate-500 mt-2">Choose your dates to see available rooms</p>
        </div>

        <form onSubmit={handleSearch} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">Check-in</label>
              <input
                type="date" required
                min={today}
                value={checkIn}
                onChange={(e) => {
                  setCheckIn(e.target.value);
                  if (e.target.value >= checkOut) {
                    setCheckOut(new Date(new Date(e.target.value).getTime() + 86_400_000).toISOString().split("T")[0]);
                  }
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">Check-out</label>
              <input
                type="date" required
                min={checkIn || today}
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {checkIn && checkOut && nights > 0 && (
            <p className="text-center text-sm text-indigo-600 font-medium -mt-2">
              {nights} night{nights !== 1 ? "s" : ""}
            </p>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">Adults</label>
              <div className="flex items-center gap-3">
                <button type="button"
                  onClick={() => setAdults(a => Math.max(1, a - 1))}
                  className="w-9 h-9 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 font-bold">−</button>
                <span className="w-6 text-center font-semibold text-slate-800">{adults}</span>
                <button type="button"
                  onClick={() => setAdults(a => Math.min(10, a + 1))}
                  className="w-9 h-9 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 font-bold">+</button>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">Children</label>
              <div className="flex items-center gap-3">
                <button type="button"
                  onClick={() => setChildren(c => Math.max(0, c - 1))}
                  className="w-9 h-9 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 font-bold">−</button>
                <span className="w-6 text-center font-semibold text-slate-800">{children}</span>
                <button type="button"
                  onClick={() => setChildren(c => Math.min(6, c + 1))}
                  className="w-9 h-9 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 font-bold">+</button>
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 rounded-xl transition-colors text-sm"
          >
            Check Availability →
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-slate-400">
          Best rate guaranteed · Free cancellation on select rooms · Secure payment via Stripe
        </p>
      </div>
    </div>
  );
}
