import { useCallback, useState } from 'react';
import { useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Badge,
  DataState,
  PageHeader,
  Section,
  Select,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import type { Schema } from '../model';
import { loadLedgerSnapshot } from '../domain/ledger';
import { formatBase, formatLocal } from '../domain/rules';

export function ItineraryPage() {
  const { store } = useApp<Schema>();
  const [selectedTripId, setSelectedTripId] = useState('');

  const loader = useCallback(() => loadLedgerSnapshot(store), [store]);
  const state = useAsync(loader, [loader]);
  usePolling(state.reload, 5000);

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
      <PageHeader title="Itinerary" subtitle="Day-by-day allowance calculation and effective city rate preview" />

      <DataState state={state}>
        {(data) => {
          const summary =
            data.tripSummaries.find((s) => s.trip.id === selectedTripId) ?? data.tripSummaries[0] ?? null;
          if (!summary) return null;

          return (
            <>
              <div className="max-w-sm">
                <Select
                  aria-label="Select trip"
                  value={summary.trip.id}
                  onChange={(e) => setSelectedTripId(e.target.value)}
                >
                  {data.tripSummaries.map((s) => (
                    <option key={s.trip.id} value={s.trip.id}>
                      {s.trip.tripName} ({s.days.length} days)
                    </option>
                  ))}
                </Select>
              </div>

              <StatStrip>
                <Stat label="Budget" value={formatBase(summary.trip.budget)} />
                <Stat label="Meal per-diem" value={formatBase(summary.totalMealsBase)} />
                <Stat label="Lodging claimed" value={formatBase(summary.totalLodgingClaimedBase)} />
                <Stat
                  label="Projected vs budget"
                  value={formatBase(summary.projectedTotalBase)}
                  tone={summary.overBudget ? 'bad' : 'ok'}
                  hint={summary.overBudget ? `Cut ${summary.daysToCut} day(s)` : 'Within budget'}
                />
              </StatStrip>

              <Section title={`Daily breakdown — ${summary.trip.tripName}`}>
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Date</Th>
                        <Th>City</Th>
                        <Th numeric>Night</Th>
                        <Th numeric>Frac</Th>
                        <Th numeric>City meal rate</Th>
                        <Th numeric>Net meals (USD)</Th>
                        <Th numeric>Lodging cap (USD)</Th>
                        <Th>Notes</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {summary.days.map((d) => (
                        <Tr key={d.day.id}>
                          <Td className="font-mono text-xs">{d.day.day.slice(0, 10)}</Td>
                          <Td>{d.rate.city}</Td>
                          <Td numeric>{d.day.consecutiveNights}</Td>
                          <Td numeric>{d.dayFraction.toFixed(2)}</Td>
                          <Td numeric>{formatLocal(d.rate.mealsRate, d.rate.currency)}</Td>
                          <Td numeric className="font-semibold">
                            {formatBase(d.netMealsBase)}
                          </Td>
                          <Td numeric>{formatBase(d.effectiveLodgingCapBase)}</Td>
                          <Td>
                            <div className="flex flex-wrap gap-1">
                              {d.isLongStay && <Badge tone="warn">0.75× long stay</Badge>}
                              {d.overCap && <Badge tone="bad">Over cap</Badge>}
                              {d.missingReceipt && <Badge tone="bad">No receipt</Badge>}
                            </div>
                          </Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </Section>
            </>
          );
        }}
      </DataState>
    </div>
  );
}
