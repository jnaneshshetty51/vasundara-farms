"use client";

import { useParams, useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";

export default function ConfirmationPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();
  const sp = useSearchParams();
  const router = useRouter();

  const confirmationNo = sp.get("confirmationNo") ?? "";
  const name = sp.get("name") ?? "Guest";

  if (!confirmationNo) {
    router.push(`/book/${resortSlug}`);
    return null;
  }

  return (
    <div className="max-w-2xl mx-auto py-8">
      <div className="text-center mb-8">
        <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <span className="text-4xl">✓</span>
        </div>
        <h1 className="text-3xl font-bold text-slate-900">Booking Confirmed!</h1>
        <p className="text-slate-500 mt-2">
          Thank you, {name.split(" ")[0]}! Your reservation is confirmed and a receipt has been sent to your email.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-6">
        <div>
          <p className="text-sm text-slate-500 mb-1">Confirmation Number</p>
          <p className="text-3xl font-mono font-bold text-indigo-700 tracking-wider">{confirmationNo}</p>
          <p className="text-xs text-slate-400 mt-1">Save this number for your records</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div className="bg-slate-50 rounded-xl p-4">
            <p className="text-slate-400 text-xs mb-1">Status</p>
            <p className="font-semibold text-emerald-700">Confirmed</p>
          </div>
          <div className="bg-slate-50 rounded-xl p-4">
            <p className="text-slate-400 text-xs mb-1">Guest</p>
            <p className="font-semibold text-slate-800">{name}</p>
          </div>
          <div className="bg-slate-50 rounded-xl p-4">
            <p className="text-slate-400 text-xs mb-1">Payment</p>
            <p className="font-semibold text-emerald-700">Received</p>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-6 space-y-3">
          <p className="text-sm text-slate-600">
            📧 A booking confirmation email has been sent with all details and your invoice.
          </p>
          <p className="text-sm text-slate-600">
            📞 Need help? Contact our front desk at any time — we&apos;re here for you.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Link
            href={`/book/${resortSlug}`}
            className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 rounded-xl text-sm transition-colors text-center"
          >
            Book Another Room
          </Link>
          <button
            onClick={() => window.print()}
            className="flex-1 border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold py-3 rounded-xl text-sm transition-colors"
          >
            🖨 Print / Save PDF
          </button>
        </div>
      </div>

      <div className="mt-6 bg-amber-50 border border-amber-100 rounded-xl p-4 text-sm text-amber-800">
        <strong>What&apos;s next?</strong> Please bring a valid photo ID at check-in. Our team will be ready to welcome you!
      </div>
    </div>
  );
}
