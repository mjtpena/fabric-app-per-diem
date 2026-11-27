import { date, decimal, entity, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', ['create', 'update'], {
  policy: (claims, item) => claims.sub.eq(item.createdBySub),
})
export class Rate {
  @uuid() id!: string;
  @text({ min: 2, max: 60 }) city!: string;
  @text({ min: 2, max: 2 }) country!: string;
  @text({ min: 3, max: 3 }) currency!: string;
  @decimal() mealsRate!: number;
  @decimal() lodgingCap!: number;
  @decimal() fxToBase!: number;
  @date() effectiveFrom!: Date;
  @text({ min: 1, max: 64 }) createdBySub!: string;
}
