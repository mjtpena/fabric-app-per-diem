import { decimal, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.travelerSub),
})
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.travelerSub),
  exclude: ['travelerSub'],
})
export class Trip {
  @uuid() id!: string;
  @text({ min: 3, max: 80 }) tripName!: string;
  @text({ min: 1, max: 64 }) travelerSub!: string;
  @text({ min: 1, max: 100 }) travelerName!: string;
  @decimal() budget!: number;
  @set('draft', 'submitted', 'approved', 'paid')
  status!: 'draft' | 'submitted' | 'approved' | 'paid';
  @text({ max: 64, optional: true }) approverSub?: string;
}
