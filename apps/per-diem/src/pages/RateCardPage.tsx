import { useCallback, useState, type FormEvent } from 'react';
import { useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Badge,
  Button,
  Callout,
  DataState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import type { Schema } from '../model';
import { createCityRate, loadLedgerSnapshot } from '../domain/ledger';
import { formatLocal } from '../domain/rules';

export function RateCardPage() {
  const { store, me } = useApp<Schema>();
  const loader = useCallback(() => loadLedgerSnapshot(store), [store]);
  const state = useAsync(loader, [loader]);
  usePolling(state.reload, 5000);

  const [city, setCity] = useState('Zurich');
  const [country, setCountry] = useState('CH');
  const [currency, setCurrency] = useState('CHF');
  const [mealsRate, setMealsRate] = useState('135');
  const [lodgingCap, setLodgingCap] = useState('300');
  const [fxToBase, setFxToBase] = useState('1.15');
  const [effectiveFrom, setEffectiveFrom] = useState('2026-12-01');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      const created = await createCityRate(store, {
        city,
        country,
        currency,
        mealsRate: Number.parseFloat(mealsRate),
        lodgingCap: Number.parseFloat(lodgingCap),
        fxToBase: Number.parseFloat(fxToBase),
        effectiveFrom: `${effectiveFrom}T00:00:00.000Z`,
        createdBySub: me.sub,
        isAdmin: Boolean(me.isAdmin),
      });
      setSuccess(`Published ${created.city} rate effective ${created.effectiveFrom.slice(0, 10)} (applies to subsequent days only).`);
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save city rate.');
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
      <PageHeader title="Rate card" subtitle="Effective-dated city meal rates, lodging caps, and FX conversion" />

      <DataState state={state}>
        {(data) => (
          <>
            <Section title="Published city rates">
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>City</Th>
                      <Th>Country</Th>
                      <Th>Currency</Th>
                      <Th numeric>Meals / day</Th>
                      <Th numeric>Lodging cap</Th>
                      <Th numeric>Long-stay (0.75×)</Th>
                      <Th numeric>FX → USD</Th>
                      <Th>Effective from</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {data.rates.map((r) => (
                      <Tr key={r.id}>
                        <Td className="font-medium">{r.city}</Td>
                        <Td>{r.country}</Td>
                        <Td className="font-mono">{r.currency}</Td>
                        <Td numeric>{formatLocal(r.mealsRate, r.currency)}</Td>
                        <Td numeric>{formatLocal(r.lodgingCap, r.currency)}</Td>
                        <Td numeric>{formatLocal(r.lodgingCap * 0.75, r.currency)}</Td>
                        <Td numeric>{r.fxToBase.toFixed(2)}</Td>
                        <Td>
                          <Badge tone="info">{r.effectiveFrom.slice(0, 10)}</Badge>
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            </Section>

            <Section title="Publish rate update (Approver)">
              <form onSubmit={handleSubmit} className="grid gap-4 rounded-xl border border-line bg-surface p-4 md:grid-cols-3">
                <Field label="City" htmlFor="rate-city">
                  <Input id="rate-city" aria-label="City" value={city} onChange={(e) => setCity(e.target.value)} />
                </Field>
                <Field label="Country (ISO-2)" htmlFor="rate-country">
                  <Input id="rate-country" aria-label="Country" value={country} onChange={(e) => setCountry(e.target.value)} maxLength={2} />
                </Field>
                <Field label="Currency (ISO-3)" htmlFor="rate-currency">
                  <Input id="rate-currency" aria-label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)} maxLength={3} />
                </Field>
                <Field label="Meals rate" htmlFor="rate-meals">
                  <Input id="rate-meals" aria-label="Meals rate" type="number" step="0.01" value={mealsRate} onChange={(e) => setMealsRate(e.target.value)} />
                </Field>
                <Field label="Lodging cap" htmlFor="rate-lodging">
                  <Input id="rate-lodging" aria-label="Lodging cap" type="number" step="0.01" value={lodgingCap} onChange={(e) => setLodgingCap(e.target.value)} />
                </Field>
                <Field label="FX to USD" htmlFor="rate-fx">
                  <Input id="rate-fx" aria-label="FX to USD" type="number" step="0.01" value={fxToBase} onChange={(e) => setFxToBase(e.target.value)} />
                </Field>
                <Field label="Effective from" htmlFor="rate-eff">
                  <Input id="rate-eff" aria-label="Effective from" type="date" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} />
                </Field>

                {error && (
                  <div className="md:col-span-3">
                    <InlineError error={error} />
                  </div>
                )}
                {success && (
                  <div className="md:col-span-3">
                    <Callout tone="ok" title="Rate card published">
                      {success}
                    </Callout>
                  </div>
                )}

                <div className="flex items-end justify-end md:col-span-2">
                  <Button type="submit" disabled={!me.isAdmin}>
                    Publish rate row
                  </Button>
                </div>
              </form>
            </Section>
          </>
        )}
      </DataState>
    </div>
  );
}
