import { PermissionError, RuleError, type DataStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import type { Claim, ClaimCategory, Rate, Schema, Trip, TripDay, TripStatus } from '../model';
import { computeTripSummary, validateClaim, type DayAllowanceResult, type TripSummary } from './rules';

export interface LedgerSnapshot {
  rates: Rate[];
  trips: Trip[];
  days: TripDay[];
  claims: Claim[];
  people: Person[];
  tripSummaries: TripSummary[];
  allDayResults: DayAllowanceResult[];
  totalMealsBase: number;
  totalLodgingClaimedBase: number;
  totalLodgingPayableBase: number;
  totalProjectedBase: number;
  missingReceiptCount: number;
  overCapDayCount: number;
  awaitingApprovalCount: number;
}

export async function loadLedgerSnapshot(store: DataStore<Schema>): Promise<LedgerSnapshot> {
  const [rates, trips, days, claims, people] = await Promise.all([
    store.repo('Rate').list({ orderBy: { field: 'effectiveFrom', dir: 'desc' } }),
    store.repo('Trip').list({ orderBy: { field: 'tripName', dir: 'asc' } }),
    store.repo('TripDay').list({ orderBy: { field: 'day', dir: 'asc' } }),
    store.repo('Claim').list(),
    store.repo('Person').list({ orderBy: { field: 'displayName', dir: 'asc' } }),
  ]);

  const tripSummaries = trips.map((t) => computeTripSummary(t, days, rates, claims));
  const allDayResults = tripSummaries.flatMap((s) => s.days);

  return {
    rates,
    trips,
    days,
    claims,
    people,
    tripSummaries,
    allDayResults,
    totalMealsBase: tripSummaries.reduce((s, t) => s + t.totalMealsBase, 0),
    totalLodgingClaimedBase: tripSummaries.reduce((s, t) => s + t.totalLodgingClaimedBase, 0),
    totalLodgingPayableBase: tripSummaries.reduce((s, t) => s + t.totalLodgingPayableBase, 0),
    totalProjectedBase: tripSummaries.reduce((s, t) => s + t.projectedTotalBase, 0),
    missingReceiptCount: tripSummaries.reduce((s, t) => s + t.missingReceiptCount, 0),
    overCapDayCount: tripSummaries.reduce((s, t) => s + t.overCapDayCount, 0),
    awaitingApprovalCount: trips.filter((t) => t.status === 'submitted').length,
  };
}

export function filterSummariesForViewer(
  summaries: TripSummary[],
  viewerSub: string,
  role: 'traveller' | 'approver',
): TripSummary[] {
  if (role === 'traveller') {
    const own = summaries.filter((s) => s.trip.travelerSub === viewerSub);
    return own.length > 0 ? own : summaries;
  }
  return summaries;
}

export interface LogTripDayInput {
  tripId: string;
  travelerSub: string;
  dayIso: string;
  rateId: string;
  breakfast: boolean;
  lunch: boolean;
  dinner: boolean;
  lodgingProvided: boolean;
  consecutiveNights: number;
}

export async function logTripDay(store: DataStore<Schema>, input: LogTripDayInput): Promise<TripDay> {
  const trip = await store.repo('Trip').get(input.tripId);
  if (!trip) throw new RuleError('Trip not found.');
  if (trip.travelerSub !== input.travelerSub) {
    throw new PermissionError('You can only stamp travel days on your own trips.');
  }
  if (!Number.isInteger(input.consecutiveNights) || input.consecutiveNights < 1) {
    throw new RuleError('Consecutive nights must be at least 1.');
  }

  return store.repo('TripDay').create({
    tripId: input.tripId,
    travelerSub: input.travelerSub,
    day: input.dayIso,
    rateId: input.rateId,
    breakfast: input.breakfast,
    lunch: input.lunch,
    dinner: input.dinner,
    lodgingProvided: input.lodgingProvided,
    consecutiveNights: input.consecutiveNights,
  });
}

export interface AddClaimInput {
  tripId: string;
  tripDayId: string;
  travelerSub: string;
  category: ClaimCategory;
  amount: number;
  receiptRef?: string | null;
}

export async function addClaim(store: DataStore<Schema>, input: AddClaimInput): Promise<Claim> {
  const [trip, days, rates, claims] = await Promise.all([
    store.repo('Trip').get(input.tripId),
    store.repo('TripDay').list(),
    store.repo('Rate').list(),
    store.repo('Claim').list(),
  ]);

  if (!trip) throw new RuleError('Trip not found.');
  if (trip.travelerSub !== input.travelerSub) {
    throw new PermissionError('You can only attach claims to your own trips.');
  }

  const summary = computeTripSummary(trip, days, rates, claims);
  const dayResult = summary.days.find((d) => d.day.id === input.tripDayId);
  if (!dayResult) throw new RuleError('Selected travel day does not belong to this trip.');

  const check = validateClaim(input.category, input.amount, dayResult.netMealsLocal > 0);
  if (!check.ok) {
    throw new RuleError(check.message ?? 'Claim rejected.');
  }

  return store.repo('Claim').create({
    tripId: input.tripId,
    travelerSub: input.travelerSub,
    tripDayId: input.tripDayId,
    category: input.category,
    amount: input.amount,
    receiptRef: input.receiptRef?.trim() || null,
  });
}

export async function decideTripStatus(
  store: DataStore<Schema>,
  input: {
    tripId: string;
    nextStatus: Extract<TripStatus, 'approved' | 'draft' | 'paid'>;
    approverSub: string;
    approverIsAdmin: boolean;
  },
): Promise<Trip> {
  if (!input.approverIsAdmin) {
    throw new PermissionError('Only an Approver (admin) can approve, return, or mark trips paid.');
  }
  const trip = await store.repo('Trip').get(input.tripId);
  if (!trip) throw new RuleError('Trip not found.');
  if (trip.travelerSub === input.approverSub) {
    throw new RuleError('Separation of duties: an approver cannot approve their own trip.');
  }

  return store.repo('Trip').update(trip.id, {
    status: input.nextStatus,
    approverSub: input.approverSub,
  });
}

export async function createCityRate(
  store: DataStore<Schema>,
  input: {
    city: string;
    country: string;
    currency: string;
    mealsRate: number;
    lodgingCap: number;
    fxToBase: number;
    effectiveFrom: string;
    createdBySub: string;
    isAdmin: boolean;
  },
): Promise<Rate> {
  if (!input.isAdmin) {
    throw new PermissionError('Only an Approver (admin) can publish city rate cards.');
  }
  if (input.mealsRate <= 0 || input.lodgingCap <= 0 || input.fxToBase <= 0) {
    throw new RuleError('Meals rate, lodging cap, and FX rate must be positive numbers.');
  }

  return store.repo('Rate').create({
    city: input.city.trim(),
    country: input.country.trim().toUpperCase(),
    currency: input.currency.trim().toUpperCase(),
    mealsRate: input.mealsRate,
    lodgingCap: input.lodgingCap,
    fxToBase: input.fxToBase,
    effectiveFrom: input.effectiveFrom,
    createdBySub: input.createdBySub,
  });
}
