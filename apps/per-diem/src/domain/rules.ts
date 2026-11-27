import type { Claim, Rate, Trip, TripDay } from '../model';
import {
  FULL_DAY_FRACTION,
  LONG_STAY_FACTOR,
  LONG_STAY_THRESHOLD_NIGHTS,
  MEAL_SPLITS,
  PARTIAL_DAY_FRACTION,
} from './config';

export interface MealSplitConfig {
  breakfast: number;
  lunch: number;
  dinner: number;
  incidentals: number;
}

export interface DayAllowanceResult {
  day: TripDay;
  rate: Rate;
  isFirstOrLast: boolean;
  dayFraction: number;
  grossMealsLocal: number;
  deductedMealsLocal: number;
  netMealsLocal: number;
  netMealsBase: number;
  isLongStay: boolean;
  effectiveLodgingCapLocal: number;
  effectiveLodgingCapBase: number;
  lodgingClaimedLocal: number;
  lodgingClaimedBase: number;
  lodgingPayableLocal: number;
  lodgingPayableBase: number;
  otherClaimsBase: number;
  overCap: boolean;
  overCapAmountBase: number;
  missingReceipt: boolean;
  totalAllowedBase: number;
  totalClaimedBase: number;
  utilizationRatio: number;
  claims: Claim[];
}

export interface TripSummary {
  trip: Trip;
  days: DayAllowanceResult[];
  totalMealsBase: number;
  totalLodgingCapBase: number;
  totalLodgingClaimedBase: number;
  totalLodgingPayableBase: number;
  totalOtherClaimsBase: number;
  projectedTotalBase: number;
  overBudget: boolean;
  overBudgetAmount: number;
  daysToCut: number;
  missingReceiptCount: number;
  overCapDayCount: number;
}

/**
 * Rule 3: Effective rate lookup.
 * Finds the rate row for the same city with `effectiveFrom <= day`, latest wins.
 */
export function resolveEffectiveRate(rates: Rate[], city: string, dayIso: string, fallbackRate?: Rate): Rate {
  const dayKey = dayIso.slice(0, 10);
  const matching = rates
    .filter((r) => r.city.toLowerCase() === city.toLowerCase() && r.effectiveFrom.slice(0, 10) <= dayKey)
    .sort((a, b) => b.effectiveFrom.slice(0, 10).localeCompare(a.effectiveFrom.slice(0, 10)));

  if (matching.length > 0) return matching[0];
  if (fallbackRate) return fallbackRate;
  const anyCity = rates.find((r) => r.city.toLowerCase() === city.toLowerCase());
  if (anyCity) return anyCity;
  return rates[0];
}

/**
 * Rule 1: Meal allowance for a single travel day.
 * - First and last day use fraction 0.75; full middle days use 1.0.
 * - Provided meals deduct their share (breakfast 20%, lunch 25%, dinner 45%); incidentals (10%) always remain.
 */
export function computeDayMealAllowance(
  mealsRate: number,
  isFirstOrLast: boolean,
  provided: { breakfast: boolean; lunch: boolean; dinner: boolean },
  splits: MealSplitConfig = MEAL_SPLITS,
): {
  dayFraction: number;
  grossLocal: number;
  deductedLocal: number;
  netLocal: number;
} {
  const dayFraction = isFirstOrLast ? PARTIAL_DAY_FRACTION : FULL_DAY_FRACTION;
  const grossLocal = round2(mealsRate * dayFraction);
  let deductedShare = 0;
  if (provided.breakfast) deductedShare += splits.breakfast;
  if (provided.lunch) deductedShare += splits.lunch;
  if (provided.dinner) deductedShare += splits.dinner;

  // Incidentals always remain even if all 3 meals are provided
  const maxDeductible = Math.max(0, 1 - splits.incidentals);
  const effectiveDeductedShare = Math.min(deductedShare, maxDeductible);
  const deductedLocal = round2(grossLocal * effectiveDeductedShare);
  const netLocal = round2(grossLocal - deductedLocal);

  return { dayFraction, grossLocal, deductedLocal, netLocal };
}

/**
 * Rule 2: Effective lodging cap.
 * - consecutiveNights > 30 applies LONG_STAY_FACTOR (0.75) to lodgingCap.
 * - lodgingProvided === true sets cap to 0.
 */
export function computeLodgingCap(
  baseCap: number,
  consecutiveNights: number,
  lodgingProvided: boolean,
): { isLongStay: boolean; effectiveCapLocal: number } {
  const isLongStay = consecutiveNights > LONG_STAY_THRESHOLD_NIGHTS;
  if (lodgingProvided) return { isLongStay, effectiveCapLocal: 0 };
  const effectiveCapLocal = round2(isLongStay ? baseCap * LONG_STAY_FACTOR : baseCap);
  return { isLongStay, effectiveCapLocal };
}

/**
 * Rule 4: Validate a claim against per-diem double-dipping and receipt requirements.
 */
export function validateClaim(
  category: Claim['category'],
  amount: number,
  dayHasPerDiem: boolean,
): { ok: boolean; message?: string } {
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, message: 'Claim amount must be greater than zero.' };
  }
  if (category === 'meals-actual' && dayHasPerDiem) {
    return {
      ok: false,
      message: 'Per-diem is flat: a meals-actual claim on a per-diem day is rejected as double-dipping.',
    };
  }
  return { ok: true };
}

/**
 * Compute full per-day and trip-level ledger, reconciling Rules 1–5.
 */
export function computeTripSummary(
  trip: Trip,
  allDays: TripDay[],
  allRates: Rate[],
  allClaims: Claim[],
): TripSummary {
  const tripDays = allDays
    .filter((d) => d.tripId === trip.id)
    .sort((a, b) => a.day.localeCompare(b.day));

  const rateById = new Map(allRates.map((r) => [r.id, r]));
  const claimsByDay = new Map<string, Claim[]>();
  for (const c of allClaims) {
    if (c.tripId !== trip.id) continue;
    const list = claimsByDay.get(c.tripDayId) ?? [];
    list.push(c);
    claimsByDay.set(c.tripDayId, list);
  }

  const days: DayAllowanceResult[] = tripDays.map((td, idx) => {
    const refRate = rateById.get(td.rateId) ?? allRates[0];
    const effectiveRate = resolveEffectiveRate(allRates, refRate.city, td.day, refRate);
    const isFirstOrLast = idx === 0 || idx === tripDays.length - 1;

    const meals = computeDayMealAllowance(effectiveRate.mealsRate, isFirstOrLast, {
      breakfast: td.breakfast,
      lunch: td.lunch,
      dinner: td.dinner,
    });
    const netMealsBase = round2(meals.netLocal * effectiveRate.fxToBase);

    const { isLongStay, effectiveCapLocal } = computeLodgingCap(
      effectiveRate.lodgingCap,
      td.consecutiveNights,
      td.lodgingProvided,
    );
    const effectiveLodgingCapBase = round2(effectiveCapLocal * effectiveRate.fxToBase);

    const dayClaims = claimsByDay.get(td.id) ?? [];
    let lodgingClaimedLocal = 0;
    let lodgingPayableLocal = 0;
    let otherClaimsLocal = 0;
    let missingReceipt = false;

    for (const c of dayClaims) {
      if (c.category === 'lodging') {
        lodgingClaimedLocal = round2(lodgingClaimedLocal + c.amount);
        const hasReceipt = Boolean(c.receiptRef && c.receiptRef.trim().length > 0);
        if (!hasReceipt) {
          missingReceipt = true;
        } else {
          // Payable up to effective cap
          const remainingCap = Math.max(0, effectiveCapLocal - lodgingPayableLocal);
          lodgingPayableLocal = round2(lodgingPayableLocal + Math.min(c.amount, remainingCap));
        }
      } else if (c.category === 'transport' || c.category === 'other') {
        otherClaimsLocal = round2(otherClaimsLocal + c.amount);
      }
    }

    const lodgingClaimedBase = round2(lodgingClaimedLocal * effectiveRate.fxToBase);
    const lodgingPayableBase = round2(lodgingPayableLocal * effectiveRate.fxToBase);
    const otherClaimsBase = round2(otherClaimsLocal * effectiveRate.fxToBase);

    const overCap = lodgingClaimedLocal > effectiveCapLocal + 0.001;
    const overCapAmountBase = overCap
      ? round2((lodgingClaimedLocal - effectiveCapLocal) * effectiveRate.fxToBase)
      : 0;

    const totalAllowedBase = round2(netMealsBase + effectiveLodgingCapBase);
    const totalClaimedBase = round2(netMealsBase + lodgingClaimedBase + otherClaimsBase);
    const utilizationRatio = totalAllowedBase > 0 ? totalClaimedBase / totalAllowedBase : 0;

    return {
      day: td,
      rate: effectiveRate,
      isFirstOrLast,
      dayFraction: meals.dayFraction,
      grossMealsLocal: meals.grossLocal,
      deductedMealsLocal: meals.deductedLocal,
      netMealsLocal: meals.netLocal,
      netMealsBase,
      isLongStay,
      effectiveLodgingCapLocal: effectiveCapLocal,
      effectiveLodgingCapBase,
      lodgingClaimedLocal,
      lodgingClaimedBase,
      lodgingPayableLocal,
      lodgingPayableBase,
      otherClaimsBase,
      overCap,
      overCapAmountBase,
      missingReceipt,
      totalAllowedBase,
      totalClaimedBase,
      utilizationRatio,
      claims: dayClaims,
    };
  });

  const totalMealsBase = round2(days.reduce((s, d) => s + d.netMealsBase, 0));
  const totalLodgingCapBase = round2(days.reduce((s, d) => s + d.effectiveLodgingCapBase, 0));
  const totalLodgingClaimedBase = round2(days.reduce((s, d) => s + d.lodgingClaimedBase, 0));
  const totalLodgingPayableBase = round2(days.reduce((s, d) => s + d.lodgingPayableBase, 0));
  const totalOtherClaimsBase = round2(days.reduce((s, d) => s + d.otherClaimsBase, 0));

  // Rule 5: projected = daily meal allowances + lodging claims + other claims
  const projectedTotalBase = round2(totalMealsBase + totalLodgingClaimedBase + totalOtherClaimsBase);
  const overBudget = projectedTotalBase > trip.budget + 0.001;
  const overBudgetAmount = overBudget ? round2(projectedTotalBase - trip.budget) : 0;
  const avgDailyCost = days.length > 0 ? projectedTotalBase / days.length : 0;
  const daysToCut = overBudget && avgDailyCost > 0 ? Math.ceil(overBudgetAmount / avgDailyCost) : 0;

  return {
    trip,
    days,
    totalMealsBase,
    totalLodgingCapBase,
    totalLodgingClaimedBase,
    totalLodgingPayableBase,
    totalOtherClaimsBase,
    projectedTotalBase,
    overBudget,
    overBudgetAmount,
    daysToCut,
    missingReceiptCount: days.filter((d) => d.missingReceipt).length,
    overCapDayCount: days.filter((d) => d.overCap).length,
  };
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatBase(n: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: n % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);
}

export function formatLocal(n: number, currency: string): string {
  return `${currency} ${n.toFixed(n % 1 === 0 ? 0 : 2)}`;
}

export function buildExpenseCsv(summaries: TripSummary[]): string {
  const header = [
    'Trip',
    'Traveller',
    'Status',
    'Date',
    'City',
    'Currency',
    'FX to USD',
    'Day Fraction',
    'Meal Per-Diem (USD)',
    'Lodging Cap (USD)',
    'Lodging Claimed (USD)',
    'Lodging Payable (USD)',
    'Other Claims (USD)',
    'Long Stay (>30n)',
    'Over Cap',
    'Missing Receipt',
  ];
  const lines = [header.join(',')];
  for (const s of summaries) {
    for (const d of s.days) {
      lines.push(
        [
          `"${s.trip.tripName.replace(/"/g, '""')}"`,
          `"${s.trip.travelerName.replace(/"/g, '""')}"`,
          s.trip.status,
          d.day.day.slice(0, 10),
          d.rate.city,
          d.rate.currency,
          d.rate.fxToBase.toFixed(4),
          d.dayFraction.toFixed(2),
          d.netMealsBase.toFixed(2),
          d.effectiveLodgingCapBase.toFixed(2),
          d.lodgingClaimedBase.toFixed(2),
          d.lodgingPayableBase.toFixed(2),
          d.otherClaimsBase.toFixed(2),
          d.isLongStay ? 'Yes' : 'No',
          d.overCap ? 'Yes' : 'No',
          d.missingReceipt ? 'Yes' : 'No',
        ].join(','),
      );
    }
  }
  return lines.join('\n');
}
