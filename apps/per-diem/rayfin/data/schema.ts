import { AppMarker } from './AppMarker.js';
import { Claim } from './Claim.js';
import { Person } from './Person.js';
import { Rate } from './Rate.js';
import { Trip } from './Trip.js';
import { TripDay } from './TripDay.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  Rate: Rate;
  Trip: Trip;
  TripDay: TripDay;
  Claim: Claim;
};

export const schema = [Person, AppMarker, Rate, Trip, TripDay, Claim];
