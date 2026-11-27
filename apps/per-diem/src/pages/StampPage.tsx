import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Badge,
  Button,
  Callout,
  Checkbox,
  DataState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Select,
  Stat,
  StatStrip,
} from '@x10/shared/ui';

import type { ClaimCategory, Schema } from '../model';
import { CLAIM_CATEGORIES } from '../domain/config';
import { addClaim, loadLedgerSnapshot, logTripDay } from '../domain/ledger';
import { formatBase } from '../domain/rules';

export function StampPage() {
  const { store, me } = useApp<Schema>();
  const loader = useCallback(() => loadLedgerSnapshot(store), [store]);
  const state = useAsync(loader, [loader]);
  usePolling(state.reload, 5000);

  const snap = state.data ?? null;
  const myTrips = useMemo(() => {
    if (!snap) return [];
    const own = snap.trips.filter((t) => t.travelerSub === me.sub);
    return own.length > 0 ? own : snap.trips;
  }, [snap, me.sub]);

  // Day form state
  const [tripId, setTripId] = useState('');
  const [dayDate, setDayDate] = useState('2026-11-26');
  const [rateId, setRateId] = useState('');
  const [breakfast, setBreakfast] = useState(true);
  const [lunch, setLunch] = useState(false);
  const [dinner, setDinner] = useState(false);
  const [lodgingProvided, setLodgingProvided] = useState(false);
  const [consecutiveNights, setConsecutiveNights] = useState('1');
  const [dayError, setDayError] = useState<string | null>(null);
  const [daySuccess, setDaySuccess] = useState<string | null>(null);

  // Claim form state
  const [claimDayId, setClaimDayId] = useState('');
  const [category, setCategory] = useState<ClaimCategory>('lodging');
  const [amount, setAmount] = useState('195');
  const [receiptRef, setReceiptRef] = useState('');
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claimSuccess, setClaimSuccess] = useState<string | null>(null);

  const activeTripId = tripId || myTrips[0]?.id || '';
  const activeTrip = myTrips.find((t) => t.id === activeTripId) ?? null;
  const activeRateId = rateId || snap?.rates[0]?.id || '';

  const tripDays = useMemo(
    () => (snap ? snap.days.filter((d) => d.tripId === activeTripId) : []),
    [snap, activeTripId],
  );
  const activeClaimDayId = claimDayId || tripDays[0]?.id || '';

  const handleLogDay = async (e: FormEvent) => {
    e.preventDefault();
    setDayError(null);
    setDaySuccess(null);
    if (!activeTrip || !activeRateId) return;
    try {
      await logTripDay(store, {
        tripId: activeTrip.id,
        travelerSub: activeTrip.travelerSub,
        dayIso: `${dayDate}T00:00:00.000Z`,
        rateId: activeRateId,
        breakfast,
        lunch,
        dinner,
        lodgingProvided,
        consecutiveNights: Number.parseInt(consecutiveNights, 10) || 1,
      });
      setDaySuccess(`Stamped ${dayDate} onto ${activeTrip.tripName}.`);
      await state.reload();
    } catch (err) {
      setDayError(err instanceof Error ? err.message : 'Unable to stamp travel day.');
    }
  };

  const handleAddClaim = async (e: FormEvent) => {
    e.preventDefault();
    setClaimError(null);
    setClaimSuccess(null);
    if (!activeTrip || !activeClaimDayId) return;
    try {
      const created = await addClaim(store, {
        tripId: activeTrip.id,
        tripDayId: activeClaimDayId,
        travelerSub: activeTrip.travelerSub,
        category,
        amount: Number.parseFloat(amount),
        receiptRef,
      });
      setClaimSuccess(
        created.category === 'lodging' && !created.receiptRef
          ? `Logged lodging claim (${created.amount}) — flagged as missing receipt (not payable until receipt attached).`
          : `Logged ${created.category} claim (${created.amount}).`,
      );
      setReceiptRef('');
      await state.reload();
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Unable to add claim.');
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
      <PageHeader title="Stamp" subtitle="Log travel days, provided meals, and receipted claims" />

      <DataState state={state}>
        {(data) => (
          <>
            <StatStrip>
              <Stat label="Logged days" value={String(data.days.length)} />
              <Stat label="Claims" value={String(data.claims.length)} />
              <Stat label="Missing receipts" value={String(data.missingReceiptCount)} tone={data.missingReceiptCount > 0 ? 'bad' : 'ok'} />
              <Stat label="Total meal per-diem" value={formatBase(data.totalMealsBase)} />
            </StatStrip>

            <div className="grid gap-6 lg:grid-cols-2">
              <Section title="Stamp a travel day">
                <form onSubmit={handleLogDay} className="space-y-4 rounded-xl border border-line bg-surface p-4">
                  <Field label="Trip" htmlFor="stamp-trip">
                    <Select id="stamp-trip" aria-label="Trip" value={activeTripId} onChange={(e) => setTripId(e.target.value)}>
                      {myTrips.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.tripName}
                        </option>
                      ))}
                    </Select>
                  </Field>

                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Date" htmlFor="stamp-date">
                      <Input id="stamp-date" aria-label="Travel date" type="date" value={dayDate} onChange={(e) => setDayDate(e.target.value)} />
                    </Field>
                    <Field label="Consecutive nights" htmlFor="stamp-nights">
                      <Input
                        id="stamp-nights"
                        aria-label="Consecutive nights"
                        type="number"
                        min={1}
                        value={consecutiveNights}
                        onChange={(e) => setConsecutiveNights(e.target.value)}
                      />
                    </Field>
                  </div>

                  <Field label="City rate card" htmlFor="stamp-rate">
                    <Select id="stamp-rate" aria-label="City rate" value={activeRateId} onChange={(e) => setRateId(e.target.value)}>
                      {data.rates.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.city} ({r.currency}) · meals {r.mealsRate} / cap {r.lodgingCap} (eff {r.effectiveFrom.slice(0, 10)})
                        </option>
                      ))}
                    </Select>
                  </Field>

                  <div className="flex flex-wrap gap-4 pt-1">
                    <Checkbox checked={breakfast} onChange={setBreakfast} label="Breakfast provided (−20%)" />
                    <Checkbox checked={lunch} onChange={setLunch} label="Lunch provided (−25%)" />
                    <Checkbox checked={dinner} onChange={setDinner} label="Dinner provided (−45%)" />
                    <Checkbox checked={lodgingProvided} onChange={setLodgingProvided} label="Lodging provided" />
                  </div>

                  {dayError && <InlineError error={dayError} />}
                  {daySuccess && (
                    <Callout tone="ok" title="Day stamped">
                      {daySuccess}
                    </Callout>
                  )}

                  <Button type="submit">Stamp travel day</Button>
                </form>
              </Section>

              <Section title="Attach expense claim">
                <form onSubmit={handleAddClaim} className="space-y-4 rounded-xl border border-line bg-surface p-4">
                  <Field label="Travel day" htmlFor="claim-day">
                    <Select id="claim-day" aria-label="Travel day" value={activeClaimDayId} onChange={(e) => setClaimDayId(e.target.value)}>
                      {tripDays.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.day.slice(0, 10)} (night {d.consecutiveNights})
                        </option>
                      ))}
                    </Select>
                  </Field>

                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Category" htmlFor="claim-category">
                      <Select
                        id="claim-category"
                        aria-label="Claim category"
                        value={category}
                        onChange={(e) => setCategory(e.target.value as ClaimCategory)}
                      >
                        {CLAIM_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </Select>
                    </Field>

                    <Field label="Amount (city currency)" htmlFor="claim-amount">
                      <Input
                        id="claim-amount"
                        aria-label="Claim amount"
                        type="number"
                        min={1}
                        step="0.01"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                      />
                    </Field>
                  </div>

                  <Field label="Receipt reference (required for lodging payout)" htmlFor="claim-receipt">
                    <Input
                      id="claim-receipt"
                      aria-label="Receipt reference"
                      value={receiptRef}
                      onChange={(e) => setReceiptRef(e.target.value)}
                      placeholder="Leave blank to test missing-receipt flag"
                      maxLength={40}
                    />
                  </Field>

                  <div className="flex items-center gap-2 text-xs text-muted">
                    <Badge tone="info">Rule 4</Badge>
                    <span>Meals-actual on a per-diem day is rejected as double-dipping.</span>
                  </div>

                  {claimError && <InlineError error={claimError} />}
                  {claimSuccess && (
                    <Callout tone={claimSuccess.includes('flagged') ? 'warn' : 'ok'} title="Claim recorded">
                      {claimSuccess}
                    </Callout>
                  )}

                  <Button type="submit">Add claim</Button>
                </form>
              </Section>
            </div>
          </>
        )}
      </DataState>
    </div>
  );
}
