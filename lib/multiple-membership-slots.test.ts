import { expect, it } from 'vitest';
import { selectMultipleMembershipSlots } from './multiple-membership-slots';
const now = Date.parse('2026-11-01');
const old = {
  id: 'old',
  startDate: '2026-01-01',
  endDate: '2035-01-01',
  remainingSessions: 1,
  remainingDuration: 30,
  isExpired: false,
  isSuspended: false,
  membership: {
    id: 'a',
    price: 100,
    name: 'Old',
    type: 'ALL_HOUR' as const,
    sport: 'PADEL' as const
  }
};
const fresh = { ...old, id: 'new', remainingSessions: 2 };
const item = {
  slotId: 'slot',
  courtId: 'court',
  courtName: 'Court',
  date: '2030-10-23',
  timeSlot: '08:00 - 11:00',
  endTime: '11:00',
  price: 600000,
  sport: 'PADEL' as const
};
it('previews the exact quota taken from each selected wallet', () => {
  const result = selectMultipleMembershipSlots([item], [old, fresh], null, 'PADEL', now);
  expect(result).toMatchObject({
    membershipSlotIds: ['slot'],
    slotsToDeduct: 3,
    discountedTotal: 0,
    membershipUsage: [
      { membershipUserId: 'old', sessions: 1 },
      { membershipUserId: 'new', sessions: 2 }
    ]
  });
});
it('keeps uncovered slots at the regular price and explains insufficient quota', () => {
  const result = selectMultipleMembershipSlots([item], [old], null, 'PADEL', now);
  expect(result).toMatchObject({
    membershipSlotIds: [],
    discountedTotal: 600000,
    membershipSlotReasons: { slot: 'Sisa sesi tidak mencukupi' }
  });
});
it('allows toggling a slot off and back on without treating the opt-out as insufficient quota', () => {
  const result = selectMultipleMembershipSlots([item], [old, fresh], [], 'PADEL', now);
  expect(result.membershipSlotIds).toEqual([]);
  expect(result.membershipSlotReasons.slot).toBeUndefined();
});
it('does not use incompatible, suspended, expired or unselected wallets', () => {
  const result = selectMultipleMembershipSlots(
    [item],
    [old, { ...fresh, isSuspended: true }],
    null,
    'PADEL',
    now
  );
  expect(result.discountedTotal).toBe(600000);
  const wrongHours = selectMultipleMembershipSlots(
    [item],
    [{ ...fresh, membership: { ...fresh.membership, type: 'AFTER_HOUR' } }],
    null,
    'PADEL',
    now
  );
  expect(wrongHours.membershipSlotReasons.slot).toBe('Jam di luar ketentuan paket');
});
