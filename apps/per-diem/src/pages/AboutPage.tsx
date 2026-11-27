import { Callout, PageHeader, Section } from '@x10/shared/ui';

import { LONG_STAY_FACTOR, LONG_STAY_THRESHOLD_NIGHTS, MEAL_SPLITS, PARTIAL_DAY_FRACTION } from '../domain/config';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
      <PageHeader title="About Per Diem" subtitle="Multi-city travel allowance ledger and receipt verification" />

      <Section title="What it solves">
        <p className="text-sm leading-relaxed text-fg">
          Multi-city travel expense claims break down when daily rates differ by city, first and last travel days are
          prorated, hotel breakfasts are included, long stays step down after 30 nights, and finance chases missing
          lodging receipts months later. Per Diem renders every travel day as a passport entry stamp so travellers and
          approvers see allowances, over-cap days, and missing receipts at a glance.
        </p>
      </Section>

      <Section title="Rules & thresholds">
        <ul className="list-disc space-y-2 pl-5 text-sm text-fg">
          <li>
            <strong>First &amp; last day fraction:</strong> Travel days on the first or last day of a trip use{' '}
            <span className="font-mono">{PARTIAL_DAY_FRACTION}</span> of the city meal rate; full middle days use{' '}
            <span className="font-mono">1.00</span>.
          </li>
          <li>
            <strong>Provided meal deductions:</strong> Breakfast{' '}
            <span className="font-mono">{Math.round(MEAL_SPLITS.breakfast * 100)}%</span>, lunch{' '}
            <span className="font-mono">{Math.round(MEAL_SPLITS.lunch * 100)}%</span>, dinner{' '}
            <span className="font-mono">{Math.round(MEAL_SPLITS.dinner * 100)}%</span>; incidentals (
            <span className="font-mono">{Math.round(MEAL_SPLITS.incidentals * 100)}%</span>) always remain.
          </li>
          <li>
            <strong>Long-stay lodging cap:</strong> After{' '}
            <span className="font-mono">{LONG_STAY_THRESHOLD_NIGHTS}</span> consecutive nights in the same city (night
            31 onwards), the lodging cap multiplies by <span className="font-mono">{LONG_STAY_FACTOR}</span>. Lodging
            claims without a receipt reference are flagged and held at $0 payable.
          </li>
          <li>
            <strong>Effective-dated FX &amp; rates:</strong> Each day uses the latest city rate row with{' '}
            <code>effectiveFrom ≤ day</code>, converting local amounts at its <code>fxToBase</code>.
          </li>
          <li>
            <strong>No double-dipping:</strong> Actual meal claims (<code>meals-actual</code>) on a per-diem day are
            rejected.
          </li>
        </ul>
      </Section>

      <Callout tone="info" title="Process support notice">
        Per Diem supports internal travel policy calculation and finance reconciliation aligned with common corporate
        and public-sector per-diem frameworks (such as GSA 75% first/last-day and meal-deduction rules). It is not tax
        or legal advice.
      </Callout>
    </div>
  );
}
