import type { ActiveMembership } from '@/hooks/useMembershipDiscount';
import type { BookingItem } from '@/stores/useBookingStore';
import type { TariffRule } from './tariff-period';
import { bookingHours, selectMembershipSlots } from './membership-slot-selection';
import { allocateMembershipQuota } from './membership-quota-allocation';

export function selectMultipleMembershipSlots(
  items: BookingItem[],
  packs: ActiveMembership[],
  requestedIds: string[] | null,
  sport?: 'PADEL' | 'TENNIS',
  now = Date.now(),
  rules: TariffRule[] = []
) {
  const reasons: Record<string, string> = {};
  const slots = items.map((item) => {
    const allowed = packs.filter((pack) => {
      const check = selectMembershipSlots(
        [item],
        { ...pack, remainingSessions: Number.MAX_SAFE_INTEGER },
        null,
        sport,
        now,
        rules
      );
      if (!check.membershipSlotIds.length)
        reasons[item.slotId] ??= check.membershipSlotReasons[item.slotId]!;
      return check.membershipSlotIds.length > 0;
    });
    if (allowed.length) delete reasons[item.slotId];
    else reasons[item.slotId] ??= 'Pilih paket untuk memakai kuota';
    return {
      id: item.slotId,
      minutes: bookingHours(item) * 60,
      membershipUserIds: allowed.map((pack) => pack.id)
    };
  });
  const requested = slots.filter((slot) => !requestedIds || requestedIds.includes(slot.id));
  const allocations = allocateMembershipQuota(requested, packs);
  const selected = new Set(allocations.map((row) => row.slotId));
  for (const slot of slots) {
    if (selected.has(slot.id) || reasons[slot.id]) continue;
    const trial = allocateMembershipQuota(
      [...requested.filter((s) => selected.has(s.id)), slot],
      packs
    );
    const covered = new Set(trial.map((row) => row.slotId));
    if (!covered.has(slot.id) || [...selected].some((id) => !covered.has(id)))
      reasons[slot.id] = 'Sisa sesi tidak mencukupi';
  }
  const membershipUsage = packs.map((pack) => ({
    membershipUserId: pack.id,
    sessions: allocations
      .filter((row) => row.membershipUserId === pack.id)
      .reduce((sum, row) => sum + row.sessions, 0)
  }));
  let originalTotal = 0;
  let discountAmount = 0;
  for (const item of items) {
    const normal = item.normalPrice ?? item.price;
    originalTotal += selected.has(item.slotId)
      ? normal
      : (item.discountPrice ?? 0) > 0
        ? item.discountPrice!
        : item.price;
    if (selected.has(item.slotId)) discountAmount += normal;
  }
  return {
    membershipSlotIds: [...selected],
    membershipSlotReasons: reasons,
    membershipUsage,
    canUseMembership: selected.size > 0,
    slotsToDeduct: membershipUsage.reduce((sum, row) => sum + row.sessions, 0),
    originalTotal,
    discountAmount,
    discountedTotal: originalTotal - discountAmount
  };
}
