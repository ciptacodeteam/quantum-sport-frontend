import { selectMultipleMembershipSlots } from '@/lib/multiple-membership-slots';
import { useTariffPeriods } from '@/hooks/useTariffPeriods';
import { selectMembershipSlots } from '@/lib/membership-slot-selection';
import { useQuery } from '@tanstack/react-query';
import { adminCustomerMembershipQueryOptions } from '@/queries/admin/customer';
import { myMembershipQueryOptions } from '@/queries/membership';
import type { BookingItem } from '@/stores/useBookingStore';
import { isTimeAllowedForMembershipType, type MembershipType } from '@/lib/membership-hours';
import { useMemo } from 'react';

function parseTimeOnDate(date: string, time: string): Date | null {
  const normalizedTime = time.includes(':') ? time : `${time}:00`;
  const parsed = new Date(`${date}T${normalizedTime}`);

  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function calculateBookingItemHours(booking: BookingItem): number {
  if (booking.startAt && booking.endAt) {
    const startAt = new Date(booking.startAt);
    const endAt = new Date(booking.endAt);
    const durationHours = (endAt.getTime() - startAt.getTime()) / 3_600_000;

    return Math.max(0, durationHours);
  }

  const [startFromRange, endFromRange] = booking.timeSlot.split(' - ');
  const start = parseTimeOnDate(booking.date, startFromRange || booking.timeSlot);
  let end = parseTimeOnDate(booking.date, booking.endTime || endFromRange || '');

  if (!start || !end) {
    return 1;
  }

  if (end.getTime() <= start.getTime()) {
    end = new Date(end.getTime() + 86_400_000);
  }

  const durationHours = (end.getTime() - start.getTime()) / 3_600_000;

  return Math.max(1, durationHours);
}

function calculateMembershipSessionsToUse(bookingItems: BookingItem[]): number {
  const totalHours = bookingItems.reduce(
    (total, booking) => total + calculateBookingItemHours(booking),
    0
  );

  if (totalHours === 0) {
    return 0;
  }

  return Math.ceil(totalHours);
}

export interface ActiveMembership {
  id: string;
  startDate: string;
  endDate: string;
  remainingSessions: number;
  remainingDuration: number;
  isExpired: boolean;
  isSuspended: boolean;
  membership: {
    id: string;
    name: string;
    price: number;
    sessions?: number;
    sport?: 'PADEL' | 'TENNIS';
    type?: MembershipType;
  };
}

export interface MembershipDiscountResult {
  activeMembership: ActiveMembership | null;
  memberships?: ActiveMembership[];
  membershipUsage?: { membershipUserId: string; sessions: number }[];
  selectedMembershipUserIds?: string[];
  deferredUsage?: boolean;
  canUseMembership: boolean;
  remainingSessions: number;
  slotsToDeduct: number;
  discountAmount: number;
  originalTotal: number;
  discountedTotal: number;
  membershipSlotIds?: string[];
  membershipSlotReasons?: Record<string, string>;
}

/**
 * Custom hook to calculate membership discount for court bookings
 * @param customerId - The customer ID to fetch wallets for (isUser uses the authenticated customer)
 * @param bookingItems - Array of court booking items
 * @param membershipData - Optional fallback while the full wallet list loads
 * @param isUser - If true, fetches membership for current logged-in user instead of customerId
 * @returns Membership discount calculation result
 */
export function useMembershipDiscount(
  customerId: string | null,
  bookingItems: BookingItem[],
  membershipData?: {
    activeMembership: ActiveMembership | null;
    memberships?: ActiveMembership[];
  } | null,
  isUser: boolean = false,
  courtSport?: 'PADEL' | 'TENNIS',
  useMembership: boolean = true,
  requestedSlotIds?: string[] | null,
  deferredUsage: boolean = false,
  selectedMembershipUserId?: string | string[] | null
): MembershipDiscountResult {
  const bookingSport = courtSport ?? bookingItems[0]?.sport;
  const suppliedMembershipMatches =
    !!membershipData &&
    (!membershipData.activeMembership ||
      membershipData.activeMembership.membership.sport === bookingSport);
  const {
    rules: tariffRules,
    isPending: isTariffLoading,
    isError: isTariffError
  } = useTariffPeriods(!isUser);
  // Fetch membership for current user if isUser is true
  const { data: userMembershipData } = useQuery({
    ...myMembershipQueryOptions,
    enabled: isUser
  });

  // Fetch membership for customer (admin context) if customerId is provided
  const { data: adminMembershipData } = useQuery({
    ...adminCustomerMembershipQueryOptions(customerId || '', bookingSport),
    enabled: !isUser && !!customerId
  });

  // Use provided membership data, user membership data, or admin membership data
  const activeMembershipData =
    (isUser ? userMembershipData : adminMembershipData) ??
    (suppliedMembershipMatches ? membershipData : null);

  return useMemo(() => {
    const memberships =
      activeMembershipData?.memberships ??
      (activeMembershipData?.activeMembership ? [activeMembershipData.activeMembership] : []);
    const matchingMemberships = memberships.filter(
      (pack) => pack.membership.sport === bookingSport
    );
    const compatibleMemberships = matchingMemberships.filter((pack) =>
      bookingItems.every((item) =>
        isTimeAllowedForMembershipType(pack.membership.type ?? 'ALL_HOUR', item.timeSlot, {
          rules: tariffRules,
          date: item.date,
          sport: item.sport ?? courtSport,
          endAt: item.endAt ?? item.endTime
        })
      )
    );
    if (isUser && Array.isArray(selectedMembershipUserId) && requestedSlotIds !== undefined) {
      const packs = matchingMemberships.filter((pack) =>
        selectedMembershipUserId.includes(pack.id)
      );
      return {
        activeMembership: packs[0] ?? null,
        memberships: matchingMemberships,
        selectedMembershipUserIds: packs.map((pack) => pack.id),
        remainingSessions: packs.reduce((sum, pack) => sum + pack.remainingSessions, 0),
        ...selectMultipleMembershipSlots(
          bookingItems,
          isTariffLoading || isTariffError ? [] : packs,
          useMembership ? requestedSlotIds : [],
          courtSport,
          Date.now(),
          tariffRules
        )
      };
    }
    const candidate =
      (!deferredUsage && selectedMembershipUserId
        ? matchingMemberships.find((pack) => pack.id === selectedMembershipUserId)
        : ((deferredUsage
            ? compatibleMemberships.find((pack) => pack.remainingSessions > 0)
            : undefined) ??
          compatibleMemberships[0] ??
          matchingMemberships[0])) ?? null;
    const activeMembership =
      bookingSport && candidate?.membership.sport === bookingSport ? candidate : null;
    if (requestedSlotIds !== undefined) {
      return {
        activeMembership,
        memberships: matchingMemberships,
        remainingSessions: activeMembership?.remainingSessions ?? 0,
        ...selectMembershipSlots(
          bookingItems,
          isTariffLoading || isTariffError ? null : activeMembership,
          useMembership ? requestedSlotIds : [],
          courtSport,
          Date.now(),
          tariffRules
        )
      };
    }
    const membershipSport = activeMembership?.membership.sport;
    const membershipType = activeMembership?.membership.type ?? 'ALL_HOUR';
    const isMatchingSport =
      !!bookingSport &&
      membershipSport === bookingSport &&
      bookingItems.every((item) => (item.sport ?? bookingSport) === membershipSport);
    const eligibleBookingItems = bookingItems.filter((booking) =>
      isTimeAllowedForMembershipType(membershipType, booking.timeSlot, {
        rules: tariffRules,
        date: booking.date,
        sport: booking.sport ?? courtSport,
        endAt: booking.endAt ?? booking.endTime
      })
    );
    const allBookingItemsEligible =
      bookingItems.length === 0 || eligibleBookingItems.length === bookingItems.length;
    const remainingSessions = activeMembership?.remainingSessions ?? 0;
    const sessionsToDeduct = calculateMembershipSessionsToUse(bookingItems);
    const canUseMembership =
      activeMembership &&
      useMembership &&
      !isTariffLoading &&
      !isTariffError &&
      !activeMembership.isExpired &&
      !activeMembership.isSuspended &&
      isMatchingSport &&
      allBookingItemsEligible &&
      sessionsToDeduct > 0 &&
      (deferredUsage || remainingSessions >= sessionsToDeduct);

    // Calculate original total
    const originalTotal = bookingItems.reduce((sum, booking) => {
      const normalPrice = booking.normalPrice ?? booking.price;
      const discountPrice = booking.discountPrice ?? 0;
      const effectivePrice = discountPrice > 0 ? discountPrice : booking.price;
      return sum + (canUseMembership ? normalPrice : effectivePrice);
    }, 0);

    // Calculate discount amount
    let discountAmount = 0;
    if (canUseMembership) {
      discountAmount = bookingItems.reduce((sum, booking) => {
        const normalPrice = booking.normalPrice ?? booking.price;
        return sum + normalPrice;
      }, 0);
    }

    const discountedTotal = originalTotal - discountAmount;

    return {
      activeMembership,
      memberships: matchingMemberships,
      canUseMembership: !!canUseMembership,
      remainingSessions,
      deferredUsage,
      slotsToDeduct: sessionsToDeduct,
      discountAmount,
      originalTotal,
      discountedTotal
    };
  }, [
    activeMembershipData,
    isUser,
    selectedMembershipUserId,
    bookingItems,
    courtSport,
    bookingSport,
    useMembership,
    requestedSlotIds,
    deferredUsage,
    tariffRules,
    isTariffLoading,
    isTariffError
  ]);
}
