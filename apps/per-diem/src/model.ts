import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export const limits = {
  city: { min: 2, max: 60 },
  country: { min: 2, max: 2 },
  currency: { min: 3, max: 3 },
  tripName: { min: 3, max: 80 },
  travelerName: { min: 1, max: 100 },
  receiptRef: { min: 0, max: 40 },
} as const;

export type TripStatus = 'draft' | 'submitted' | 'approved' | 'paid';
export type ClaimCategory = 'lodging' | 'meals-actual' | 'transport' | 'other';

export interface Rate {
  id: string;
  city: string;
  country: string;
  currency: string;
  mealsRate: number;
  lodgingCap: number;
  fxToBase: number;
  effectiveFrom: string;
  createdBySub: string;
}

export interface Trip {
  id: string;
  tripName: string;
  travelerSub: string;
  travelerName: string;
  budget: number;
  status: TripStatus;
  approverSub: string | null;
}

export interface TripDay {
  id: string;
  tripId: string;
  travelerSub: string;
  day: string;
  rateId: string;
  breakfast: boolean;
  lunch: boolean;
  dinner: boolean;
  lodgingProvided: boolean;
  consecutiveNights: number;
}

export interface Claim {
  id: string;
  tripId: string;
  travelerSub: string;
  tripDayId: string;
  category: ClaimCategory;
  amount: number;
  receiptRef: string | null;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  Rate: Rate;
  Trip: Trip;
  TripDay: TripDay;
  Claim: Claim;
};

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  Rate: {
    name: 'Rate',
    fields: {
      id: 'uuid',
      city: 'text',
      country: 'text',
      currency: 'text',
      mealsRate: 'decimal',
      lodgingCap: 'decimal',
      fxToBase: 'decimal',
      effectiveFrom: 'date',
      createdBySub: 'text',
    },
  },
  Trip: {
    name: 'Trip',
    fields: {
      id: 'uuid',
      tripName: 'text',
      travelerSub: 'text',
      travelerName: 'text',
      budget: 'decimal',
      status: 'set',
      approverSub: 'text',
    },
  },
  TripDay: {
    name: 'TripDay',
    fields: {
      id: 'uuid',
      tripId: 'uuid',
      travelerSub: 'text',
      day: 'date',
      rateId: 'uuid',
      breakfast: 'bool',
      lunch: 'bool',
      dinner: 'bool',
      lodgingProvided: 'bool',
      consecutiveNights: 'int',
    },
  },
  Claim: {
    name: 'Claim',
    fields: {
      id: 'uuid',
      tripId: 'uuid',
      travelerSub: 'text',
      tripDayId: 'uuid',
      category: 'set',
      amount: 'decimal',
      receiptRef: 'text',
    },
  },
};
