import { useMemo, useState } from 'react';
import { Badge, FilterSelect, SearchInput, Table, TableWrap, Td, Th, Toolbar, Tr } from '@x10/shared/ui';

import { formatBase, type DayAllowanceResult, type TripSummary } from '../domain/rules';

export interface PassportListProps {
  summaries: TripSummary[];
  onSelectDay(dayId: string): void;
}

export function PassportList({ summaries, onSelectDay }: PassportListProps) {
  const [query, setQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('all');

  const rows = useMemo(() => {
    const out: { tripName: string; d: DayAllowanceResult }[] = [];
    for (const s of summaries) {
      for (const d of s.days) out.push({ tripName: s.trip.tripName, d });
    }
    return out;
  }, [summaries]);

  const cities = useMemo(() => Array.from(new Set(rows.map((r) => r.d.rate.city))).sort(), [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(({ tripName, d }) => {
      if (cityFilter !== 'all' && d.rate.city !== cityFilter) return false;
      if (!q) return true;
      return (
        tripName.toLowerCase().includes(q) ||
        d.rate.city.toLowerCase().includes(q) ||
        d.day.day.includes(q)
      );
    });
  }, [rows, query, cityFilter]);

  return (
    <div className="space-y-4">
      <Toolbar>
        <SearchInput value={query} onChange={setQuery} placeholder="Search trip, city, date…" />
        <FilterSelect
          label="City"
          value={cityFilter}
          onChange={setCityFilter}
          options={[{ value: 'all', label: 'All cities' }, ...cities.map((c) => ({ value: c, label: c }))]}
        />
        <span className="ml-auto font-mono text-xs text-muted">{filtered.length} travel days</span>
      </Toolbar>

      <TableWrap>
        <Table>
          <thead>
            <Tr>
              <Th>Date</Th>
              <Th>Trip</Th>
              <Th>City</Th>
              <Th numeric>Frac</Th>
              <Th numeric>Meal allowance</Th>
              <Th numeric>Lodging cap</Th>
              <Th numeric>Claimed</Th>
              <Th>Flags</Th>
            </Tr>
          </thead>
          <tbody>
            {filtered.map(({ tripName, d }) => (
              <Tr
                key={d.day.id}
                className="cursor-pointer hover:bg-accent-3/40"
                onClick={() => onSelectDay(d.day.id)}
              >
                <Td className="font-mono text-xs">{d.day.day.slice(0, 10)}</Td>
                <Td className="font-medium">{tripName}</Td>
                <Td>
                  {d.rate.city} ({d.rate.currency})
                </Td>
                <Td numeric>{d.dayFraction.toFixed(2)}</Td>
                <Td numeric>{formatBase(d.netMealsBase)}</Td>
                <Td numeric>{formatBase(d.effectiveLodgingCapBase)}</Td>
                <Td numeric>{formatBase(d.lodgingClaimedBase + d.otherClaimsBase)}</Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    {d.missingReceipt && <Badge tone="bad">Missing receipt</Badge>}
                    {d.overCap && <Badge tone="warn">Over cap</Badge>}
                    {d.isLongStay && <Badge tone="info">Long stay 0.75×</Badge>}
                    {!d.missingReceipt && !d.overCap && !d.isLongStay && <Badge tone="ok">OK</Badge>}
                  </div>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </TableWrap>
    </div>
  );
}
