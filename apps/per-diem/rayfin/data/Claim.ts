import { decimal, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', ['create', 'update', 'delete'], {
  policy: (claims, item) => claims.sub.eq(item.travelerSub),
})
export class Claim {
  @uuid() id!: string;
  @uuid() tripId!: string;
  @text({ min: 1, max: 64 }) travelerSub!: string;
  @uuid() tripDayId!: string;
  @set('lodging', 'meals-actual', 'transport', 'other')
  category!: 'lodging' | 'meals-actual' | 'transport' | 'other';
  @decimal() amount!: number;
  @text({ max: 40, optional: true }) receiptRef?: string;
}
