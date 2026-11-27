import { useCallback, useState } from 'react';
import { useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Badge,
  Button,
  Callout,
  DataState,
  InlineError,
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
import { decideTripStatus, loadLedgerSnapshot } from '../domain/ledger';
import { formatBase } from '../domain/rules';

export function CustomsPage() {
  const { store, me } = useApp<Schema>();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loader = useCallback(() => loadLedgerSnapshot(store), [store]);
  const state = useAsync(loader, [loader]);
  usePolling(state.reload, 5000);

  const handleDecision = async (tripId: string, nextStatus: 'approved' | 'draft' | 'paid') => {
    setError(null);
    setNotice(null);
    setBusyId(tripId);
    try {
      const updated = await decideTripStatus(store, {
        tripId,
        nextStatus,
        approverSub: me.sub,
        approverIsAdmin: Boolean(me.isAdmin),
      });
      setNotice(`Updated "${updated.tripName}" to ${updated.status}.`);
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update trip status.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
      <PageHeader title="Customs" subtitle="Approval queue, budget checks, and receipt exceptions" />

      <DataState state={state}>
        {(data) => (
          <>
            <StatStrip>
              <Stat label="Awaiting approval" value={String(data.awaitingApprovalCount)} tone={data.awaitingApprovalCount > 0 ? 'warn' : 'ok'} />
              <Stat label="Missing receipts" value={String(data.missingReceiptCount)} tone={data.missingReceiptCount > 0 ? 'bad' : 'ok'} />
              <Stat label="Over-cap days" value={String(data.overCapDayCount)} tone={data.overCapDayCount > 0 ? 'warn' : 'ok'} />
              <Stat label="Projected total" value={formatBase(data.totalProjectedBase)} />
            </StatStrip>

            {error && <InlineError error={error} />}
            {notice && (
              <Callout tone="ok" title="Customs decision saved">
                {notice}
              </Callout>
            )}

            <Section title="Trip approval queue">
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Trip</Th>
                      <Th>Traveller</Th>
                      <Th numeric>Budget</Th>
                      <Th numeric>Projected</Th>
                      <Th>Exceptions</Th>
                      <Th>Status</Th>
                      <Th>Action</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {data.tripSummaries.map((s) => (
                      <Tr key={s.trip.id}>
                        <Td className="font-medium">{s.trip.tripName}</Td>
                        <Td>{s.trip.travelerName}</Td>
                        <Td numeric>{formatBase(s.trip.budget)}</Td>
                        <Td numeric className={s.overBudget ? 'font-semibold text-bad' : ''}>
                          {formatBase(s.projectedTotalBase)}
                        </Td>
                        <Td>
                          <div className="flex flex-wrap gap-1">
                            {s.overBudget && <Badge tone="bad">Over by {formatBase(s.overBudgetAmount)} (−{s.daysToCut}d)</Badge>}
                            {s.missingReceiptCount > 0 && <Badge tone="bad">{s.missingReceiptCount} missing rcpt</Badge>}
                            {s.overCapDayCount > 0 && <Badge tone="warn">{s.overCapDayCount} over cap</Badge>}
                            {!s.overBudget && s.missingReceiptCount === 0 && s.overCapDayCount === 0 && (
                              <Badge tone="ok">Clean</Badge>
                            )}
                          </div>
                        </Td>
                        <Td>
                          <Badge tone={s.trip.status === 'approved' || s.trip.status === 'paid' ? 'ok' : 'info'}>
                            {s.trip.status}
                          </Badge>
                        </Td>
                        <Td>
                          <div className="flex flex-wrap gap-1.5">
                            {s.trip.status === 'submitted' && (
                              <>
                                <Button
                                  size="sm"
                                  disabled={!me.isAdmin || busyId === s.trip.id}
                                  onClick={() => handleDecision(s.trip.id, 'approved')}
                                >
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  disabled={!me.isAdmin || busyId === s.trip.id}
                                  onClick={() => handleDecision(s.trip.id, 'draft')}
                                >
                                  Return
                                </Button>
                              </>
                            )}
                            {s.trip.status === 'approved' && (
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={!me.isAdmin || busyId === s.trip.id}
                                onClick={() => handleDecision(s.trip.id, 'paid')}
                              >
                                Mark paid
                              </Button>
                            )}
                          </div>
                        </Td>
                      </Tr>
                    ))}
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
