"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";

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

interface RoomTypeResult {
  id: string;
  name: string;
  description?: string;
  maxOccupancy: number;
  bedType?: string;
  sizeSqm?: number | null;
  amenities: string[];
  images: string[];
  ratePerNight: number;
  totalRate: number;
  ratePlanId: string | null;
  availableCount: number;
  isAvailable: boolean;
}

interface AvailabilityResponse {
  resort: { name: string; currencySymbol: string };
  nights: number;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  roomTypes: RoomTypeResult[];
}

function fmt(d: string) {
  return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default function RoomsPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();
  const router = useRouter();
  const sp = useSearchParams();

  const checkIn = sp.get("checkIn") ?? "";
  const checkOut = sp.get("checkOut") ?? "";
  const adults = sp.get("adults") ?? "1";
  const children = sp.get("children") ?? "0";

  const [data, setData] = useState<AvailabilityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!checkIn || !checkOut) { router.push(`/book/${resortSlug}`); return; }
    const url = `/api/booking/${resortSlug}/availability?${new URLSearchParams({ checkIn, checkOut, adults, children })}`;
    fetch(url)
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false); })
      .catch(() => { setError("Failed to load availability"); setLoading(false); });
  }, [resortSlug, checkIn, checkOut, adults, children, router]);

  const handleSelect = (rt: RoomTypeResult) => {
    const qs = new URLSearchParams({
      checkIn, checkOut, adults, children,
      roomTypeId: rt.id,
      roomTypeName: rt.name,
      ratePlanId: rt.ratePlanId ?? "",
      ratePerNight: String(rt.ratePerNight),
      subtotal: String(rt.totalRate),
    }).toString();
    router.push(`/book/${resortSlug}/extras?${qs}`);
  };

  const sym = data?.resort.currencySymbol ?? "₹";

  return (
    <div>
      <StepBar current={2} />

      <div className="flex items-center justify-between mb-6 flex-wrap gap-2">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Select a Room</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {fmt(checkIn)} → {fmt(checkOut)} · {data?.nights ?? "..."} night{(data?.nights ?? 1) !== 1 ? "s" : ""} · {adults} adult{parseInt(adults) !== 1 ? "s" : ""}{parseInt(children) > 0 ? `, ${children} child` : ""}
          </p>
        </div>
        <button onClick={() => router.push(`/book/${resortSlug}?checkIn=${checkIn}&checkOut=${checkOut}&adults=${adults}&children=${children}`)}
          className="text-xs text-indigo-600 hover:underline">← Modify search</button>
      </div>

      {loading && (
        <div className="grid gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="bg-white rounded-2xl border border-slate-200 h-48 animate-pulse" />
          ))}
        </div>
      )}

      {error && <p className="text-center py-12 text-red-500">{error}</p>}

      {data && !loading && (
        <div className="space-y-4">
          {data.roomTypes.filter(rt => rt.isAvailable).length === 0 && (
            <div className="text-center py-16 text-slate-400">
              <p className="text-lg font-medium">No rooms available</p>
              <p className="text-sm mt-1">Try different dates or contact us directly</p>
            </div>
          )}
          {data.roomTypes.map((rt) => (
            <div key={rt.id}
              className={`bg-white rounded-2xl border transition-all overflow-hidden
                ${rt.isAvailable ? "border-slate-200 hover:border-indigo-300 hover:shadow-md" : "border-slate-100 opacity-60"}`}>
              <div className="flex flex-col sm:flex-row">
                {/* Image */}
                <div className="relative w-full sm:w-56 h-44 sm:h-auto flex-shrink-0 bg-slate-100">
                  {rt.images[0] ? (
                    <Image src={rt.images[0]} alt={rt.name} fill className="object-cover" />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-slate-300 text-4xl">🏨</div>
                  )}
                  {!rt.isAvailable && (
                    <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
                      <span className="text-xs font-semibold text-slate-500 bg-white px-3 py-1 rounded-full border">Sold Out</span>
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-4 flex-wrap">
                      <div>
                        <h3 className="text-lg font-bold text-slate-900">{rt.name}</h3>
                        <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1 text-xs text-slate-500">
                          {rt.maxOccupancy && <span>👤 Up to {rt.maxOccupancy} guests</span>}
                          {rt.bedType && <span>🛏 {rt.bedType.replace("_", " ")}</span>}
                          {rt.sizeSqm && <span>📐 {rt.sizeSqm} m²</span>}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold text-slate-900">{sym}{rt.ratePerNight.toLocaleString()}</p>
                        <p className="text-xs text-slate-400">per night</p>
                        <p className="text-sm font-semibold text-indigo-600 mt-0.5">
                          {sym}{rt.totalRate.toLocaleString()} total
                        </p>
                        {rt.ratePlanId && (
                          <p className="text-xs text-slate-400 mt-0.5">Best available rate</p>
                        )}
                      </div>
                    </div>

                    {rt.description && (
                      <p className="text-sm text-slate-500 mt-2 line-clamp-2">{rt.description}</p>
                    )}

                    {rt.amenities.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {rt.amenities.slice(0, 6).map((a) => (
                          <span key={a} className="text-xs bg-slate-50 border border-slate-200 text-slate-600 px-2 py-0.5 rounded-full">
                            {a}
                          </span>
                        ))}
                        {rt.amenities.length > 6 && (
                          <span className="text-xs text-slate-400">+{rt.amenities.length - 6} more</span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-xs text-emerald-600 font-medium">
                      {rt.availableCount <= 3 ? `Only ${rt.availableCount} left!` : `${rt.availableCount} available`}
                    </span>
                    <button
                      disabled={!rt.isAvailable}
                      onClick={() => handleSelect(rt)}
                      className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-semibold px-6 py-2.5 rounded-xl text-sm transition-colors"
                    >
                      Select Room →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
