import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import { personas } from '../app.config';
import { defs, type Schema } from '../model';
import { seed } from '../seed';
import { addClaim, decideTripStatus, loadLedgerSnapshot } from './ledger';

async function setupSeeded() {
  const store = createMemoryStore<Schema>(defs);
  const nowDate = new Date('2026-11-26T12:00:00.000Z');
  const people = [];
  for (const p of personas) {
    people.push(
      await store.repo('Person').create({
        sub: p.sub,
        displayName: p.name,
        email: p.email,
        isAdmin: p.isAdmin,
        createdAt: nowDate.toISOString(),
      }),
    );
  }
  const ctx: SeedContext = { now: nowDate, people, personas };
  await seed(store, ctx);
  return { store, people };
}

describe('Per Diem domain store workflows', () => {
  it('seeds exact spec counts: 3 trips, 31 days, 12 claims, 2 missing receipts, 1 over-cap day, mid-trip rate change, long-stay 0.75x', async () => {
    const { store } = await setupSeeded();
    const snap = await loadLedgerSnapshot(store);

    expect(snap.trips).toHaveLength(3);
    expect(snap.days).toHaveLength(31);
    expect(snap.claims).toHaveLength(12);
    expect(snap.missingReceiptCount).toBe(2);
    expect(snap.overCapDayCount).toBe(1);

    // Mid-trip rate change on Summit trip: day 1 & 2 use 110 CHF, day 3 uses 128 CHF
    const summit = snap.tripSummaries.find((s) => s.trip.tripName.includes('Summit'))!;
    expect(summit.days[0].rate.mealsRate).toBe(110);
    expect(summit.days[1].rate.mealsRate).toBe(110);
    expect(summit.days[2].rate.mealsRate).toBe(128);

    // Long stay trip: night 30 has cap 220 GBP, night 31 drops to 165 GBP
    const longStay = snap.tripSummaries.find((s) => s.trip.tripName.includes('38 Nights'))!;
    const n30 = longStay.days.find((d) => d.day.consecutiveNights === 30)!;
    const n31 = longStay.days.find((d) => d.day.consecutiveNights === 31)!;
    expect(n30.effectiveLodgingCapLocal).toBe(220);
    expect(n31.effectiveLodgingCapLocal).toBe(165);
  });

  it('rejects meals-actual double-dipping and enforces approver != traveller', async () => {
    const { store } = await setupSeeded();
    const snap = await loadLedgerSnapshot(store);
    const summit = snap.tripSummaries.find((s) => s.trip.tripName.includes('Summit'))!;

    await expect(
      addClaim(store, {
        tripId: summit.trip.id,
        tripDayId: summit.days[0].day.id,
        travelerSub: summit.trip.travelerSub,
        category: 'meals-actual',
        amount: 45,
        receiptRef: 'RCP-1',
      }),
    ).rejects.toThrow(/double-dipping/i);

    await expect(
      decideTripStatus(store, {
        tripId: summit.trip.id,
        nextStatus: 'approved',
        approverSub: summit.trip.travelerSub,
        approverIsAdmin: true,
      }),
    ).rejects.toThrow(/cannot approve their own trip/i);
  });
});
