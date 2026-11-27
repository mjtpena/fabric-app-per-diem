import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  title: 'Per Diem: multi-city travel allowances, passport stamps, and receipt checks',
  persona: 'demo-approver',
  scenes: [
    {
      id: 'hook',
      say: [
        'Year-end summit travel spans three cities, partial days, hotel breakfasts, and a thirty-eight-night stay.',
        'Per Diem turns every travel day into an ink entry stamp across an open passport.',
        'City shapes tell Zurich, London, and Toronto apart, while the inner ring fills clockwise as the allowance is used.',
      ],
      async run(h) {
        await h.goto('/', 'demo-approver');
        await h.pause(2400);
      },
    },
    {
      id: 'receipts-lens',
      say: [
        'Switch to the Receipts lens to spotlight missing lodging documentation.',
        'Dotted-line stamps await a receipt reference and stay at zero payable until one is attached.',
      ],
      async run(h) {
        await h.click(h.page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Receipts/ }));
        await h.pause(2200);
      },
    },
    {
      id: 'today-focus',
      say: [
        'Clicking an over-cap day in the Today panel focuses its crooked double-impression stamp.',
        'The inspector breaks down the exact day fraction, meal deductions, FX rate, and lodging cap.',
      ],
      async run(h) {
        await h.click(h.page.getByRole('button', { name: /over lodging cap/i }));
        await h.pause(2000);
      },
    },
    {
      id: 'view-as-traveller',
      say: [
        'Switching View as to Traveller filters the passport down to only their own trips.',
        'Switching back to Approver brings the full team queue into view.',
      ],
      async run(h) {
        await h.click(h.page.getByRole('radiogroup', { name: /View as/i }).getByRole('radio', { name: /Traveller/ }));
        await h.pause(1500);
        await h.click(h.page.getByRole('radiogroup', { name: /View as/i }).getByRole('radio', { name: /Approver/ }));
        await h.pause(900);
      },
    },
    {
      id: 'stamp-double-dip',
      say: [
        'In Stamp, per-diem is flat: trying to file an actual meal claim on a per-diem day is rejected as double-dipping.',
        'Logging a lodging claim without a receipt is accepted into the ledger, but flagged and held from payout.',
      ],
      async run(h) {
        await h.goto('/stamp', 'demo-traveler');
        await h.select(h.page.getByLabel('Claim category'), 'meals-actual');
        await h.fill(h.page.getByLabel('Claim amount'), '48');
        await h.click(h.page.getByRole('button', { name: 'Add claim' }));
        await h.pause(1800);
      },
    },
    {
      id: 'itinerary-long-stay',
      say: [
        'Itinerary previews every day in USD, showing the mid-trip Zurich rate change and the night-thirty-one long-stay drop.',
      ],
      async run(h) {
        await h.goto('/itinerary', 'demo-approver');
        await h.pause(2000);
      },
    },
    {
      id: 'expense-export',
      say: [
        'Finally, Expense claim reconciles payable totals with missing receipts held back, ready to export to finance.',
      ],
      async run(h) {
        await h.goto('/claim', 'demo-approver');
        await h.pause(2000);
      },
    },
  ],
};
