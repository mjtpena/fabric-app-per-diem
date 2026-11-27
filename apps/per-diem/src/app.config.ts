/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node to export seed rows.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  { sub: 'demo-approver', name: 'Claire Vance', email: 'claire@example.com', isAdmin: true, role: 'Approver' },
  { sub: 'demo-traveler', name: 'Liam Mercer', email: 'liam@example.com', isAdmin: false, role: 'Traveller' },
  { sub: 'demo-viewer', name: 'Sora Tanaka', email: 'sora@example.com', isAdmin: false, role: 'Viewer' },
];

export const config: AppConfig<Schema> = {
  appId: 'per-diem',
  title: 'Per Diem',
  tagline: 'Travel allowance ledger & passport stamps',
  accent: 'cyan',
  /** Custom 24x24 passport entry-stamp glyph */
  logoPaths: [
    'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z',
    'M12 6.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11z',
    'M8.5 12h7',
    'M12 9v6',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'Passport', end: true },
    { to: '/stamp', label: 'Stamp' },
    { to: '/customs', label: 'Customs' },
    { to: '/rates', label: 'Rate card' },
    { to: '/itinerary', label: 'Itinerary' },
    { to: '/claim', label: 'Expense claim' },
    { to: '/about', label: 'About' },
  ],
};
