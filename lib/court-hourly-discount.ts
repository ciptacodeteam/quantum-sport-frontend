import { parseScheduleDatetime } from './admin-schedule-time';
import type { BookingItem, SelectedCoach } from '@/stores/useBookingStore';
import { calculateAdminCoachingDiscount } from './admin-coaching-discount';
import type { TariffRule } from './tariff-period';

export function courtHourlyDiscount(
  items: BookingItem[],
  perHour: number,
  prices: Record<string, number> = {},
  coaches: SelectedCoach[] = [],
  rules: TariffRule[] = []
) {
  return items.reduce((total, item) => {
    const [startTime, rangeEnd] = item.timeSlot.split(' - ');
    const start = parseScheduleDatetime(item.startAt ?? `${item.date}T${startTime}:00`);
    let end = item.endAt
      ? parseScheduleDatetime(item.endAt)
      : parseScheduleDatetime(`${item.date}T${item.endTime || rangeEnd}:00`);
    if (end.valueOf() <= start.valueOf()) end = end.add(1, 'day');
    const hours = Math.max(0, (end.valueOf() - start.valueOf()) / 3600000);
    const price =
      prices[item.slotId] ??
      (item.discountPrice && item.discountPrice > 0 ? item.discountPrice : item.price);
    const bundle =
      prices[item.slotId] === undefined
        ? calculateAdminCoachingDiscount([item], coaches, rules)
        : 0;
    return total + Math.min(Math.max(0, price - bundle), Math.round(perHour * hours));
  }, 0);
}
