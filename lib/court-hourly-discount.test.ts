import { expect, it } from 'vitest';
import { courtHourlyDiscount } from './court-hourly-discount';
import type { BookingItem } from '@/stores/useBookingStore';
const item: BookingItem = {
  slotId: 's1',
  courtId: 'court',
  courtName: 'Court',
  date: '2026-12-07',
  timeSlot: '10:00 - 11:00',
  endTime: '11:00',
  price: 200000
};
it.each([2, 3, 4])('multiplies the discount by %i selected court hours', (hours) => {
  expect(
    courtHourlyDiscount(
      Array.from({ length: hours }, (_, i) => ({ ...item, slotId: `s${i}` })),
      50000
    )
  ).toBe(hours * 50000);
});
it('uses duration for partial hours and crossing midnight', () => {
  expect(
    courtHourlyDiscount([{ ...item, timeSlot: '23:30 - 00:00', endTime: '00:00' }], 50000)
  ).toBe(25000);
  expect(
    courtHourlyDiscount(
      [{ ...item, startAt: '2026-12-07T10:00:00Z', endAt: '2026-12-07T12:00:00Z' }],
      50000
    )
  ).toBe(100000);
});
it('caps each court separately and respects account prices', () => {
  expect(courtHourlyDiscount([item, { ...item, slotId: 's2' }], 100000, { s1: 20000 })).toBe(
    120000
  );
  expect(courtHourlyDiscount([item], 900000)).toBe(200000);
  expect(courtHourlyDiscount([item], 0)).toBe(0);
});
