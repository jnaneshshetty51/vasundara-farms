"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  BedDouble,
  LogIn,
  LogOut,
  Users,
  DollarSign,
  TrendingUp,
  BarChart3,
  UtensilsCrossed,
  CheckCircle2,
  XCircle,
} from "lucide-react";

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: "Cash",
  CREDIT_CARD: "Credit Card",
  DEBIT_CARD: "Debit Card",
  UPI: "UPI",
  BANK_TRANSFER: "Bank Transfer",
  TRAVEL_AGENT_VOUCHER: "Travel Agent",
  CITY_LEDGER: "City Ledger",
  STRIPE: "Stripe",
  FOREIGN_CURRENCY: "Foreign Currency",
  COMPLIMENTARY: "Complimentary",
};

function todayStr() {
  return new Date().toISOString().split("T")[0];
}

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  iconColor,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ElementType;
  iconColor: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="flex items-start gap-4">
        <div className={`w-10 h-10 rounded-xl ${iconColor} flex items-center justify-center flex-shrink-0`}>
          <Icon className="h-5 w-5 text-white" />
        </div>
        <div>
          <p className="text-sm text-slate-500">{label}</p>
          <p className="text-2xl font-bold text-slate-900 mt-0.5">{value}</p>
          {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
        </div>
      </div>
    </div>
  );
}

export default function DailySummaryPage() {
  const [dateStr, setDateStr] = useState(todayStr());
  const date = new Date(dateStr + "T00:00:00");

  const { data, isLoading } = api.report.getDailySummary.useQuery(
    { date },
    { enabled: !!dateStr }
  );

  const formattedDate = new Date(dateStr).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Daily Business Summary</h1>
          <p className="text-sm text-slate-500 mt-1">
            Complete operational snapshot for a business date
          </p>
        </div>
        <div className="flex items-end gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Business Date</Label>
            <Input
              type="date"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              max={todayStr()}
              className="w-44"
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDateStr(todayStr())}
          >
            Today
          </Button>
        </div>
      </div>

      <p className="text-sm font-medium text-slate-600">{formattedDate}</p>

      {isLoading ? (
        <div className="text-center py-16 text-slate-400">Loading…</div>
      ) : !data ? (
        <div className="text-center py-16 text-slate-400">No data available</div>
      ) : (
        <>
          {/* Operations KPIs */}
          <div>
            <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-3">
              Operations
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                label="Arrivals"
                value={data.arrivals}
                icon={LogIn}
                iconColor="bg-emerald-500"
              />
              <StatCard
                label="Departures"
                value={data.departures}
                icon={LogOut}
                iconColor="bg-amber-500"
              />
              <StatCard
                label="In-House Guests"
                value={data.inHouse}
                sub="Currently checked in"
                icon={Users}
                iconColor="bg-indigo-500"
              />
              <StatCard
                label="Total Collected"
                value={`₹${Math.round(data.totalCollected).toLocaleString()}`}
                sub="All payment methods"
                icon={DollarSign}
                iconColor="bg-violet-500"
              />
            </div>
          </div>

          {/* Night Audit KPIs */}
          {data.auditLog ? (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">
                  Night Audit Results
                </h2>
                <div className="flex items-center gap-1 text-emerald-600 text-xs">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Completed
                </div>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                <StatCard
                  label="Total Revenue"
                  value={`₹${Math.round(data.auditLog.totalRevenue).toLocaleString()}`}
                  icon={TrendingUp}
                  iconColor="bg-indigo-500"
                />
                <StatCard
                  label="Room Revenue"
                  value={`₹${Math.round(data.auditLog.roomRevenue).toLocaleString()}`}
                  icon={BedDouble}
                  iconColor="bg-emerald-500"
                />
                <StatCard
                  label="F&B Revenue"
                  value={`₹${Math.round(data.auditLog.fbRevenue).toLocaleString()}`}
                  icon={UtensilsCrossed}
                  iconColor="bg-amber-500"
                />
                <StatCard
                  label="Occupancy Rate"
                  value={`${data.auditLog.occupancyRate.toFixed(1)}%`}
                  icon={BarChart3}
                  iconColor="bg-violet-500"
                />
                <StatCard
                  label="ADR"
                  value={`₹${Math.round(data.auditLog.adr).toLocaleString()}`}
                  sub="Average daily rate"
                  icon={DollarSign}
                  iconColor="bg-sky-500"
                />
                <StatCard
                  label="RevPAR"
                  value={`₹${Math.round(data.auditLog.revPAR).toLocaleString()}`}
                  sub="Rev per available room"
                  icon={TrendingUp}
                  iconColor="bg-rose-500"
                />
              </div>
            </div>
          ) : (
            <div className="bg-amber-50 border border-amber-100 rounded-xl p-5 flex items-center gap-3">
              <XCircle className="h-5 w-5 text-amber-500 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-amber-800">Night Audit Not Run</p>
                <p className="text-xs text-amber-700 mt-0.5">
                  Revenue KPIs (occupancy, ADR, RevPAR) will appear after the night audit runs
                  for this date.
                </p>
              </div>
            </div>
          )}

          {/* Payments breakdown */}
          {Object.keys(data.paymentsByMethod).length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h2 className="text-base font-semibold text-slate-800">
                  Collections by Payment Method
                </h2>
              </div>
              <div className="divide-y divide-slate-100">
                {Object.entries(data.paymentsByMethod)
                  .sort(([, a], [, b]) => b - a)
                  .map(([method, amount]) => (
                    <div
                      key={method}
                      className="px-6 py-3 flex items-center justify-between"
                    >
                      <span className="text-sm text-slate-600">
                        {PAYMENT_METHOD_LABELS[method] ?? method}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        ₹{Math.round(amount).toLocaleString()}
                      </span>
                    </div>
                  ))}
                <div className="px-6 py-3 flex items-center justify-between bg-slate-50">
                  <span className="text-sm font-semibold text-slate-700">Total</span>
                  <span className="text-sm font-bold text-indigo-600">
                    ₹{Math.round(data.totalCollected).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
