/**
 * Rate Calculator
 *
 * Determines the applicable nightly rate for a given:
 *   - Rate plan + room type
 *   - Check-in / check-out dates
 *   - Occupancy (single vs double)
 *
 * Then applies active RateRules (surcharges, discounts, LOS) on top.
 *
 * Rule types:
 *   SURCHARGE_PERCENT  — adds value% on top of base rate
 *   SURCHARGE_FIXED    — adds fixed amount on top of base rate
 *   DISCOUNT_PERCENT   — subtracts value% from base rate
 *   DISCOUNT_FIXED     — subtracts fixed amount from base rate
 */

export type DayOfWeek =
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY"
  | "SATURDAY"
  | "SUNDAY";

const JS_DAY_MAP: DayOfWeek[] = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

export interface RateEntry {
  ratePlanId: string;
  roomTypeId: string;
  startDate: Date;
  endDate: Date;
  singleRate: number;
  doubleRate: number;
  daysOfWeek: DayOfWeek[];
}

export interface RateRule {
  id: string;
  type: string;
  value: number;
  startDate?: Date | null;
  endDate?: Date | null;
  daysOfWeek: DayOfWeek[];
  minNights?: number | null;
  ratePlanIds: string[];
  roomTypeIds: string[];
  isActive: boolean;
  priority: number;
}

export interface RateCalculationInput {
  ratePlanId: string;
  roomTypeId: string;
  checkInDate: Date;
  checkOutDate: Date;
  adults: number;
  rateEntries: RateEntry[];
  rateRules: RateRule[];
}

export interface NightlyRateBreakdown {
  date: Date;
  baseRate: number;
  adjustments: { name: string; type: string; amount: number }[];
  finalRate: number;
}

export interface RateCalculationResult {
  nights: number;
  perNightBreakdown: NightlyRateBreakdown[];
  totalBaseRate: number;
  totalAdjustments: number;
  totalRate: number;
  averageNightlyRate: number;
}

/**
 * Calculate the total rate for a reservation stay.
 */
export function calculateRate(input: RateCalculationInput): RateCalculationResult {
  const { ratePlanId, roomTypeId, checkInDate, checkOutDate, adults, rateEntries, rateRules } =
    input;

  const nights = diffDays(checkInDate, checkOutDate);
  if (nights <= 0) {
    return {
      nights: 0,
      perNightBreakdown: [],
      totalBaseRate: 0,
      totalAdjustments: 0,
      totalRate: 0,
      averageNightlyRate: 0,
    };
  }

  const useSingle = adults <= 1;
  const activeRules = rateRules
    .filter((r) => r.isActive && (r.minNights == null || nights >= r.minNights))
    .sort((a, b) => a.priority - b.priority);

  const breakdown: NightlyRateBreakdown[] = [];

  for (let i = 0; i < nights; i++) {
    const stayDate = addDays(checkInDate, i);
    const dow = JS_DAY_MAP[stayDate.getDay()];

    // Find best matching rate entry for this date
    const entry = findBestRateEntry(rateEntries, ratePlanId, roomTypeId, stayDate, dow);
    const baseRate = entry ? (useSingle ? entry.singleRate : entry.doubleRate) : 0;

    // Apply rules
    const adjustments: { name: string; type: string; amount: number }[] = [];
    let rate = baseRate;

    for (const rule of activeRules) {
      if (!isRuleApplicable(rule, stayDate, dow, ratePlanId, roomTypeId)) continue;

      let adj = 0;
      if (rule.type === "SURCHARGE_PERCENT") {
        adj = round2(baseRate * (rule.value / 100));
      } else if (rule.type === "SURCHARGE_FIXED") {
        adj = rule.value;
      } else if (rule.type === "DISCOUNT_PERCENT") {
        adj = -round2(baseRate * (rule.value / 100));
      } else if (rule.type === "DISCOUNT_FIXED") {
        adj = -rule.value;
      }

      if (adj !== 0) {
        adjustments.push({ name: rule.type, type: rule.type, amount: adj });
        rate += adj;
      }
    }

    breakdown.push({
      date: stayDate,
      baseRate,
      adjustments,
      finalRate: Math.max(0, round2(rate)),
    });
  }

  const totalBaseRate = round2(breakdown.reduce((s, b) => s + b.baseRate, 0));
  const totalAdjustments = round2(
    breakdown.reduce((s, b) => s + b.adjustments.reduce((a, r) => a + r.amount, 0), 0)
  );
  const totalRate = round2(breakdown.reduce((s, b) => s + b.finalRate, 0));
  const averageNightlyRate = nights > 0 ? round2(totalRate / nights) : 0;

  return { nights, perNightBreakdown: breakdown, totalBaseRate, totalAdjustments, totalRate, averageNightlyRate };
}

/**
 * Quick helper — get a single average nightly rate for a stay.
 */
export function getAverageNightlyRate(input: RateCalculationInput): number {
  return calculateRate(input).averageNightlyRate;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function findBestRateEntry(
  entries: RateEntry[],
  ratePlanId: string,
  roomTypeId: string,
  date: Date,
  dow: DayOfWeek
): RateEntry | undefined {
  const matching = entries.filter(
    (e) =>
      e.ratePlanId === ratePlanId &&
      e.roomTypeId === roomTypeId &&
      e.startDate <= date &&
      e.endDate >= date &&
      (e.daysOfWeek.length === 0 || e.daysOfWeek.includes(dow))
  );

  // Most specific entry first: prefer those with daysOfWeek set
  return (
    matching.find((e) => e.daysOfWeek.length > 0) ??
    matching.find((e) => e.daysOfWeek.length === 0) ??
    undefined
  );
}

function isRuleApplicable(
  rule: RateRule,
  date: Date,
  dow: DayOfWeek,
  ratePlanId: string,
  roomTypeId: string
): boolean {
  if (rule.startDate && date < rule.startDate) return false;
  if (rule.endDate && date > rule.endDate) return false;
  if (rule.daysOfWeek.length > 0 && !rule.daysOfWeek.includes(dow)) return false;
  if (rule.ratePlanIds.length > 0 && !rule.ratePlanIds.includes(ratePlanId)) return false;
  if (rule.roomTypeIds.length > 0 && !rule.roomTypeIds.includes(roomTypeId)) return false;
  return true;
}

function diffDays(a: Date, b: Date): number {
  return Math.floor((b.getTime() - a.getTime()) / 86_400_000);
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
