import type { DataStore } from '@x10/shared/data';
import { addDays } from '@x10/shared/lib';
import type { SeedContext } from '@x10/shared/runtime';

import type { Schema } from './model';

/**
 * Deterministic seed matching Day 6.7 spec:
 * - 3 trips:
 *   1. Year-End Summit (3 cities: Zurich, London, Toronto — 9 days, crossing a mid-trip Zurich rate change)
 *   2. Nordic Partner Workshop (1 city: Toronto — 5 days)
 *   3. Winter Core Migration (long 38-night project stay in London — 17 logged days spanning nights 22..38)
 * - 3 cities with effective dates (4 Rate rows: Zurich base + Zurich mid-trip update, London, Toronto)
 * - 31 total days (9 + 5 + 17) with mixed provided meals
 * - 12 claims with 2 missing receipts and 1 over-cap day
 */
export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const [approver, traveler, viewer] = ctx.people;

  const rateRepo = store.repo('Rate');
  const tripRepo = store.repo('Trip');
  const dayRepo = store.repo('TripDay');
  const claimRepo = store.repo('Claim');

  // City rates with effective dates (Zurich has a mid-trip rate increase effective 12 days ago)
  const zurichBase = await rateRepo.create({
    city: 'Zurich',
    country: 'CH',
    currency: 'CHF',
    mealsRate: 110,
    lodgingCap: 260,
    fxToBase: 1.12,
    effectiveFrom: addDays(ctx.now, -60),
    createdBySub: approver.sub,
  });

  // Mid-trip rate change for Zurich: effective -12 days (applies to Summit day 3 onwards, not days 1–2!)
  await rateRepo.create({
    city: 'Zurich',
    country: 'CH',
    currency: 'CHF',
    mealsRate: 128,
    lodgingCap: 290,
    fxToBase: 1.14,
    effectiveFrom: addDays(ctx.now, -12),
    createdBySub: approver.sub,
  });

  const londonRate = await rateRepo.create({
    city: 'London',
    country: 'GB',
    currency: 'GBP',
    mealsRate: 85,
    lodgingCap: 220,
    fxToBase: 1.27,
    effectiveFrom: addDays(ctx.now, -60),
    createdBySub: approver.sub,
  });

  const torontoRate = await rateRepo.create({
    city: 'Toronto',
    country: 'CA',
    currency: 'CAD',
    mealsRate: 96,
    lodgingCap: 240,
    fxToBase: 0.73,
    effectiveFrom: addDays(ctx.now, -60),
    createdBySub: approver.sub,
  });

  // Trip 1: 3-city Year-End Summit (9 days, -14 to -6)
  const summitTrip = await tripRepo.create({
    tripName: 'Year-End Summit (3 Cities)',
    travelerSub: traveler.sub,
    travelerName: traveler.displayName,
    budget: 2600,
    status: 'submitted',
    approverSub: null,
  });

  const summitPlan = [
    { offset: -14, rateId: zurichBase.id, b: false, l: false, d: true, lodg: false, nights: 1 }, // Day 1 (0.75, old ZRH rate)
    { offset: -13, rateId: zurichBase.id, b: true, l: false, d: false, lodg: false, nights: 2 }, // Day 2 (old ZRH rate)
    { offset: -12, rateId: zurichBase.id, b: true, l: true, d: false, lodg: false, nights: 3 }, // Day 3 (NEW ZRH rate applies!)
    { offset: -11, rateId: londonRate.id, b: true, l: false, d: true, lodg: false, nights: 1 },
    { offset: -10, rateId: londonRate.id, b: false, l: true, d: false, lodg: false, nights: 2 },
    { offset: -9, rateId: londonRate.id, b: true, l: false, d: false, lodg: false, nights: 3 },
    { offset: -8, rateId: torontoRate.id, b: true, l: true, d: false, lodg: false, nights: 1 },
    { offset: -7, rateId: torontoRate.id, b: false, l: false, d: true, lodg: false, nights: 2 },
    { offset: -6, rateId: torontoRate.id, b: true, l: false, d: false, lodg: true, nights: 3 }, // Last day (0.75)
  ];

  const summitDays = [];
  for (const p of summitPlan) {
    summitDays.push(
      await dayRepo.create({
        tripId: summitTrip.id,
        travelerSub: traveler.sub,
        day: addDays(ctx.now, p.offset),
        rateId: p.rateId,
        breakfast: p.b,
        lunch: p.l,
        dinner: p.d,
        lodgingProvided: p.lodg,
        consecutiveNights: p.nights,
      }),
    );
  }

  // Trip 2: 5-day single city (Toronto, -28 to -24)
  const workshopTrip = await tripRepo.create({
    tripName: 'Toronto Partner Workshop',
    travelerSub: traveler.sub,
    travelerName: traveler.displayName,
    budget: 1400,
    status: 'approved',
    approverSub: approver.sub,
  });

  const workshopDays = [];
  for (let i = 0; i < 5; i++) {
    workshopDays.push(
      await dayRepo.create({
        tripId: workshopTrip.id,
        travelerSub: traveler.sub,
        day: addDays(ctx.now, -28 + i),
        rateId: torontoRate.id,
        breakfast: i > 0,
        lunch: i === 2,
        dinner: i === 1,
        lodgingProvided: i === 4,
        consecutiveNights: i + 1,
      }),
    );
  }

  // Trip 3: Long 38-night project stay in London (17 logged days covering nights 22..38 -> nights 31..38 use 0.75x cap!)
  const longTrip = await tripRepo.create({
    tripName: 'London Core Migration (38 Nights)',
    travelerSub: viewer.sub,
    travelerName: viewer.displayName,
    budget: 2400, // intentionally over-budget so Today panel flags days to cut
    status: 'submitted',
    approverSub: null,
  });

  const longDays = [];
  for (let i = 0; i < 17; i++) {
    const nightNum = 22 + i; // 22..38 (8 nights are > 30 -> long-stay 0.75x cap!)
    longDays.push(
      await dayRepo.create({
        tripId: longTrip.id,
        travelerSub: viewer.sub,
        day: addDays(ctx.now, -18 + i),
        rateId: londonRate.id,
        breakfast: i % 2 === 0,
        lunch: i % 5 === 0,
        dinner: i % 4 === 0,
        lodgingProvided: false,
        consecutiveNights: nightNum,
      }),
    );
  }

  // 12 Claims across the 3 trips (including 2 missing receipts and 1 over-cap day)
  // Summit claims (6 claims: 1 missing receipt, 1 over-cap day in London)
  await claimRepo.create({
    tripId: summitTrip.id,
    travelerSub: traveler.sub,
    tripDayId: summitDays[0].id,
    category: 'lodging',
    amount: 245,
    receiptRef: 'ZRH-HTL-8810',
  });
  await claimRepo.create({
    tripId: summitTrip.id,
    travelerSub: traveler.sub,
    tripDayId: summitDays[1].id,
    category: 'lodging',
    amount: 250,
    receiptRef: 'ZRH-HTL-8811',
  });
  await claimRepo.create({
    tripId: summitTrip.id,
    travelerSub: traveler.sub,
    tripDayId: summitDays[2].id,
    category: 'lodging',
    amount: 270,
    receiptRef: null, // Missing receipt #1
  });
  await claimRepo.create({
    tripId: summitTrip.id,
    travelerSub: traveler.sub,
    tripDayId: summitDays[3].id,
    category: 'lodging',
    amount: 265, // Over London cap of £220 -> Over-cap day!
    receiptRef: 'LON-HTL-4402',
  });
  await claimRepo.create({
    tripId: summitTrip.id,
    travelerSub: traveler.sub,
    tripDayId: summitDays[4].id,
    category: 'lodging',
    amount: 210,
    receiptRef: 'LON-HTL-4403',
  });
  await claimRepo.create({
    tripId: summitTrip.id,
    travelerSub: traveler.sub,
    tripDayId: summitDays[6].id,
    category: 'transport',
    amount: 64,
    receiptRef: 'YYZ-UPX-109',
  });

  // Workshop claims (2 claims)
  await claimRepo.create({
    tripId: workshopTrip.id,
    travelerSub: traveler.sub,
    tripDayId: workshopDays[0].id,
    category: 'lodging',
    amount: 215,
    receiptRef: 'YYZ-HTL-3101',
  });
  await claimRepo.create({
    tripId: workshopTrip.id,
    travelerSub: traveler.sub,
    tripDayId: workshopDays[1].id,
    category: 'lodging',
    amount: 215,
    receiptRef: 'YYZ-HTL-3102',
  });

  // Long stay claims (4 claims: includes Missing receipt #2 on night 31 long-stay day)
  await claimRepo.create({
    tripId: longTrip.id,
    travelerSub: viewer.sub,
    tripDayId: longDays[0].id, // night 22 (standard cap £220)
    category: 'lodging',
    amount: 205,
    receiptRef: 'LON-LNG-901',
  });
  await claimRepo.create({
    tripId: longTrip.id,
    travelerSub: viewer.sub,
    tripDayId: longDays[8].id, // night 30 (standard cap £220)
    category: 'lodging',
    amount: 210,
    receiptRef: 'LON-LNG-909',
  });
  await claimRepo.create({
    tripId: longTrip.id,
    travelerSub: viewer.sub,
    tripDayId: longDays[9].id, // night 31 (long-stay cap £165!)
    category: 'lodging',
    amount: 160,
    receiptRef: null, // Missing receipt #2
  });
  await claimRepo.create({
    tripId: longTrip.id,
    travelerSub: viewer.sub,
    tripDayId: longDays[12].id, // night 34 (long-stay cap £165)
    category: 'lodging',
    amount: 162,
    receiptRef: 'LON-LNG-913',
  });
}
