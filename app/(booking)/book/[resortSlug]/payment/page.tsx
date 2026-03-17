"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { loadStripe } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!);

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

function CheckoutForm({
  resortSlug,
  sessionToken,
  total,
}: {
  resortSlug: string;
  sessionToken: string;
  total: number;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setProcessing(true);
    setError(null);

    const { error: submitError } = await elements.submit();
    if (submitError) {
      setError(submitError.message ?? "Validation failed");
      setProcessing(false);
      return;
    }

    const { paymentIntent, error: confirmError } = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
    });

    if (confirmError) {
      setError(confirmError.message ?? "Payment failed");
      setProcessing(false);
      return;
    }

    if (paymentIntent?.status === "succeeded") {
      // Confirm booking with backend
      try {
        const res = await fetch(`/api/booking/${resortSlug}/confirm`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionToken, paymentIntentId: paymentIntent.id }),
        });
        const data = await res.json();
        if (res.ok && data.confirmationNo) {
          router.push(`/book/${resortSlug}/confirmation?confirmationNo=${data.confirmationNo}&name=${encodeURIComponent(data.guestName ?? "")}`);
        } else {
          setError(data.error ?? "Booking confirmation failed. Please contact us.");
        }
      } catch {
        setError("Network error during confirmation. Please contact us with your payment reference.");
      }
    } else {
      setError("Payment incomplete. Please try again.");
    }

    setProcessing(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <h3 className="font-semibold text-slate-900 mb-4">Payment Details</h3>
        <PaymentElement options={{ layout: "tabs" }} />
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={!stripe || processing}
        className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-bold py-4 rounded-xl text-base transition-colors flex items-center justify-center gap-2"
      >
        {processing ? (
          <>
            <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            Processing payment…
          </>
        ) : (
          <>🔒 Pay ₹{total.toLocaleString()}</>
        )}
      </button>

      <div className="text-center text-xs text-slate-400 space-y-0.5">
        <p>Your payment is secured by Stripe. We never store your card details.</p>
        <p>SSL encrypted · PCI DSS compliant</p>
      </div>
    </form>
  );
}

export default function PaymentPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();
  const router = useRouter();
  const sp = useSearchParams();

  const sessionToken = sp.get("sessionToken") ?? "";
  const clientSecret = sp.get("clientSecret") ?? "";
  const total = parseFloat(sp.get("total") ?? "0");

  useEffect(() => {
    if (!sessionToken || !clientSecret) router.push(`/book/${resortSlug}`);
  }, [sessionToken, clientSecret, resortSlug, router]);

  if (!clientSecret) return null;

  return (
    <div>
      <StepBar current={5} />

      <div className="max-w-xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Confirm & Pay</h2>
            <p className="text-sm text-slate-500 mt-0.5">Complete your booking securely</p>
          </div>
          <button onClick={() => router.back()} className="text-xs text-indigo-600 hover:underline">← Back</button>
        </div>

        <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 mb-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-indigo-800">Total Amount Due</p>
            <p className="text-xs text-indigo-600 mt-0.5">Includes room charges + taxes</p>
          </div>
          <p className="text-2xl font-bold text-indigo-900">₹{total.toLocaleString()}</p>
        </div>

        <Elements
          stripe={stripePromise}
          options={{
            clientSecret,
            appearance: {
              theme: "stripe",
              variables: {
                colorPrimary: "#4f46e5",
                borderRadius: "10px",
                fontFamily: "Inter, system-ui, sans-serif",
              },
            },
          }}
        >
          <CheckoutForm resortSlug={resortSlug} sessionToken={sessionToken} total={total} />
        </Elements>
      </div>
    </div>
  );
}
