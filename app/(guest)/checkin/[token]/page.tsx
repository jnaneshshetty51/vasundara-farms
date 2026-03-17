"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  CheckCircle2, Upload, PenLine, Shield, Calendar, Building2, AlertCircle,
} from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";

type Session = {
  id: string;
  token: string;
  status: string;
  idDocumentUrl: string | null;
  signatureUrl: string | null;
  expiresAt: string | null;
  reservation: {
    confirmationNo: string;
    checkInDate: string;
    checkOutDate: string;
    nights: number;
    adults: number;
    children: number;
    guest: { firstName: string; lastName: string; email: string | null; phone: string | null };
    reservationRooms: { roomType: { name: string } }[];
    resort: { name: string; logoUrl: string | null; address: string | null; checkInTime: string };
  };
};

const STEPS = [
  { key: "PENDING",       label: "Welcome",     icon: Building2   },
  { key: "ID_UPLOADED",   label: "Upload ID",   icon: Upload      },
  { key: "SIGNED",        label: "Sign",        icon: PenLine     },
  { key: "COMPLETED",     label: "Complete",    icon: CheckCircle2 },
];

export default function GuestCheckinPage() {
  const { token } = useParams<{ token: string }>();
  const [session, setSession] = useState<Session | null>(null);
  const [error,   setError]   = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [step,    setStep]    = useState(0);
  const [idUrl,   setIdUrl]   = useState("");
  const [sigUrl,  setSigUrl]  = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetch(`/api/guest/checkin/${token}`)
      .then((r) => r.json())
      .then((data: { error?: string } & Partial<Session>) => {
        if (data.error) { setError(data.error); return; }
        setSession(data as Session);
        // Restore progress
        if (data.status === "COMPLETED") setDone(true);
        else if (data.status === "SIGNED" || data.signatureUrl) setStep(3);
        else if (data.status === "ID_UPLOADED" || data.idDocumentUrl) setStep(2);
        else setStep(1);
      })
      .catch(() => setError("Failed to load check-in session"))
      .finally(() => setLoading(false));
  }, [token]);

  const submitData = async (payload: { idDocumentUrl?: string; signatureUrl?: string }) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/guest/checkin/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json() as { status?: string };
      if (data.status === "SIGNED") { setDone(true); return; }
      setStep((s) => s + 1);
    } catch {
      alert("Submission failed, please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="text-center max-w-sm">
          <AlertCircle className="h-16 w-16 text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-slate-900">Invalid Link</h2>
          <p className="text-slate-500 mt-2">{error ?? "This check-in link is invalid or has expired."}</p>
        </div>
      </div>
    );
  }

  const res   = session.reservation;
  const guest = res.guest;
  const room  = res.reservationRooms[0]?.roomType?.name ?? "Room";

  if (done) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-emerald-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-sm w-full text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="h-10 w-10 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900">All Set!</h2>
          <p className="text-slate-500 mt-2">
            Your digital check-in is complete. See you on{" "}
            <strong>{format(new Date(res.checkInDate), "dd MMM yyyy")}</strong>!
          </p>
          <div className="mt-6 bg-indigo-50 rounded-xl p-4 text-left space-y-1">
            <p className="text-sm font-semibold text-indigo-900">{res.resort.name}</p>
            <p className="text-xs text-indigo-700">{room}</p>
            <p className="text-xs text-indigo-600">
              Check-in: {res.resort.checkInTime} · {format(new Date(res.checkInDate), "EEE, dd MMM")}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b px-6 py-4 flex items-center gap-3">
        {res.resort.logoUrl ? (
          <img src={res.resort.logoUrl} alt={res.resort.name} className="h-8 w-auto object-contain" />
        ) : (
          <Building2 className="h-7 w-7 text-indigo-600" />
        )}
        <div>
          <p className="font-bold text-slate-900 text-sm">{res.resort.name}</p>
          <p className="text-xs text-slate-500">Digital Check-In</p>
        </div>
      </div>

      {/* Progress steps */}
      <div className="bg-white border-b px-6 py-3">
        <div className="flex items-center gap-0 max-w-sm mx-auto">
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            const done = i < step;
            const active = i === step;
            return (
              <div key={s.key} className="flex items-center flex-1 last:flex-none">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 transition-all ${
                  done ? "bg-indigo-600" : active ? "bg-indigo-100 ring-2 ring-indigo-500" : "bg-slate-100"
                }`}>
                  <Icon className={`h-4 w-4 ${done ? "text-white" : active ? "text-indigo-600" : "text-slate-400"}`} />
                </div>
                {i < STEPS.length - 1 && (
                  <div className={`flex-1 h-0.5 ${done ? "bg-indigo-600" : "bg-slate-200"}`} />
                )}
              </div>
            );
          })}
        </div>
        <p className="text-center text-xs text-slate-500 mt-2">{STEPS[step]?.label}</p>
      </div>

      <div className="max-w-sm mx-auto p-6 space-y-4">

        {/* Step 1: Welcome */}
        {step === 1 && (
          <div className="bg-white rounded-2xl shadow-sm p-6 space-y-4">
            <h2 className="text-xl font-bold text-slate-900">
              Welcome, {guest.firstName}!
            </h2>
            <p className="text-slate-500 text-sm">
              Complete your digital check-in before arrival to skip the queue.
            </p>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Room Type</span>
                <span className="font-semibold">{room}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Check-in</span>
                <span className="font-semibold">{format(new Date(res.checkInDate), "EEE, dd MMM yyyy")}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Check-out</span>
                <span className="font-semibold">{format(new Date(res.checkOutDate), "EEE, dd MMM yyyy")}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-500">Guests</span>
                <span className="font-semibold">{res.adults} adult{res.adults !== 1 ? "s" : ""}{res.children > 0 ? `, ${res.children} child${res.children !== 1 ? "ren" : ""}` : ""}</span>
              </div>
            </div>
            <Button className="w-full" onClick={() => setStep(2)}>Start Check-In →</Button>
          </div>
        )}

        {/* Step 2: Upload ID */}
        {step === 2 && (
          <div className="bg-white rounded-2xl shadow-sm p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
                <Upload className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <h2 className="font-bold text-slate-900">Upload ID Document</h2>
                <p className="text-xs text-slate-500">Passport or Government-issued ID</p>
              </div>
            </div>
            <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center">
              <Upload className="h-8 w-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm text-slate-500">In a full deployment, tap to upload your document</p>
              <p className="text-xs text-slate-400 mt-1">(JPG, PNG, PDF — max 5 MB)</p>
            </div>
            {/* Demo: paste URL */}
            <input
              className="w-full border border-slate-200 rounded-lg p-2 text-sm"
              placeholder="Demo: paste document URL"
              value={idUrl}
              onChange={(e) => setIdUrl(e.target.value)}
            />
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setStep(1)}>Back</Button>
              <Button className="flex-1" disabled={!idUrl || submitting}
                onClick={() => void submitData({ idDocumentUrl: idUrl })}>
                {submitting ? "Uploading…" : "Upload & Continue →"}
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Signature */}
        {step === 3 && (
          <div className="bg-white rounded-2xl shadow-sm p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-purple-100 rounded-xl flex items-center justify-center">
                <PenLine className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <h2 className="font-bold text-slate-900">E-Signature</h2>
                <p className="text-xs text-slate-500">Acknowledge hotel policies</p>
              </div>
            </div>
            <div className="bg-slate-50 rounded-xl p-4 text-xs text-slate-600 space-y-1">
              <p className="font-semibold text-slate-800">Registration Terms</p>
              <p>I confirm that all guest information provided is accurate. I agree to the hotel's check-in/check-out policy, damage liability terms, and consent to data processing as per the privacy policy.</p>
            </div>
            <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center">
              <PenLine className="h-8 w-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm text-slate-500">Signature pad — draws here in production</p>
            </div>
            <input
              className="w-full border border-slate-200 rounded-lg p-2 text-sm"
              placeholder="Demo: paste signature image URL"
              value={sigUrl}
              onChange={(e) => setSigUrl(e.target.value)}
            />
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setStep(2)}>Back</Button>
              <Button className="flex-1" disabled={!sigUrl || submitting}
                onClick={() => void submitData({ signatureUrl: sigUrl })}>
                {submitting ? "Submitting…" : "Sign & Complete ✓"}
              </Button>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 text-xs text-slate-400 justify-center">
          <Shield className="h-3.5 w-3.5" />
          Your data is encrypted and secure
        </div>
      </div>
    </div>
  );
}
