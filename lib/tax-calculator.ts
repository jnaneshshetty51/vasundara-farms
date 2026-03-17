/**
 * Tax Calculator — Indian GST + Service Charge Logic
 *
 * GST slabs for accommodation (as per Indian tax law):
 *  - ≤ ₹1,000/night  → 0% GST
 *  - ₹1,001–₹7,500  → 12% GST (CGST 6% + SGST 6%)
 *  - > ₹7,500        → 18% GST (CGST 9% + SGST 9%)
 *
 * F&B GST:
 *  - Non-AC restaurant → 5% (no ITC)
 *  - AC restaurant / hotel room service → 18%
 *
 * Service charge is a hotel-specific charge (not a government tax),
 * typically 10% on room + F&B, applied before GST calculation.
 */

export interface TaxRule {
  id: string;
  name: string;
  type: string; // "CGST" | "SGST" | "IGST" | "GST" | "SERVICE_CHARGE" | "VAT"
  rate: number; // stored as decimal fraction (0.18 = 18%)
  applicableTo: string[]; // e.g. ["ROOM_CHARGE", "FB_CHARGE"]
  isActive: boolean;
  priority: number;
}

export interface TaxBreakdown {
  name: string;
  type: string;
  rate: number;
  amount: number;
}

export interface TaxResult {
  subtotal: number;
  taxBreakdown: TaxBreakdown[];
  taxAmount: number;
  total: number;
}

/**
 * Calculate taxes for a given amount using the provided tax rules.
 * Rules are applied to the base amount (exclusive tax model by default).
 */
export function calculateTax(
  baseAmount: number,
  chargeType: string,
  taxRules: TaxRule[]
): TaxResult {
  const applicableRules = taxRules
    .filter((r) => r.isActive && r.applicableTo.includes(chargeType))
    .sort((a, b) => a.priority - b.priority);

  const breakdown: TaxBreakdown[] = applicableRules.map((rule) => ({
    name: rule.name,
    type: rule.type,
    rate: rule.rate,
    amount: round2(baseAmount * rule.rate),
  }));

  const taxAmount = breakdown.reduce((s, b) => s + b.amount, 0);

  return {
    subtotal: baseAmount,
    taxBreakdown: breakdown,
    taxAmount: round2(taxAmount),
    total: round2(baseAmount + taxAmount),
  };
}

/**
 * Auto-calculate Indian GST for room charges based on nightly rate.
 * Returns CGST + SGST breakdown at the correct slab.
 */
export function calculateRoomGST(nightlyRate: number): TaxResult {
  let gstRate = 0;

  if (nightlyRate <= 1000) {
    gstRate = 0;
  } else if (nightlyRate <= 7500) {
    gstRate = 0.12; // 12% = CGST 6% + SGST 6%
  } else {
    gstRate = 0.18; // 18% = CGST 9% + SGST 9%
  }

  const halfRate = gstRate / 2;
  const cgst = round2(nightlyRate * halfRate);
  const sgst = round2(nightlyRate * halfRate);
  const taxAmount = cgst + sgst;

  const breakdown: TaxBreakdown[] =
    gstRate > 0
      ? [
          { name: "CGST", type: "CGST", rate: halfRate, amount: cgst },
          { name: "SGST", type: "SGST", rate: halfRate, amount: sgst },
        ]
      : [];

  return {
    subtotal: nightlyRate,
    taxBreakdown: breakdown,
    taxAmount: round2(taxAmount),
    total: round2(nightlyRate + taxAmount),
  };
}

/**
 * Auto-calculate Indian GST for F&B charges.
 * @param amount - base F&B amount
 * @param isAC - true for AC restaurant / room service (18%), false for non-AC (5%)
 */
export function calculateFBGST(amount: number, isAC = true): TaxResult {
  const gstRate = isAC ? 0.18 : 0.05;
  const halfRate = gstRate / 2;
  const cgst = round2(amount * halfRate);
  const sgst = round2(amount * halfRate);
  const taxAmount = cgst + sgst;

  return {
    subtotal: amount,
    taxBreakdown: [
      { name: "CGST", type: "CGST", rate: halfRate, amount: cgst },
      { name: "SGST", type: "SGST", rate: halfRate, amount: sgst },
    ],
    taxAmount: round2(taxAmount),
    total: round2(amount + taxAmount),
  };
}

/**
 * Apply service charge before GST if configured.
 * Service charge is typically 10% of base amount.
 */
export function withServiceCharge(
  baseAmount: number,
  serviceChargeRate = 0.1
): { base: number; serviceCharge: number; total: number } {
  const sc = round2(baseAmount * serviceChargeRate);
  return { base: baseAmount, serviceCharge: sc, total: round2(baseAmount + sc) };
}

/**
 * Calculate taxes from a tax-inclusive price (reverse calculation).
 * Useful when the price shown to guests already includes tax.
 */
export function extractTaxFromInclusive(
  inclusiveAmount: number,
  gstRate: number
): { baseAmount: number; taxAmount: number } {
  const baseAmount = round2(inclusiveAmount / (1 + gstRate));
  const taxAmount = round2(inclusiveAmount - baseAmount);
  return { baseAmount, taxAmount };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
