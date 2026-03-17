"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Star, CheckCircle2, Building2, Loader2, Frown, Meh, Smile } from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────
interface ReviewRequest {
  id:          string;
  nps:         number | null;
  respondedAt: string | null;
  guest:       { firstName: string; lastName: string };
  reservation: {
    checkInDate:      string;
    checkOutDate:     string;
    reservationRooms: { roomType: { name: string } }[];
    resort:           { name: string; logoUrl: string | null };
  };
}

// ─── NPS label helpers ────────────────────────────────────────────────────────
function npsLabel(score: number): { label: string; color: string } {
  if (score >= 9) return { label: "Promoter",  color: "text-emerald-600" };
  if (score >= 7) return { label: "Passive",   color: "text-amber-600" };
  return           { label: "Detractor", color: "text-red-600" };
}

function NpsIcon({ score }: { score: number }) {
  if (score >= 9) return <Smile  className="h-5 w-5 text-emerald-500" />;
  if (score >= 7) return <Meh    className="h-5 w-5 text-amber-500"   />;
  return                 <Frown  className="h-5 w-5 text-red-500"     />;
}

function fmt(d: string) {
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function GuestReviewPage() {
  const { token } = useParams<{ token: string }>();
  const [data, setData]       = useState<ReviewRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  // Form state
  const [nps,         setNps]         = useState<number | null>(null);
  const [rating,      setRating]      = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewText,  setReviewText]  = useState("");
  const [isPublic,    setIsPublic]    = useState(true);
  const [submitting,  setSubmitting]  = useState(false);

  // ─── Fetch review request ──────────────────────────────────────────────────
  useEffect(() => {
    void fetch(`/api/guest/review/${token}`)
      .then((r) => r.json())
      .then((d: ReviewRequest & { error?: string }) => {
        if (d.error) { setError(d.error); return; }
        setData(d);
        if (d.respondedAt) setSubmitted(true);
      })
      .catch(() => setError("Failed to load. Please try again."))
      .finally(() => setLoading(false));
  }, [token]);

  // ─── Submit ────────────────────────────────────────────────────────────────
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (nps === null) return;
    setSubmitting(true);
    try {
      await fetch(`/api/guest/review/${token}`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nps,
          rating:      rating > 0 ? rating : undefined,
          reviewTitle: reviewTitle.trim() || undefined,
          reviewText:  reviewText.trim()  || undefined,
          isPublic,
        }),
      });
      setSubmitted(true);
    } catch {
      setError("Failed to submit. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  // ─── States ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-sm w-full text-center">
          <Building2 className="h-12 w-12 text-slate-300 mx-auto mb-3" />
          <h2 className="font-semibold text-slate-800 mb-2">Invalid Link</h2>
          <p className="text-sm text-slate-500">{error ?? "This review link is invalid or has expired."}</p>
        </div>
      </div>
    );
  }

  const resort = data.reservation.resort;
  const room   = data.reservation.reservationRooms[0]?.roomType.name ?? "Room";
  const nights = Math.round(
    (new Date(data.reservation.checkOutDate).getTime() - new Date(data.reservation.checkInDate).getTime()) / 86_400_000
  );

  // ─── Thank you screen ──────────────────────────────────────────────────────
  if (submitted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-white flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-sm w-full text-center">
          <div className="h-16 w-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-5">
            <CheckCircle2 className="h-8 w-8 text-emerald-500" />
          </div>
          <h2 className="font-bold text-slate-800 text-xl mb-2">Thank you!</h2>
          <p className="text-slate-500 text-sm">
            Your feedback means the world to us and helps us make{" "}
            <strong>{resort.name}</strong> even better.
          </p>
          {nps !== null && (
            <div className={`mt-4 inline-flex items-center gap-2 text-sm font-medium ${npsLabel(nps).color}`}>
              <NpsIcon score={nps} />
              {npsLabel(nps).label} · Score {nps}/10
            </div>
          )}
        </div>
      </div>
    );
  }

  // ─── Review form ───────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-700 to-indigo-600 text-white px-5 pt-10 pb-10">
        {resort.logoUrl ? (
          <img src={resort.logoUrl} alt={resort.name} className="h-7 mb-4 object-contain brightness-0 invert opacity-90" />
        ) : (
          <p className="font-bold text-lg mb-4">{resort.name}</p>
        )}
        <h1 className="text-2xl font-bold">How was your stay?</h1>
        <p className="text-indigo-200 text-sm mt-1">
          {fmt(data.reservation.checkInDate)} – {fmt(data.reservation.checkOutDate)}
          {" · "}{nights} night{nights > 1 ? "s" : ""} · {room}
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="max-w-lg mx-auto px-4 py-6 space-y-5">
        {/* NPS */}
        <div className="bg-white rounded-2xl shadow-sm p-5">
          <p className="font-semibold text-slate-800 text-sm mb-1">
            How likely are you to recommend {resort.name} to a friend or family?
          </p>
          <p className="text-xs text-slate-400 mb-4">0 = Not at all · 10 = Extremely likely</p>

          <div className="grid grid-cols-11 gap-1">
            {Array.from({ length: 11 }, (_, i) => {
              const color =
                i >= 9 ? "bg-emerald-500 text-white border-emerald-500"
                : i >= 7 ? "bg-amber-400 text-white border-amber-400"
                : "bg-red-500 text-white border-red-500";
              const selected = nps === i;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => setNps(i)}
                  className={`h-9 w-full rounded-lg text-xs font-bold border-2 transition-all ${
                    selected ? color : "border-slate-200 text-slate-500 hover:border-slate-300"
                  }`}
                >
                  {i}
                </button>
              );
            })}
          </div>

          {nps !== null && (
            <div className={`mt-3 flex items-center gap-2 text-sm font-medium ${npsLabel(nps).color}`}>
              <NpsIcon score={nps} />
              <span>{npsLabel(nps).label}</span>
            </div>
          )}
        </div>

        {/* Star rating */}
        <div className="bg-white rounded-2xl shadow-sm p-5">
          <p className="font-semibold text-slate-800 text-sm mb-3">Overall rating</p>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((s) => (
              <button
                key={s}
                type="button"
                onMouseEnter={() => setHoverRating(s)}
                onMouseLeave={() => setHoverRating(0)}
                onClick={() => setRating(s)}
                className="transition-transform hover:scale-110"
              >
                <Star
                  className={`h-8 w-8 ${
                    s <= (hoverRating || rating)
                      ? "fill-amber-400 text-amber-400"
                      : "text-slate-200"
                  }`}
                />
              </button>
            ))}
            {rating > 0 && (
              <span className="ml-2 text-sm text-slate-500 self-center">
                {["", "Poor", "Fair", "Good", "Very Good", "Excellent"][rating]}
              </span>
            )}
          </div>
        </div>

        {/* Written review */}
        <div className="bg-white rounded-2xl shadow-sm p-5 space-y-3">
          <p className="font-semibold text-slate-800 text-sm">Write a review <span className="font-normal text-slate-400">(optional)</span></p>
          <input
            type="text"
            value={reviewTitle}
            onChange={(e) => setReviewTitle(e.target.value)}
            placeholder="Summary (e.g. Incredible oceanfront getaway)"
            className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
          />
          <textarea
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            rows={4}
            placeholder="Tell us about your experience — what did you love? What could we improve?"
            className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500 resize-none text-slate-800"
          />

          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <div
              onClick={() => setIsPublic(!isPublic)}
              className={`h-5 w-5 rounded-md border-2 flex items-center justify-center transition-colors ${
                isPublic ? "bg-indigo-600 border-indigo-600" : "border-slate-300"
              }`}
            >
              {isPublic && <svg className="h-3 w-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>}
            </div>
            <span className="text-sm text-slate-600">Make my review public</span>
          </label>
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={nps === null || submitting}
          className="w-full py-3.5 rounded-2xl bg-indigo-600 text-white font-semibold text-sm disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-indigo-200"
        >
          {submitting ? (
            <><Loader2 className="h-4 w-4 animate-spin" /> Submitting…</>
          ) : (
            "Submit Review"
          )}
        </button>

        {error && (
          <p className="text-center text-sm text-red-500">{error}</p>
        )}

        <p className="text-center text-xs text-slate-400 pb-4">
          Your feedback is shared only with {resort.name} unless you opt to make it public.
        </p>
      </form>
    </div>
  );
}
