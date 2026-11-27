import { boolean, date, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', ['create', 'update', 'delete'], {
  policy: (claims, item) => claims.sub.eq(item.travelerSub),
})
export class TripDay {
  @uuid() id!: string;
  @uuid() tripId!: string;
  @text({ min: 1, max: 64 }) travelerSub!: string;
  @date() day!: Date;
  @uuid() rateId!: string;
  @boolean() breakfast!: boolean;
  @boolean() lunch!: boolean;
  @boolean() dinner!: boolean;
  @boolean() lodgingProvided!: boolean;
  @int() consecutiveNights!: number;
}
