import type { TodayItem } from '@x10/shared/ui';

import type { LedgerSnapshot } from './ledger';
import { formatBase } from './rules';

export type PassportLens = 'meals-lodging' | 'provided-meals' | 'over-under' | 'city' | 'receipts';
export type PassportRole = 'traveller' | 'approver';

export interface PassportTodayItem extends TodayItem {
  targetLens: PassportLens;
  focusTripId?: string | null;
  focusDayId?: string | null;
}

export function buildTodayItems(snapshot: LedgerSnapshot, role: PassportRole, viewerSub: string): PassportTodayItem[] {
  const items: PassportTodayItem[] = [];
  const summaries =
    role === 'traveller'
      ? snapshot.tripSummaries.filter((s) => s.trip.travelerSub === viewerSub)
      : snapshot.tripSummaries;
  const scoped = summaries.length > 0 ? summaries : snapshot.tripSummaries;

  // 1. Missing receipts
  const missingDays = scoped.flatMap((s) => s.days.filter((d) => d.missingReceipt).map((d) => ({ s, d })));
  if (missingDays.length > 0) {
    const first = missingDays[0];
    items.push({
      id: `receipt-${first.d.day.id}`,
      title: `${missingDays.length} lodging receipts missing`,
      meta: `${first.s.trip.tripName} · ${first.d.rate.city} (${first.d.day.day.slice(0, 10)}) awaiting signature`,
      severity: 'bad',
      value: String(missingDays.length),
      unit: 'missing',
      lens: 'Receipts',
      targetLens: 'receipts',
      focusTripId: first.s.trip.id,
      focusDayId: first.d.day.id,
    });
  }

  // 2. Days over lodging cap
  const overCapDays = scoped.flatMap((s) => s.days.filter((d) => d.overCap).map((d) => ({ s, d })));
  if (overCapDays.length > 0) {
    const first = overCapDays[0];
    items.push({
      id: `overcap-${first.d.day.id}`,
      title: `${overCapDays.length} day${overCapDays.length === 1 ? '' : 's'} over lodging cap`,
      meta: `${first.d.rate.city} (${first.d.day.day.slice(0, 10)}) exceeds cap by ${formatBase(first.d.overCapAmountBase)}`,
      severity: 'warn',
      value: formatBase(first.d.overCapAmountBase),
      unit: 'over',
      lens: 'Over/under',
      targetLens: 'over-under',
      focusTripId: first.s.trip.id,
      focusDayId: first.d.day.id,
    });
  }

  // 3. Trips over budget
  const overBudgetTrips = scoped.filter((s) => s.overBudget);
  for (const s of overBudgetTrips.slice(0, 1)) {
    items.push({
      id: `budget-${s.trip.id}`,
      title: `${s.trip.tripName} over budget`,
      meta: `${formatBase(s.overBudgetAmount)} over ${formatBase(s.trip.budget)} — cut ${s.daysToCut} day${s.daysToCut === 1 ? '' : 's'}`,
      severity: 'bad',
      value: `-${s.daysToCut}d`,
      lens: 'Over/under',
      targetLens: 'over-under',
      focusTripId: s.trip.id,
      focusDayId: s.days[s.days.length - 1]?.day.id ?? null,
    });
  }

  // 4. Long-stay (>30 nights) cap step-down
  const longStayDay = scoped.flatMap((s) => s.days.filter((d) => d.isLongStay).map((d) => ({ s, d })))[0];
  if (longStayDay) {
    items.push({
      id: `longstay-${longStayDay.d.day.id}`,
      title: `Long-stay 0.75× cap active (night ${longStayDay.d.day.consecutiveNights}+)`,
      meta: `${longStayDay.s.trip.tripName} · ${longStayDay.d.rate.city} cap reduced to ${formatBase(longStayDay.d.effectiveLodgingCapBase)}/night`,
      severity: 'info',
      value: '75%',
      lens: 'Meals/lodging',
      targetLens: 'meals-lodging',
      focusTripId: longStayDay.s.trip.id,
      focusDayId: longStayDay.d.day.id,
    });
  }

  // 5. Claims awaiting approval
  const submitted = scoped.filter((s) => s.trip.status === 'submitted');
  if (submitted.length > 0 && items.length < 5) {
    const first = submitted[0];
    items.push({
      id: `approve-${first.trip.id}`,
      title: `${submitted.length} trip${submitted.length === 1 ? '' : 's'} awaiting approval`,
      meta: `${first.trip.tripName} (${first.trip.travelerName}) · ${formatBase(first.projectedTotalBase)}`,
      severity: role === 'approver' ? 'warn' : 'info',
      value: String(submitted.length),
      unit: 'queue',
      lens: 'City',
      targetLens: 'city',
      focusTripId: first.trip.id,
      focusDayId: first.days[0]?.day.id ?? null,
    });
  }

  return items.slice(0, 5);
}
