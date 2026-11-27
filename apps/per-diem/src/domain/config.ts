/**
 * Spec thresholds and configuration constants for Per Diem (Day 6.7).
 */
export const BASE_CURRENCY = 'USD';

export const PARTIAL_DAY_FRACTION = 0.75;
export const FULL_DAY_FRACTION = 1.0;

export const MEAL_SPLITS = {
  breakfast: 0.2,
  lunch: 0.25,
  dinner: 0.45,
  incidentals: 0.1,
} as const;

export const LONG_STAY_THRESHOLD_NIGHTS = 30;
export const LONG_STAY_FACTOR = 0.75;

export const TRIP_STATUSES = ['draft', 'submitted', 'approved', 'paid'] as const;
export const CLAIM_CATEGORIES = ['lodging', 'meals-actual', 'transport', 'other'] as const;

export type StampShape = 'round' | 'square' | 'octagon';

export const CITY_META: Record<string, { code: string; shape: StampShape }> = {
  Zurich: { code: 'ZRH', shape: 'round' },
  London: { code: 'LON', shape: 'square' },
  Toronto: { code: 'YYZ', shape: 'octagon' },
};
