import { describe, expect, it } from 'vitest';

import type { Claim, Rate, Trip, TripDay } from '../model';
import {
  computeDayMealAllowance,
  computeLodgingCap,
  computeTripSummary,
  resolveEffectiveRate,
  validateClaim,
} from './rules';

describe('Rule 1 (AC1): First/last day 0.75 fraction & exact provided-meal deductions', () => {
  it('applies 0.75 on first/last day and 1.0 on full days', () => {
    const partial = computeDayMealAllowance(100, true, { breakfast: false, lunch: false, dinner: false });
    expect(partial.dayFraction).toBe(0.75);
    expect(partial.grossLocal).toBe(75);
    expect(partial.netLocal).toBe(75);

    const full = computeDayMealAllowance(100, false, { breakfast: false, lunch: false, dinner: false });
    expect(full.dayFraction).toBe(1.0);
    expect(full.netLocal).toBe(100);
  });

  it('deducts breakfast 20%, lunch 25%, dinner 45% and preserves 10% incidentals', () => {
    // Full day $100 with breakfast (20%) + dinner (45%) provided -> 65% deducted -> $35 left
    const bd = computeDayMealAllowance(100, false, { breakfast: true, lunch: false, dinner: true });
    expect(bd.deductedLocal).toBe(65);
    expect(bd.netLocal).toBe(35);

    // Partial day $100 * 0.75 = $75 with all 3 meals provided -> 90% deducted -> 10% incidentals ($7.50) remain
    const allThree = computeDayMealAllowance(100, true, { breakfast: true, lunch: true, dinner: true });
    expect(allThree.grossLocal).toBe(75);
    expect(allThree.deductedLocal).toBe(67.5);
    expect(allThree.netLocal).toBe(7.5);
  });
});

describe('Rule 2 (AC2): Long-stay lodging cap (night 31+) & missing receipt check', () => {
  it('applies full cap up to night 30 and LONG_STAY_FACTOR (0.75) from night 31 onwards', () => {
    expect(computeLodgingCap(200, 30, false)).toEqual({ isLongStay: false, effectiveCapLocal: 200 });
    expect(computeLodgingCap(200, 31, false)).toEqual({ isLongStay: true, effectiveCapLocal: 150 });
    expect(computeLodgingCap(200, 38, true)).toEqual({ isLongStay: true, effectiveCapLocal: 0 });
  });
});

describe('Rule 3 (AC3): Rate effectiveFrom applies to subsequent days only', () => {
  const rates: Rate[] = [
    {
      id: 'r1',
      city: 'Zurich',
      country: 'CH',
      currency: 'CHF',
      mealsRate: 110,
      lodgingCap: 260,
      fxToBase: 1.12,
      effectiveFrom: '2026-10-01T00:00:00.000Z',
      createdBySub: 'admin',
    },
    {
      id: 'r2',
      city: 'Zurich',
      country: 'CH',
      currency: 'CHF',
      mealsRate: 128,
      lodgingCap: 290,
      fxToBase: 1.14,
      effectiveFrom: '2026-11-15T00:00:00.000Z',
      createdBySub: 'admin',
    },
  ];

  it('uses older rate before effectiveFrom and newer rate on/after effectiveFrom', () => {
    expect(resolveEffectiveRate(rates, 'Zurich', '2026-11-14T00:00:00.000Z').id).toBe('r1');
    expect(resolveEffectiveRate(rates, 'Zurich', '2026-11-15T00:00:00.000Z').id).toBe('r2');
    expect(resolveEffectiveRate(rates, 'Zurich', '2026-11-20T00:00:00.000Z').id).toBe('r2');
  });
});

describe('Rule 4 & 5 (AC4): Double-dipping rejection, receipt check, and over-budget daysToCut', () => {
  it('rejects meals-actual on a per-diem day', () => {
    const res = validateClaim('meals-actual', 42, true);
    expect(res.ok).toBe(false);
    expect(res.message).toMatch(/double-dipping/i);

    expect(validateClaim('lodging', 200, true).ok).toBe(true);
  });

  it('flags missing lodging receipt as non-payable and computes over-budget days to cut', () => {
    const rate: Rate = {
      id: 'r-lon',
      city: 'London',
      country: 'GB',
      currency: 'GBP',
      mealsRate: 100,
      lodgingCap: 200,
      fxToBase: 1.0,
      effectiveFrom: '2026-01-01T00:00:00.000Z',
      createdBySub: 'admin',
    };
    const trip: Trip = {
      id: 't1',
      tripName: 'Test Trip',
      travelerSub: 'u1',
      travelerName: 'Liam',
      budget: 250,
      status: 'draft',
      approverSub: null,
    };
    const days: TripDay[] = [
      { id: 'd1', tripId: 't1', travelerSub: 'u1', day: '2026-11-10T00:00:00.000Z', rateId: 'r-lon', breakfast: false, lunch: false, dinner: false, lodgingProvided: false, consecutiveNights: 1 },
      { id: 'd2', tripId: 't1', travelerSub: 'u1', day: '2026-11-11T00:00:00.000Z', rateId: 'r-lon', breakfast: false, lunch: false, dinner: false, lodgingProvided: false, consecutiveNights: 2 },
    ];
    const claims: Claim[] = [
      { id: 'c1', tripId: 't1', travelerSub: 'u1', tripDayId: 'd1', category: 'lodging', amount: 220, receiptRef: null },
    ];

    const summary = computeTripSummary(trip, days, [rate], claims);
    expect(summary.days[0].missingReceipt).toBe(true);
    expect(summary.days[0].lodgingPayableBase).toBe(0);
    expect(summary.days[0].overCap).toBe(true);
    expect(summary.overBudget).toBe(true);
    expect(summary.daysToCut).toBeGreaterThanOrEqual(1);
  });
});
