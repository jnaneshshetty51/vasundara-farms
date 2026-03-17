"use client";

import { Badge } from "@/components/ui/badge";
import {
  Banknote,
  CreditCard,
  Smartphone,
  Building2,
  Ticket,
  Globe,
  Gift,
  BookOpen,
} from "lucide-react";

const PAYMENT_METHODS = [
  {
    key: "CASH",
    label: "Cash",
    description: "Physical cash payments at the front desk",
    icon: <Banknote className="h-5 w-5" />,
    color: "bg-green-50 text-green-600",
    category: "On-site",
  },
  {
    key: "CREDIT_CARD",
    label: "Credit Card",
    description: "Visa, Mastercard, Amex, and other credit cards via POS terminal",
    icon: <CreditCard className="h-5 w-5" />,
    color: "bg-blue-50 text-blue-600",
    category: "On-site",
  },
  {
    key: "DEBIT_CARD",
    label: "Debit Card",
    description: "Debit cards via POS terminal or online banking",
    icon: <CreditCard className="h-5 w-5" />,
    color: "bg-blue-50 text-blue-600",
    category: "On-site",
  },
  {
    key: "UPI",
    label: "UPI",
    description: "Unified Payments Interface — GPay, PhonePe, Paytm, BHIM",
    icon: <Smartphone className="h-5 w-5" />,
    color: "bg-purple-50 text-purple-600",
    category: "Digital",
  },
  {
    key: "BANK_TRANSFER",
    label: "Bank Transfer / NEFT / RTGS",
    description: "Direct bank transfers, NEFT, RTGS, and IMPS",
    icon: <Building2 className="h-5 w-5" />,
    color: "bg-slate-50 text-slate-600",
    category: "Digital",
  },
  {
    key: "STRIPE",
    label: "Stripe (Online)",
    description: "Online payments via Stripe payment gateway",
    icon: <Globe className="h-5 w-5" />,
    color: "bg-indigo-50 text-indigo-600",
    category: "Digital",
    note: "Requires STRIPE_SECRET_KEY in environment",
  },
  {
    key: "TRAVEL_AGENT_VOUCHER",
    label: "Travel Agent Voucher",
    description: "Vouchers issued by travel agents and tour operators",
    icon: <Ticket className="h-5 w-5" />,
    color: "bg-amber-50 text-amber-600",
    category: "Voucher",
  },
  {
    key: "CITY_LEDGER",
    label: "City Ledger",
    description: "Corporate billing accounts — charged to company account",
    icon: <BookOpen className="h-5 w-5" />,
    color: "bg-orange-50 text-orange-600",
    category: "Credit",
  },
  {
    key: "FOREIGN_CURRENCY",
    label: "Foreign Currency",
    description: "Payment in foreign currency with exchange rate applied",
    icon: <Globe className="h-5 w-5" />,
    color: "bg-cyan-50 text-cyan-600",
    category: "On-site",
  },
  {
    key: "COMPLIMENTARY",
    label: "Complimentary",
    description: "No-charge — waived by manager authorization",
    icon: <Gift className="h-5 w-5" />,
    color: "bg-pink-50 text-pink-600",
    category: "Special",
  },
];

const CATEGORIES = ["On-site", "Digital", "Voucher", "Credit", "Special"];

export default function PaymentMethodsPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Payment Methods</h1>
        <p className="text-sm text-slate-500 mt-1">
          All payment methods supported by Resort CRM are always available at folio checkout.
          Contact support to disable specific methods for your property.
        </p>
      </div>

      {/* Info banner */}
      <div className="p-4 bg-indigo-50 rounded-xl border border-indigo-100 text-sm text-indigo-800">
        <p className="font-semibold mb-1">All methods are active by default</p>
        <p className="text-indigo-700">
          Resort CRM supports all the methods listed below out of the box. Staff can select any method
          when collecting payment at checkout. To restrict methods or configure exchange rates,
          please contact your system administrator.
        </p>
      </div>

      {CATEGORIES.map((category) => {
        const methods = PAYMENT_METHODS.filter((m) => m.category === category);
        return (
          <div key={category} className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide">
              {category}
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {methods.map((method) => (
                <div
                  key={method.key}
                  className="flex items-start gap-4 p-4 bg-white rounded-xl border border-slate-200"
                >
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${method.color}`}>
                    {method.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900">{method.label}</p>
                      <Badge className="bg-green-100 text-green-700 border-0 text-xs">Active</Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{method.description}</p>
                    {method.note && (
                      <p className="text-xs text-amber-600 mt-1 flex items-center gap-1">
                        <span className="font-medium">Note:</span> {method.note}
                      </p>
                    )}
                    <p className="text-xs text-slate-300 mt-1 font-mono">{method.key}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
