import { X } from 'lucide-react';
import { Badge, FloatingPanel, IconButton } from '@x10/shared/ui';

import { formatBase, formatLocal, type DayAllowanceResult } from '../domain/rules';

export interface PassportInspectorProps {
  dayResult: DayAllowanceResult;
  tripName: string;
  onClose(): void;
}

export function PassportInspector({ dayResult, tripName, onClose }: PassportInspectorProps) {
  const provided = [
    dayResult.day.breakfast && 'Breakfast (−20%)',
    dayResult.day.lunch && 'Lunch (−25%)',
    dayResult.day.dinner && 'Dinner (−45%)',
  ].filter(Boolean) as string[];

  return (
    <FloatingPanel className="pointer-events-auto w-80 max-w-[calc(100vw-2rem)] p-3.5" data-testid="stamp-inspector">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-semibold text-fg">
              {dayResult.rate.city} · {dayResult.day.day.slice(0, 10)}
            </span>
            {dayResult.isLongStay && <Badge tone="warn">0.75× long stay</Badge>}
          </div>
          <p className="mt-0.5 text-xs text-muted">{tripName}</p>
        </div>
        <IconButton label="Close stamp details" icon={<X className="h-4 w-4" />} size="sm" onClick={onClose} />
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-line pt-2.5 text-xs">
        <div>
          <dt className="text-muted">Day fraction</dt>
          <dd className="font-mono text-fg">
            {dayResult.dayFraction.toFixed(2)} {dayResult.isFirstOrLast ? '(first/last)' : '(full)'}
          </dd>
        </div>
        <div>
          <dt className="text-muted">FX rate</dt>
          <dd className="font-mono text-fg">
            1 {dayResult.rate.currency} = {dayResult.rate.fxToBase.toFixed(2)} USD
          </dd>
        </div>
        <div>
          <dt className="text-muted">Meal per-diem</dt>
          <dd className="font-mono font-medium text-fg">
            {formatBase(dayResult.netMealsBase)} ({formatLocal(dayResult.netMealsLocal, dayResult.rate.currency)})
          </dd>
        </div>
        <div>
          <dt className="text-muted">Lodging cap</dt>
          <dd className="font-mono text-fg">
            {formatBase(dayResult.effectiveLodgingCapBase)} (night {dayResult.day.consecutiveNights})
          </dd>
        </div>
        <div>
          <dt className="text-muted">Lodging claimed</dt>
          <dd className="font-mono text-fg">{formatBase(dayResult.lodgingClaimedBase)}</dd>
        </div>
        <div>
          <dt className="text-muted">Lodging payable</dt>
          <dd className="font-mono font-medium text-fg">{formatBase(dayResult.lodgingPayableBase)}</dd>
        </div>
      </dl>

      {provided.length > 0 && (
        <p className="mt-2.5 border-t border-line pt-2 text-[11px] text-muted">
          Provided meals deducted: <span className="text-fg">{provided.join(', ')}</span>
        </p>
      )}

      {(dayResult.missingReceipt || dayResult.overCap) && (
        <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-line pt-2">
          {dayResult.missingReceipt && <Badge tone="bad">Receipt missing (not payable)</Badge>}
          {dayResult.overCap && <Badge tone="warn">Over cap by {formatBase(dayResult.overCapAmountBase)}</Badge>}
        </div>
      )}
    </FloatingPanel>
  );
}
