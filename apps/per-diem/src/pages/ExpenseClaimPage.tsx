import { useCallback } from 'react';
import { Download } from 'lucide-react';
import { useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Badge,
  Button,
  DataState,
  PageHeader,
  Section,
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
import { buildExpenseCsv, formatBase } from '../domain/rules';

export function ExpenseClaimPage() {
  const { store } = useApp<Schema>();
  const loader = useCallback(() => loadLedgerSnapshot(store), [store]);
  const state = useAsync(loader, [loader]);
  usePolling(state.reload, 5000);

  const handleDownloadCsv = () => {
    if (!state.data) return;
    const csv = buildExpenseCsv(state.data.tripSummaries);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'per-diem-expense-claim.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
      <PageHeader
        title="Expense claim"
        subtitle="Reconciled finance export with receipt-gated lodging payouts"
        actions={
          <Button variant="secondary" onClick={handleDownloadCsv} disabled={!state.data}>
            <Download className="mr-1.5 h-4 w-4" />
            Export CSV
          </Button>
        }
      />

      <DataState state={state}>
        {(data) => (
          <>
            <StatStrip>
              <Stat label="Meal per-diem (USD)" value={formatBase(data.totalMealsBase)} />
              <Stat label="Lodging claimed" value={formatBase(data.totalLodgingClaimedBase)} />
              <Stat label="Lodging payable" value={formatBase(data.totalLodgingPayableBase)} tone="ok" />
              <Stat label="Held (no receipt / over cap)" value={formatBase(Math.max(0, data.totalLodgingClaimedBase - data.totalLodgingPayableBase))} tone="warn" />
            </StatStrip>

            <Section title="Trip reimbursement summary">
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Trip</Th>
                      <Th>Traveller</Th>
                      <Th numeric>Days</Th>
                      <Th numeric>Meals (USD)</Th>
                      <Th numeric>Lodging payable</Th>
                      <Th numeric>Other</Th>
                      <Th numeric>Total payable</Th>
                      <Th>Status</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {data.tripSummaries.map((s) => {
                      const payable = s.totalMealsBase + s.totalLodgingPayableBase + s.totalOtherClaimsBase;
                      return (
                        <Tr key={s.trip.id}>
                          <Td className="font-medium">{s.trip.tripName}</Td>
                          <Td>{s.trip.travelerName}</Td>
                          <Td numeric>{s.days.length}</Td>
                          <Td numeric>{formatBase(s.totalMealsBase)}</Td>
                          <Td numeric>{formatBase(s.totalLodgingPayableBase)}</Td>
                          <Td numeric>{formatBase(s.totalOtherClaimsBase)}</Td>
                          <Td numeric className="font-semibold">
                            {formatBase(payable)}
                          </Td>
                          <Td>
                            <Badge tone={s.trip.status === 'approved' || s.trip.status === 'paid' ? 'ok' : 'info'}>
                              {s.trip.status}
                            </Badge>
                          </Td>
                        </Tr>
                      );
                    })}
                  </tbody>
                </Table>
              </TableWrap>
            </Section>
          </>
        )}
      </DataState>
    </div>
  );
}
