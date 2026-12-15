'use client';

import { courtHourlyDiscount } from '@/lib/court-hourly-discount';
import { Repeat2 } from 'lucide-react';
import { getCourtBookingWindowApi } from '@/api/admin/court';
import { createInternalCourtBookingApi } from '@/api/admin/booking';
import { getApiErrorMessage } from '@/lib/api-error';
import { type BookingPurpose } from '@/lib/booking-purpose';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { useTariffPeriods } from '@/hooks/useTariffPeriods';
import { useBookingClock } from '@/hooks/useBookingClock';
import { isCourtWallSlotBookable } from '@/lib/booking-time-policy';
import { resolveTariffPeriod, tariffBand } from '@/lib/tariff-period';
import { managementCourtPricing } from '@/lib/management-pricing';

import RecurringBookingRules from '@/components/admin/booking/RecurringBookingRules';
import RecurringBookingDialog from '@/components/admin/booking/RecurringBookingDialog';
import { mergeBookingItems } from '@/lib/recurring-booking';
import BookingSummary from '@/components/admin/booking/BookingSummary';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useMembershipDiscount } from '@/hooks/useMembershipDiscount';
import { isTimeAllowedForMembershipType, type MembershipType } from '@/lib/membership-hours';
import { formatSlotTime } from '@/lib/time-utils';
import { currentAdminBookingDate, jakartaCalendarDate } from '@/lib/admin-booking-date';
import { cn } from '@/lib/utils';
import { adminCourtCostingQueryOptions } from '@/queries/admin/court';
import { adminCustomerQueryOptions, type CustomerSearchResult } from '@/queries/admin/customer';
import { useBookingStore } from '@/stores/useBookingStore';
import { useBranchStore } from '@/stores/useBranchStore';
import type { Court, Slot } from '@/types/model';
import { IconCalendar, IconCheck, IconClock, IconMapPin } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(customParseFormat);

// Helper functions using dayjs
const formatDate = (date: Date | string, format: string): string => {
  return dayjs(date).format(format);
};

const formatDateString = (date: Date | string): string => {
  return dayjs(date).format('YYYY-MM-DD');
};

// Helper to extract date string from ISO string without timezone conversion
const getDateStringFromISO = (isoString: string): string => {
  // Always extract the raw calendar date part to avoid implicit timezone conversion.
  // Supports: "YYYY-MM-DDTHH:mm:ss..." and "YYYY-MM-DD HH:mm:ss".
  return isoString.slice(0, 10);
};

const isSameDay = (date1: Date | string, date2: Date | string): boolean => {
  return dayjs(date1).isSame(dayjs(date2), 'day');
};

const isSameMonth = (date1: Date | string, date2: Date | string): boolean => {
  return dayjs(date1).isSame(dayjs(date2), 'month');
};

const isBefore = (date1: Date | string, date2: Date | string, unit?: string): boolean => {
  if (unit === 'day') {
    return dayjs(date1).startOf('day').isBefore(dayjs(date2).startOf('day'));
  }
  return dayjs(date1).isBefore(dayjs(date2));
};

const addDays = (date: Date | string, days: number): Date => {
  return dayjs(date).add(days, 'day').toDate();
};

const startOfWeek = (date: Date | string): Date => {
  return dayjs(date).startOf('week').toDate();
};

// Time slots will be generated from actual API data

type SelectedBooking = {
  courtId: string;
  courtName: string;
  timeSlot: string;
  price: number;
  normalPrice?: number;
  discountPrice?: number;
  date: string;
  slotId: string;
  endTime?: string;
  startAt?: string;
  endAt?: string;
};

export default function BookingLapangan() {
  const queryClient = useQueryClient();
  const [bookingPurpose, setBookingPurpose] = useState<BookingPurpose>(() =>
    useBookingStore.getState().eventName ? 'EVENT' : 'REGULAR'
  );
  const [activityName, setActivityName] = useState(() => useBookingStore.getState().eventName);
  const [freeEvent, setFreeEvent] = useState(false);
  const internalBooking =
    bookingPurpose === 'COACH_TRAINING' || (bookingPurpose === 'EVENT' && freeEvent);
  const currentTime = useBookingClock();
  const router = useRouter();
  const searchParams = useSearchParams();
  const courtSport: 'PADEL' | 'TENNIS' =
    searchParams.get('courtSport') === 'TENNIS' ? 'TENNIS' : 'PADEL';
  const courtSportLabel = courtSport === 'TENNIS' ? 'Tennis' : 'Padel';
  const {
    useMembership,
    setUseMembership,
    recurringBooking,
    setRecurringBooking,
    bookingItems,
    selectedDate,
    selectedCustomerId,
    selectedCustomerName: storeCustomerName,
    selectedCustomerPhone: storeCustomerPhone,
    setBookingItems,
    setSelectedDate: setStoreDate,
    setSelectedCustomerId,
    setSelectedCustomerDetails,
    setWalkInCustomer,
    bookingAdminNote,
    setBookingAdminNote,
    setMembershipDiscount,
    walkInName: storeWalkInName,
    walkInPhone: storeWalkInPhone
  } = useBookingStore();

  const [localSelectedDate, setLocalSelectedDate] = useState<Date>(() =>
    currentAdminBookingDate(selectedDate)
  );
  const today = jakartaCalendarDate();
  const [selectedTimeSlots, setSelectedTimeSlots] = useState<string[]>([]);
  const [selectedCourt, setSelectedCourt] = useState<string | null>(null);
  const [localCustomerId, setLocalCustomerId] = useState<string>(selectedCustomerId ?? '');
  const [bookings, setBookings] = useState<SelectedBooking[]>(
    bookingItems.map((item) => {
      const normalPrice = item.normalPrice ?? item.price;
      const discountPrice = item.discountPrice ?? 0;
      const effectivePrice = discountPrice > 0 ? discountPrice : normalPrice;

      return {
        courtId: item.courtId,
        courtName: item.courtName,
        timeSlot: item.timeSlot,
        price: effectivePrice,
        normalPrice,
        discountPrice,
        date: item.date,
        slotId: item.slotId || '',
        endTime: item.endTime,
        startAt: item.startAt,
        endAt: item.endAt
      };
    })
  );
  const [calendarOpen, setCalendarOpen] = useState(false);
  // Customer selection is now handled by BookingSummary component
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerSearchResult | null>(null);
  const activeMembershipType = useMemo<MembershipType | null>(() => {
    const activeMembership = selectedCustomer?.activeMembership;
    if (internalBooking || !activeMembership || activeMembership.membership.sport !== courtSport)
      return null;
    return activeMembership.membership.type ?? 'ALL_HOUR';
  }, [courtSport, selectedCustomer, internalBooking]);

  // Slot API bounds use Jakarta wall components, matching the selected calendar day.
  const selectedDateString = formatDateString(localSelectedDate);
  const slotQueryParams = useMemo(() => {
    return {
      startAt: `${selectedDateString}T00:00:00.000Z`,
      endAt: `${selectedDateString}T23:59:59.999Z`,
      includeUnavailable: 'true',
      courtSport
    };
  }, [selectedDateString, courtSport]);

  const adminBranchId = useBranchStore((state) => state.adminBranchId);
  const { data: bookingWindow } = useQuery({
    queryKey: ['admin', 'courts', 'booking-window', adminBranchId, courtSport],
    queryFn: () => getCourtBookingWindowApi(courtSport),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true
  });
  const outsideBookingWindow = (date: Date) =>
    isBefore(date, today, 'day') ||
    (!!bookingWindow && formatDateString(date) > bookingWindow.endDate);

  const {
    data: slotsData,
    isLoading: isSlotsLoading,
    isError: isSlotsError,
    refetch: refetchSlots
  } = useQuery({
    ...adminCourtCostingQueryOptions(slotQueryParams, adminBranchId),
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 60000
  });

  // Calculate membership discount - convert SelectedBooking to BookingItem format
  const bookingItemsForDiscount = useMemo(
    () =>
      bookings.map((booking) => ({
        slotId: booking.slotId,
        courtId: booking.courtId,
        courtName: booking.courtName,
        timeSlot: booking.timeSlot,
        price: booking.price,
        normalPrice: booking.normalPrice,
        discountPrice: booking.discountPrice,
        sport: courtSport,
        date: booking.date,
        endTime: booking.endTime || booking.timeSlot.split(' - ')[1] || ''
      })),
    [bookings, courtSport]
  );

  // Customer search supplies a fallback while the full wallet list loads.
  const selectedMembershipUserId = useBookingStore((state) => state.selectedMembershipUserId);
  const membershipDiscount = useMembershipDiscount(
    localCustomerId,
    bookingItemsForDiscount,
    selectedCustomer ? { activeMembership: selectedCustomer.activeMembership } : null,
    false,
    courtSport,
    internalBooking ? false : recurringBooking ? true : useMembership,
    undefined,
    !internalBooking && !!recurringBooking,
    selectedMembershipUserId
  );

  // Update store with membership discount
  useEffect(() => {
    setMembershipDiscount(membershipDiscount.discountAmount);
  }, [membershipDiscount.discountAmount, setMembershipDiscount]);

  const slots = useMemo(() => slotsData ?? [], [slotsData]);

  useEffect(() => {
    if (slots.length === 0 || bookings.length === 0) return;

    let didRepair = false;
    const slotsById = new Map(slots.map((slot) => [slot.id, slot]));
    const repairedBookings = bookings.map((booking) => {
      const slot = slotsById.get(booking.slotId);
      if (!slot) return booking;

      const normalPrice = slot.price || 0;
      const discountPrice = slot.discountPrice || 0;
      const effectivePrice = discountPrice > 0 ? discountPrice : normalPrice;

      if (
        booking.price === effectivePrice &&
        booking.normalPrice === normalPrice &&
        booking.discountPrice === discountPrice
      ) {
        return booking;
      }

      didRepair = true;
      return {
        ...booking,
        price: effectivePrice,
        normalPrice,
        discountPrice
      };
    });

    if (didRepair) {
      setBookings(repairedBookings);
      setBookingItems(
        repairedBookings.map((booking) => ({
          courtId: booking.courtId,
          courtName: booking.courtName,
          timeSlot: booking.timeSlot,
          price:
            booking.discountPrice && booking.discountPrice > 0
              ? booking.discountPrice
              : booking.normalPrice || booking.price,
          normalPrice: booking.normalPrice,
          discountPrice: booking.discountPrice,
          sport: courtSport,
          date: booking.date,
          slotId: booking.slotId,
          endTime: booking.endTime || booking.timeSlot.split(' - ')[1] || '',
          startAt: booking.startAt,
          endAt: booking.endAt
        }))
      );
    }
  }, [bookings, courtSport, setBookingItems, slots]);

  // Extract courts from slots
  const courts = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        image?: string | null;
        pricePerHour: number;
        description?: string;
      }
    >();
    slots.forEach((slot) => {
      const courtId = slot.courtId || slot.court?.id;
      if (!courtId) return;
      if (!map.has(courtId)) {
        const court = slot.court as Court | undefined;
        map.set(courtId, {
          id: courtId,
          name: court?.name || `Court ${map.size + 1}`,
          image: court?.image,
          pricePerHour:
            slot.discountPrice && slot.discountPrice > 0 ? slot.discountPrice : slot.price || 0,
          description: court?.description || undefined
        });
      } else {
        // Update price if this slot has a higher price (for peak hours)
        const existing = map.get(courtId)!;
        const effectivePrice =
          slot.discountPrice && slot.discountPrice > 0 ? slot.discountPrice : slot.price || 0;
        if (effectivePrice > existing.pricePerHour) {
          existing.pricePerHour = effectivePrice;
        }
      }
    });

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [slots]);

  // Get all slots for the selected date, grouped by court and time
  // Note: We include ALL slots regardless of isAvailable status
  // Slots with isAvailable: false will be shown but marked as "booked"
  const slotsByCourtAndTime = useMemo(() => {
    const map = new Map<string, Map<string, Slot & { court?: Court }>>();
    slots.forEach((slot) => {
      const courtId = slot.courtId || slot.court?.id;
      if (!courtId) return;

      // Check if this slot belongs to the selected date
      // Use timezone-safe date extraction to avoid conversion issues
      const slotDate =
        typeof slot.startAt === 'string'
          ? getDateStringFromISO(slot.startAt)
          : formatDateString(slot.startAt);

      // Include ALL slots that belong to the selected date (both available and booked)
      if (slotDate === selectedDateString) {
        if (!map.has(courtId)) {
          map.set(courtId, new Map());
        }

        // Use start time (HH:mm) as key to match availableTimeSlots
        // IMPORTANT: Use the actual slot's start time, not a computed value
        const startTime = formatSlotTime(slot.startAt);

        // Store the slot with its start time as the key
        // If there's already a slot at this time, we'll overwrite it
        // (This shouldn't normally happen, but if it does, the last one wins)
        map.get(courtId)!.set(startTime, slot);
      }
    });

    return map;
  }, [slots, selectedDateString]);

  // Generate standard time slots (06:00 to 23:00) to ensure all possible slots are shown
  // even if they're not in the API response (e.g., fully booked)
  const { rules: tariffRules } = useTariffPeriods(true);
  const managementCustomerQuery = useQuery({
    ...adminCustomerQueryOptions(localCustomerId),
    enabled: !!localCustomerId,
    staleTime: 0
  });
  const standardTimeSlots = useMemo(() => {
    const slots: string[] = [];
    for (let hour = 0; hour <= 23; hour++) {
      slots.push(`${String(hour).padStart(2, '0')}:00`);
    }
    return slots;
  }, []);
  const allowedStandardTimeSlots = useMemo(
    () =>
      standardTimeSlots.filter(
        (timeSlot) =>
          tariffBand(timeSlot, resolveTariffPeriod(tariffRules, selectedDateString, courtSport)) &&
          isTimeAllowedForMembershipType(activeMembershipType, timeSlot, {
            rules: tariffRules,
            date: selectedDateString,
            sport: courtSport
          })
      ),
    [activeMembershipType, standardTimeSlots, tariffRules, selectedDateString, courtSport]
  );

  // Keep booked future slots visible, but hide every hour once its grace period ends.
  const availableTimeSlots = useMemo(() => {
    const timeSet = new Set<string>();

    // First, add all standard time slots as base
    allowedStandardTimeSlots.forEach((time) => timeSet.add(time));

    // Then, add any additional slots from API (in case there are slots outside standard hours)
    // If a court is selected, only show slots for that court
    // If no court is selected, show all slots from all courts
    slots.forEach((slot) => {
      const slotCourtId = slot.courtId || slot.court?.id;

      // If a court is selected, only include slots for that court
      if (selectedCourt && slotCourtId !== selectedCourt) {
        return;
      }

      // Use timezone-safe date extraction to avoid conversion issues
      const slotDate =
        typeof slot.startAt === 'string'
          ? getDateStringFromISO(slot.startAt)
          : formatDateString(slot.startAt);

      // Include ALL slots for the selected date - regardless of isAvailable status
      if (slotDate === selectedDateString) {
        // Format start time as HH:mm
        const startTime = formatSlotTime(slot.startAt);
        // Add to set (automatically handles uniqueness)
        timeSet.add(startTime);
      }
    });

    // Convert to array and sort
    return Array.from(timeSet).sort((a, b) => a.localeCompare(b));
  }, [
    slots,
    selectedDateString,
    selectedCourt,
    allowedStandardTimeSlots,
    tariffRules,
    courtSport
  ]).filter(
    (timeSlot) =>
      isCourtWallSlotBookable(`${selectedDateString} ${timeSlot}:00`, currentTime) &&
      isTimeAllowedForMembershipType(activeMembershipType, timeSlot, {
        rules: tariffRules,
        date: selectedDateString,
        sport: courtSport
      })
  );

  useEffect(() => {
    setSelectedTimeSlots((previous) => {
      const next = previous.filter((time) =>
        isCourtWallSlotBookable(`${selectedDateString} ${time}:00`, currentTime)
      );
      return next.length === previous.length ? previous : next;
    });
    setBookings((previous) => {
      const next = previous.filter((item) =>
        isCourtWallSlotBookable(
          item.startAt ?? `${item.date} ${item.timeSlot.slice(0, 5)}:00`,
          currentTime
        )
      );
      return next.length === previous.length ? previous : next;
    });
    const items = useBookingStore.getState().bookingItems;
    const valid = items.filter((item) =>
      isCourtWallSlotBookable(
        item.startAt ?? `${item.date} ${item.timeSlot.slice(0, 5)}:00`,
        currentTime
      )
    );
    if (valid.length !== items.length) setBookingItems(valid);
  }, [currentTime, selectedDateString, setBookingItems]);

  // Revalidate persisted dates on mount and after session storage hydrates.
  useEffect(() => {
    const date = currentAdminBookingDate(selectedDate);
    setLocalSelectedDate(date);
    setSelectedTimeSlots([]);
    if (!(selectedDate instanceof Date) || +date !== +selectedDate) setStoreDate(date);
  }, [selectedDate, setStoreDate]);

  useEffect(() => {
    const refreshDate = () => {
      if (document.visibilityState === 'hidden') return;
      const saved = useBookingStore.getState().selectedDate;
      const date = currentAdminBookingDate(saved);
      if (!(saved instanceof Date) || +date !== +saved) setStoreDate(date);
    };
    window.addEventListener('focus', refreshDate);
    document.addEventListener('visibilitychange', refreshDate);
    return () => {
      window.removeEventListener('focus', refreshDate);
      document.removeEventListener('visibilitychange', refreshDate);
    };
  }, [setStoreDate]);

  useEffect(() => {
    setSelectedTimeSlots((prev) =>
      prev.filter((timeSlot) =>
        isTimeAllowedForMembershipType(activeMembershipType, timeSlot, {
          rules: tariffRules,
          date: selectedDateString,
          sport: courtSport
        })
      )
    );
    setBookings((prev) =>
      prev.filter((booking) =>
        isTimeAllowedForMembershipType(activeMembershipType, booking.timeSlot, {
          rules: tariffRules,
          date: booking.date,
          sport: courtSport
        })
      )
    );
    setBookingItems(
      useBookingStore.getState().bookingItems.filter((item) =>
        isTimeAllowedForMembershipType(activeMembershipType, item.timeSlot, {
          rules: tariffRules,
          date: item.date,
          sport: item.sport ?? courtSport,
          endAt: item.endAt ?? item.endTime
        })
      )
    );
  }, [activeMembershipType, setBookingItems, tariffRules, courtSport]);

  // Get current week for horizontal scroll
  const getWeekDates = () => {
    const start = startOfWeek(localSelectedDate);
    return Array.from({ length: 14 }, (_, i) => {
      const date = addDays(start, i);
      return {
        date: date,
        day: formatDate(date, 'ddd'),
        dayNumber: date.getDate().toString(),
        month: formatDate(date, 'MMM'),
        isToday: isSameDay(date, today),
        isCurrentMonth: isSameMonth(date, localSelectedDate)
      };
    });
  };

  const weekDates = getWeekDates();

  // Handle time slot selection
  const handleTimeSlotSelect = (timeSlot: string) => {
    if (selectedTimeSlots.includes(timeSlot)) {
      setSelectedTimeSlots((prev) => prev.filter((time) => time !== timeSlot));
    } else {
      setSelectedTimeSlots((prev) => [...prev, timeSlot].sort());
    }
  };

  // Handle court selection
  const handleCourtSelect = (courtId: string) => {
    setSelectedCourt((current) => (current === courtId ? null : courtId));
    // Reset uncommitted slots when changing or clearing the court.
    setSelectedTimeSlots([]);
  };

  // Add booking to selection
  const handleAddBooking = () => {
    if (!selectedCourt || selectedTimeSlots.length === 0) {
      toast.error('Please select both time slots and a court');
      return;
    }

    const court = courts.find((c) => c.id === selectedCourt);
    if (!court) return;

    // Get the selected slots
    const selectedSlots = selectedTimeSlots
      .map((timeSlot) => {
        const slot = slotsByCourtAndTime.get(selectedCourt)?.get(timeSlot);
        return slot ? { timeSlot, slot } : null;
      })
      .filter(
        (item): item is { timeSlot: string; slot: Slot & { court?: Court } } => item !== null
      );

    if (selectedSlots.length === 0) {
      toast.error('Selected slots are not available');
      return;
    }
    if (
      selectedSlots.some(
        ({ slot }) =>
          !slot.isAvailable ||
          slot.scheduleClosed ||
          !isCourtWallSlotBookable(slot.startAt, Date.now())
      )
    ) {
      toast.error('Slot sudah tidak tersedia atau melewati batas pemesanan 30 menit.');
      return;
    }

    // Create new bookings with the current selected date
    const currentDateFormatted = formatDateString(localSelectedDate);
    const newBookings = selectedSlots.map(({ slot }) => {
      // Use simple time format without timezone conversion
      const startTime = formatSlotTime(slot.startAt);
      const endTime = formatSlotTime(slot.endAt);
      const timeRange = `${startTime} - ${endTime}`;

      return {
        courtId: selectedCourt,
        courtName: court.name,
        timeSlot: timeRange,
        price: slot.discountPrice && slot.discountPrice > 0 ? slot.discountPrice : slot.price || 0,
        normalPrice: slot.price || 0,
        discountPrice: slot.discountPrice || 0,
        date: currentDateFormatted,
        slotId: slot.id,
        endTime: endTime,
        startAt: typeof slot.startAt === 'string' ? slot.startAt : slot.startAt.toISOString(),
        endAt: typeof slot.endAt === 'string' ? slot.endAt : slot.endAt.toISOString()
      } as SelectedBooking;
    });

    const updatedBookings = [...bookings, ...newBookings];
    setBookings(updatedBookings);

    // Update store - preserve existing bookings with their original dates
    const existingBookingItems = bookingItems.filter(
      (item) =>
        item.date !== currentDateFormatted ||
        !newBookings.some((nb) => nb.courtId === item.courtId && nb.timeSlot === item.timeSlot)
    );

    const newBookingItems = newBookings.map((booking) => ({
      courtId: booking.courtId,
      courtName: booking.courtName,
      timeSlot: booking.timeSlot,
      price: booking.price,
      normalPrice: booking.normalPrice,
      discountPrice: booking.discountPrice,
      sport: courtSport,
      date: booking.date,
      slotId: booking.slotId,
      endTime: booking.endTime,
      startAt: booking.startAt,
      endAt: booking.endAt
    }));

    const allBookingItems: any = [...existingBookingItems, ...newBookingItems];
    setBookingItems(allBookingItems);

    // Don't override the selected date in store - keep it as is

    setSelectedTimeSlots([]);
    setSelectedCourt(null);
    toast.success(
      `Added ${newBookings.length} booking(s) for ${formatDate(localSelectedDate, 'DD MMM YYYY')}`
    );
  };

  // Remove booking
  const handleRemoveBooking = (index: number) => {
    const updatedBookings = bookings.filter((_, i) => i !== index);
    setBookings(updatedBookings);

    // Update store to remove the booking item
    const updatedBookingItems: any = updatedBookings.map((booking) => {
      // Extract end time from timeSlot (format: "HH:mm - HH:mm") or use stored endTime
      const endTime = booking.endTime || booking.timeSlot.split(' - ')[1] || '';

      return {
        courtId: booking.courtId,
        courtName: booking.courtName,
        timeSlot: booking.timeSlot,
        price:
          booking.discountPrice && booking.discountPrice > 0
            ? booking.discountPrice
            : booking.normalPrice || booking.price,
        normalPrice: booking.normalPrice,
        discountPrice: booking.discountPrice,
        sport: courtSport,
        date: booking.date,
        slotId: booking.slotId,
        endTime: endTime,
        startAt: booking.startAt,
        endAt: booking.endAt
      };
    });

    setBookingItems(updatedBookingItems);
  };

  // Use membership discount calculation
  const courtDiscountPerHour = useBookingStore((state) => state.courtDiscountPerHour);
  const managementPricing = managementCourtPricing(
    bookingItemsForDiscount,
    managementCustomerQuery.data ?? selectedCustomer,
    [],
    internalBooking || membershipDiscount.canUseMembership,
    tariffRules
  );
  const hourlyDiscountEnabled =
    !internalBooking && !recurringBooking && !membershipDiscount.canUseMembership;
  const hourlyDiscount = hourlyDiscountEnabled
    ? courtHourlyDiscount(
        bookingItemsForDiscount,
        courtDiscountPerHour,
        managementPricing.courtPrices
      )
    : 0;
  const totalPrice =
    membershipDiscount.discountedTotal - managementPricing.coverage - hourlyDiscount;

  const internalBookingMutation = useMutation({
    mutationFn: createInternalCourtBookingApi,
    onSuccess: () => {
      useBookingStore.getState().clearAll();
      setBookings([]);
      setSelectedTimeSlots([]);
      setActivityName('');
      setLocalCustomerId('');
      setSelectedCustomer(null);
      void queryClient.invalidateQueries({ queryKey: ['courts'] });
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast.success('Booking berhasil disimpan tanpa pembayaran.');
      router.push(`/admin/schedule?courtSport=${courtSport}`);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Booking gagal disimpan. Silakan coba lagi.'));
      void queryClient.invalidateQueries({ queryKey: ['courts'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'court-costing'] });
    }
  });

  const handleAddServices = () => {
    if (
      bookings.some(
        (item) =>
          !isCourtWallSlotBookable(
            item.startAt ?? `${item.date} ${item.timeSlot.slice(0, 5)}:00`,
            Date.now()
          )
      )
    ) {
      toast.error('Ada slot yang melewati batas pemesanan 30 menit. Silakan pilih ulang.');
      return;
    }
    if (!internalBooking && !localCustomerId && !(storeWalkInName && storeWalkInPhone)) {
      toast.error('Silakan pilih pelanggan atau isi data walk-in terlebih dahulu');
      return;
    }

    if (bookings.length === 0) {
      toast.error('Silakan tambahkan minimal satu booking');
      return;
    }

    const courtSlots = bookings.map((booking) => booking.slotId);
    if (courtSlots.some((id) => !id)) {
      toast.error('Slot lapangan tidak valid. Silakan pilih ulang.');
      return;
    }
    if (bookingPurpose !== 'REGULAR' && !activityName.trim()) {
      toast.error(
        bookingPurpose === 'COACH_TRAINING'
          ? 'Isi nama coach terlebih dahulu.'
          : 'Isi nama event terlebih dahulu.'
      );
      return;
    }
    if (internalBooking) {
      if (!activityName.trim()) {
        toast.error(
          bookingPurpose === 'COACH_TRAINING'
            ? 'Isi nama coach terlebih dahulu.'
            : 'Isi nama event terlebih dahulu.'
        );
        return;
      }
      internalBookingMutation.mutate({
        purpose: bookingPurpose,
        activityName: activityName.trim(),
        courtSlots,
        ...(localCustomerId
          ? { userId: localCustomerId }
          : storeWalkInName && storeWalkInPhone
            ? { name: storeWalkInName, phone: storeWalkInPhone }
            : {}),
        ...(bookingAdminNote ? { adminNote: bookingAdminNote } : {})
      });
      return;
    }
    useBookingStore.getState().setEventName(bookingPurpose === 'EVENT' ? activityName.trim() : '');
    router.push(`/admin/booking-add-ons?courtSport=${courtSport}`);
  };

  // Check if time slot is already booked (system bookings + user selections)
  // const isTimeSlotBooked = (timeSlot: string, courtId?: string, checkDate?: string) => {
  //   const dateToCheck = checkDate || dayjs(localSelectedDate).format('YYYY-MM-DD');

  //   // System bookings (mock data - assuming they're for current date)
  //   const systemBooked = bookedSlots.some(
  //     (slot) => slot.timeSlot === timeSlot && (!courtId || slot.courtId === courtId)
  //   );

  //   // User bookings - only check for the specific date
  //   const userBooked = bookings.some(
  //     (booking) =>
  //       booking.timeSlot === timeSlot &&
  //       booking.date === dateToCheck &&
  //       (!courtId || booking.courtId === courtId)
  //   );

  //   return systemBooked || userBooked;
  // };

  // Get available time slots (not booked by system)
  // const getAvailableTimeSlots = () => {
  //   return timeSlots.filter((timeSlot) => {
  //     // Check if this time is available for any court
  //     return mockCourts.some(
  //       (court) =>
  //         !isTimeSlotBooked(timeSlot, court.id) ||
  //         bookings.some((b) => b.timeSlot === timeSlot && b.courtId === court.id)
  //     );
  //   });
  // };

  // Simple check: is a time slot booked?
  // 1. Check if user has already added this slot to bookings
  // 2. Find the slot by court and start time
  // 3. If isAvailable is false, it's booked
  // 4. Close the slot exactly fifteen minutes after its start time.
  const isTimeSlotBooked = (timeSlot: string, courtId: string) => {
    // First, check if user has already added this slot to their bookings
    // timeSlot is in format "HH:mm" (just the start time)
    const isUserBooked = bookings.some((booking) => {
      if (booking.courtId !== courtId) return false;
      if (booking.date !== selectedDateString) return false;

      // Extract start time from booking.timeSlot (format: "HH:mm - HH:mm")
      const bookingStartTime = booking.timeSlot.split(' - ')[0];
      return bookingStartTime === timeSlot;
    });

    if (isUserBooked) {
      return true;
    }

    // Find candidate slots for this court and time (can be >1 in some data conditions)
    const candidateSlots = slots.filter((slot) => {
      const slotCourtId = slot.courtId || slot.court?.id;
      if (slotCourtId !== courtId) return false;

      // Check if this slot belongs to the selected date
      const slotDate =
        typeof slot.startAt === 'string'
          ? getDateStringFromISO(slot.startAt)
          : formatDateString(slot.startAt);
      if (slotDate !== selectedDateString) return false;

      // Check if the slot's start time matches the timeSlot we're checking
      const slotStartTime = formatSlotTime(slot.startAt);
      return slotStartTime === timeSlot;
    });

    // If no matching slot found in API response, assume it's booked
    // (API typically doesn't return slots that are already booked)
    if (candidateSlots.length === 0) {
      return true;
    }

    return !candidateSlots.some(
      (slot) =>
        slot.isAvailable !== false &&
        !slot.scheduleClosed &&
        isCourtWallSlotBookable(slot.startAt, currentTime)
    );
  };

  const selectableTimeSlots = selectedCourt
    ? availableTimeSlots.filter((time) => !isTimeSlotBooked(time, selectedCourt))
    : [];
  const allTimeSlotsSelected =
    selectableTimeSlots.length > 0 &&
    selectableTimeSlots.every((time) => selectedTimeSlots.includes(time));

  // const handleClearBookings = () => {
  //   setBookings([]);
  //   setBookingItems([]);
  //   toast.success('Cleared all bookings');
  // };

  return (
    <div className="flex w-full min-w-0 flex-col gap-6">
      <div className="flex w-full min-w-0 flex-col gap-6">
        {/* Header with Calendar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <IconMapPin className="text-primary h-5 w-5" />
            <h1 className="text-lg leading-snug font-semibold sm:text-xl">
              {courtSportLabel} Court Booking
            </h1>
          </div>

          {/* Calendar Selector */}
          <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" className="h-11 shrink-0 gap-2">
                <IconCalendar className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {formatDate(localSelectedDate, 'DD MMM YYYY')}
                </span>
                <span className="sm:hidden">{formatDate(localSelectedDate, 'DD MMM')}</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-auto p-0">
              <Calendar
                mode="single"
                selected={localSelectedDate}
                onSelect={(date) => {
                  if (date) {
                    setLocalSelectedDate(date);
                    setStoreDate(date);
                    setCalendarOpen(false);
                  }
                }}
                disabled={outsideBookingWindow}
                autoFocus
              />
            </PopoverContent>
          </Popover>
        </div>

        {/* Date Navigation */}
        <Card className="min-w-0 py-3">
          <CardContent className="min-w-0 px-3">
            {/* Scrollable Date Selection */}
            <div className="flex snap-x gap-2 overflow-x-auto px-1 py-1" aria-label="Booking dates">
              {weekDates.map((dateInfo, index) => (
                <Button
                  key={index}
                  variant={isSameDay(localSelectedDate, dateInfo.date) ? 'default' : 'outline'}
                  className={cn(
                    'h-auto min-h-20 min-w-16 shrink-0 grow basis-16 snap-start flex-col gap-1.5 p-2 text-center',
                    dateInfo.isToday && 'border-primary border-2'
                  )}
                  data-admin-slot
                  aria-pressed={isSameDay(localSelectedDate, dateInfo.date)}
                  onClick={() => {
                    setLocalSelectedDate(dateInfo.date);
                    setStoreDate(dateInfo.date);
                  }}
                  disabled={outsideBookingWindow(dateInfo.date)}
                >
                  <span className="text-xs leading-tight font-medium">{dateInfo.day}</span>
                  <span className="text-lg leading-none font-bold">{dateInfo.dayNumber}</span>
                  <span className="text-xs leading-tight">{dateInfo.month}</span>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="grid min-w-0 grid-cols-1 items-start gap-6 2xl:grid-cols-[minmax(0,1fr)_420px]">
          {/* Main Content - Court Selection & Time Selection */}
          <div className="flex min-w-0 flex-col gap-6">
            {/* Court Selection */}
            <Card data-admin-borderless className="min-w-0 gap-5 border-0 py-5 shadow-none sm:py-6">
              <CardHeader className="gap-2 px-5 sm:px-6">
                <CardTitle className="text-base leading-snug font-semibold">Select Court</CardTitle>
                <p className="text-muted-foreground text-xs lg:text-sm">
                  Choose your preferred court
                </p>
              </CardHeader>
              <CardContent className="min-w-0 px-5 sm:px-6">
                {isSlotsError && (
                  <div role="alert" className="mb-4 space-y-2 text-sm text-red-700">
                    <p>Jadwal lapangan belum dapat dimuat.</p>
                    <Button variant="outline" size="sm" onClick={() => void refetchSlots()}>
                      Coba lagi
                    </Button>
                  </div>
                )}
                {isSlotsLoading ? (
                  <div className="py-8 text-center">
                    <p className="text-muted-foreground text-sm">Loading courts...</p>
                  </div>
                ) : courts.length === 0 ? (
                  <div className="py-8 text-center">
                    <p className="text-muted-foreground text-sm">
                      No courts available for this date
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {courts.map((court) => {
                      // Total slots is based on standard time slots (06:00-23:00)
                      const totalSlotsCount = allowedStandardTimeSlots.length;

                      // Available slots - count how many slots are NOT booked
                      const availableSlotsCount = allowedStandardTimeSlots.filter((timeSlot) => {
                        return !isTimeSlotBooked(timeSlot, court.id);
                      }).length;

                      const isDisabled = availableSlotsCount === 0 && selectedCourt !== court.id;

                      return (
                        <button
                          type="button"
                          disabled={isDisabled}
                          aria-pressed={selectedCourt === court.id}
                          key={court.id}
                          className={cn(
                            'focus-visible:ring-ring relative flex h-full min-w-0 flex-col items-stretch justify-start overflow-hidden rounded-xl border-2 p-0 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none',
                            selectedCourt === court.id
                              ? 'border-primary bg-primary/5'
                              : 'border-gray-200',
                            isDisabled
                              ? 'cursor-not-allowed opacity-50'
                              : 'hover:border-primary/50 cursor-pointer'
                          )}
                          onClick={() => !isDisabled && handleCourtSelect(court.id)}
                        >
                          {/* Court Image */}
                          <div className="bg-muted relative h-28 w-full shrink-0 overflow-hidden">
                            {court.image ? (
                              <Image
                                src={court.image}
                                unoptimized
                                alt={court.name}
                                className="h-full w-full object-cover"
                                fill
                                loading="eager"
                              />
                            ) : (
                              <div className="absolute inset-0 flex items-center justify-center">
                                <IconMapPin className="text-muted-foreground/50 size-8" />
                              </div>
                            )}

                            {/* Selected Indicator */}
                            {selectedCourt === court.id && (
                              <div className="bg-primary text-primary-foreground absolute top-1 right-1 rounded-full p-1 lg:top-2 lg:right-2">
                                <IconCheck className="h-3 w-3 lg:h-4 lg:w-4" />
                              </div>
                            )}
                          </div>

                          {/* Court Info */}
                          <div className="w-full flex-1 p-4">
                            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <h3 className="mb-1 text-sm leading-snug font-semibold break-words">
                                  {court.name}
                                </h3>
                                <p className="text-muted-foreground line-clamp-2 text-xs lg:line-clamp-none">
                                  {court.description}
                                </p>
                              </div>
                              <div className="shrink-0">
                                <Badge
                                  variant="outline"
                                  className="border-green-200 bg-green-50 text-xs text-green-700"
                                >
                                  {availableSlotsCount}/{totalSlotsCount} available
                                </Badge>
                              </div>
                            </div>

                            {/* Price Overview */}
                            <div className="mt-2 space-y-1">
                              {(() => {
                                // Get slots for this court on the selected date
                                const courtSlotsForDate = slots
                                  .filter((slot) => {
                                    const slotCourtId = slot.courtId || slot.court?.id;
                                    if (slotCourtId !== court.id) return false;
                                    const slotDate =
                                      typeof slot.startAt === 'string'
                                        ? getDateStringFromISO(slot.startAt)
                                        : formatDateString(slot.startAt);
                                    return slotDate === selectedDateString;
                                  })
                                  .sort((a, b) => {
                                    // Sort by start time
                                    const timeA = formatSlotTime(a.startAt);
                                    const timeB = formatSlotTime(b.startAt);
                                    return timeA.localeCompare(timeB);
                                  });

                                // Group slots by price ranges
                                const priceRanges: Array<{
                                  startTime: string;
                                  endTime: string;
                                  price: number;
                                }> = [];

                                if (courtSlotsForDate.length > 0) {
                                  // Group slots by price first
                                  const slotsByPrice = new Map<
                                    number,
                                    Array<{ startTime: string; endTime: string }>
                                  >();

                                  courtSlotsForDate.forEach((slot) => {
                                    const slotPrice =
                                      slot.discountPrice && slot.discountPrice > 0
                                        ? slot.discountPrice
                                        : slot.price || 0;
                                    const slotStartTime = formatSlotTime(slot.startAt);
                                    const slotEndTime = formatSlotTime(slot.endAt);

                                    if (!slotsByPrice.has(slotPrice)) {
                                      slotsByPrice.set(slotPrice, []);
                                    }
                                    slotsByPrice.get(slotPrice)!.push({
                                      startTime: slotStartTime,
                                      endTime: slotEndTime
                                    });
                                  });

                                  // For each price group, create ranges from consecutive slots
                                  slotsByPrice.forEach((timeSlots, price) => {
                                    // Sort by start time
                                    timeSlots.sort((a, b) =>
                                      a.startTime.localeCompare(b.startTime)
                                    );

                                    let currentRange = {
                                      startTime: timeSlots[0].startTime,
                                      endTime: timeSlots[0].endTime,
                                      price: price
                                    };

                                    for (let i = 1; i < timeSlots.length; i++) {
                                      const slot = timeSlots[i];

                                      // Check if this slot's start time matches the current range's end time (consecutive)
                                      if (slot.startTime === currentRange.endTime) {
                                        // Extend the current range
                                        currentRange.endTime = slot.endTime;
                                      } else {
                                        // Save current range and start new one
                                        priceRanges.push({ ...currentRange });
                                        currentRange = {
                                          startTime: slot.startTime,
                                          endTime: slot.endTime,
                                          price: price
                                        };
                                      }
                                    }

                                    // Add the last range for this price
                                    priceRanges.push({ ...currentRange });
                                  });

                                  // Sort ranges by start time
                                  priceRanges.sort((a, b) =>
                                    a.startTime.localeCompare(b.startTime)
                                  );
                                }

                                // Limit to 3 ranges for display, show first and last if more
                                const displayRanges =
                                  priceRanges.length > 3
                                    ? [
                                        priceRanges[0],
                                        { startTime: '...', endTime: '...', price: 0 },
                                        priceRanges[priceRanges.length - 1]
                                      ]
                                    : priceRanges;

                                return displayRanges.length > 0 ? (
                                  <div className="space-y-0.5">
                                    {displayRanges.map((range, idx) =>
                                      range.startTime === '...' ? (
                                        <div
                                          key={idx}
                                          className="text-muted-foreground text-center text-[10px]"
                                        >
                                          ...
                                        </div>
                                      ) : (
                                        <div
                                          key={idx}
                                          className="text-muted-foreground text-xs leading-relaxed"
                                        >
                                          {range.startTime}–{range.endTime} · Rp{' '}
                                          {range.price.toLocaleString('id-ID')}
                                        </div>
                                      )
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-muted-foreground text-xs leading-relaxed">
                                    Rp {court.pricePerHour.toLocaleString('id-ID')}/hr
                                  </span>
                                );
                              })()}
                            </div>

                            {selectedCourt === court.id && (
                              <div className="mt-2 flex justify-end">
                                <Badge variant="default" className="shrink-0 text-xs">
                                  Selected
                                </Badge>
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Time Slot Selection (Red Section) */}
            <Card className="min-w-0 gap-5 py-5 sm:py-6">
              <CardHeader className="gap-2 px-5 sm:px-6">
                <CardTitle className="flex items-center gap-2 text-base leading-snug font-semibold">
                  <IconClock className="h-4 w-4 lg:h-5 lg:w-5" />
                  Select Time Slots
                </CardTitle>
                <p className="text-muted-foreground text-xs lg:text-sm">
                  {selectedCourt
                    ? 'Choose multiple time slots for your booking'
                    : 'Select a court first to see available time slots'}
                </p>
              </CardHeader>
              <CardContent className="min-w-0 px-5 sm:px-6">
                {selectedCourt && !isSlotsLoading && (
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-muted-foreground text-xs">
                      {selectableTimeSlots.length} slot tersedia untuk lapangan dan tanggal ini
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!selectableTimeSlots.length}
                      onClick={() =>
                        setSelectedTimeSlots(allTimeSlotsSelected ? [] : selectableTimeSlots)
                      }
                    >
                      {allTimeSlotsSelected ? 'Batalkan pilihan' : 'Pilih semua slot tersedia'}
                    </Button>
                  </div>
                )}
                {isSlotsLoading ? (
                  <div className="py-8 text-center">
                    <p className="text-muted-foreground text-sm">Loading time slots...</p>
                  </div>
                ) : selectedCourt ? (
                  <div className="grid grid-cols-[repeat(auto-fit,minmax(100px,1fr))] gap-2">
                    {availableTimeSlots.length === 0 ? (
                      <div className="flex-center w-full py-8 text-center">
                        <p className="text-muted-foreground text-sm">
                          No time slots available for the selected court on this date
                        </p>
                      </div>
                    ) : (
                      // Display ALL time slots - never hide booked slots, just show them with booked indicator
                      availableTimeSlots.map((timeSlot) => {
                        const isSelected = selectedTimeSlots.includes(timeSlot);
                        // When a court is selected, check if that specific court has the slot booked
                        // When no court is selected, only mark as booked if ALL courts have it booked
                        const isBooked = selectedCourt
                          ? isTimeSlotBooked(timeSlot, selectedCourt)
                          : courts.every((court) => isTimeSlotBooked(timeSlot, court.id));
                        const availableCourts = courts.filter(
                          (court) => !isTimeSlotBooked(timeSlot, court.id)
                        );

                        // Always show the time slot, even if booked - just mark it visually
                        return (
                          <div key={timeSlot} className="relative">
                            <Button
                              type="button"
                              disabled={isBooked}
                              data-admin-slot
                              aria-pressed={isSelected}
                              aria-label={`${timeSlot}${isBooked ? ' · Booked' : ''}`}
                              variant={isSelected ? 'default' : isBooked ? 'secondary' : 'outline'}
                              className={cn(
                                'h-11 w-full justify-center px-3 text-sm font-medium',
                                isSelected && 'bg-primary text-primary-foreground shadow-none',
                                isBooked &&
                                  'cursor-not-allowed bg-gray-100 text-gray-500 opacity-50',
                                !isBooked &&
                                  !isSelected &&
                                  'hover:bg-primary/10 hover:border-primary cursor-pointer'
                              )}
                              onClick={() => {
                                if (isBooked) {
                                  toast.info('Slot ini sudah dipesan');
                                } else {
                                  handleTimeSlotSelect(timeSlot);
                                }
                              }}
                            >
                              <span className="truncate">{timeSlot}</span>
                              {!selectedCourt && availableCourts.length > 0 && !isBooked && (
                                <span className="ml-1 hidden text-xs opacity-75 sm:inline">
                                  ({availableCourts.length})
                                </span>
                              )}
                            </Button>
                            {isBooked && (
                              <div
                                className="absolute -top-1 -right-1 h-3 w-3 rounded-full border-2 border-white bg-red-500"
                                title="Booked"
                              ></div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                ) : (
                  <div className="py-8 text-center">
                    <p className="text-muted-foreground text-sm">
                      Select a court first to view time slots
                    </p>
                  </div>
                )}

                {selectedTimeSlots.length > 0 && (
                  <div className="bg-primary/5 flex-between mt-4 rounded-lg p-3">
                    <p className="text-primary text-sm font-medium">
                      {selectedTimeSlots.length} slot dipilih
                    </p>
                  </div>
                )}

                {/* Add to Booking Button */}
                {selectedCourt && selectedTimeSlots.length > 0 && (
                  <div className="mt-4 flex justify-end">
                    <Button
                      onClick={handleAddBooking}
                      className="h-11 w-full gap-2 sm:w-auto"
                      size="default"
                    >
                      <IconCheck className="h-4 w-4" />
                      Add to Booking ({selectedTimeSlots.length})
                    </Button>
                  </div>
                )}
                {/* Legend */}
                <div className="mt-4 rounded-lg bg-gray-50 p-3">
                  <p className="mb-2 text-xs font-medium text-gray-700">Legend:</p>
                  <div className="flex flex-wrap gap-3 text-xs">
                    <div className="flex items-center gap-1">
                      <div className="h-3 w-3 rounded border border-gray-300"></div>
                      <span>Available</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="bg-primary h-3 w-3 rounded"></div>
                      <span>Selected</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="relative h-3 w-3 rounded bg-gray-300">
                        <div className="absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-red-500"></div>
                      </div>
                      <span>Booked</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Booking Summary - Responsive */}
          <BookingSummary
            hourlyDiscount={hourlyDiscount}
            hourlyDiscountEnabled={hourlyDiscountEnabled}
            customerOptional={internalBooking}
            bookingControls={
              <section className="space-y-3" aria-label="Jenis booking">
                <div className="space-y-2">
                  <Label htmlFor="booking-purpose">Jenis booking</Label>
                  <Select
                    value={bookingPurpose}
                    disabled={internalBookingMutation.isPending}
                    onValueChange={(value) => {
                      setBookingPurpose(value as BookingPurpose);
                      if (value !== 'REGULAR') {
                        setUseMembership(false);
                        setRecurringBooking(null);
                      }
                    }}
                  >
                    <SelectTrigger id="booking-purpose" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="REGULAR">Reguler</SelectItem>
                      <SelectItem value="COACH_TRAINING">Training Coach</SelectItem>
                      <SelectItem value="EVENT">Event</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {bookingPurpose !== 'REGULAR' && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="booking-activity">
                        {bookingPurpose === 'COACH_TRAINING' ? 'Nama coach' : 'Nama event'}
                      </Label>
                      <Input
                        id="booking-activity"
                        value={activityName}
                        maxLength={200}
                        disabled={internalBookingMutation.isPending}
                        onChange={(event) => setActivityName(event.target.value)}
                      />
                    </div>
                    {bookingPurpose === 'EVENT' && (
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={freeEvent}
                          onChange={(event) => setFreeEvent(event.target.checked)}
                        />
                        Event gratis
                      </label>
                    )}
                    {internalBooking && (
                      <p className="text-muted-foreground text-xs">
                        Tanpa pembayaran dan tidak masuk revenue. Slot yang dibooking tidak tersedia
                        untuk user maupun admin. Pelanggan atau walk-in di atas dicatat sebagai
                        penanggung jawab opsional; boleh dikosongkan.
                      </p>
                    )}
                  </>
                )}
              </section>
            }
            showMembershipInfo={!internalBooking}
            recurringControls={
              bookingPurpose === 'REGULAR' &&
              useMembership &&
              localCustomerId &&
              membershipDiscount.activeMembership ? (
                <section
                  aria-label="Pengaturan booking rutin"
                  className="border-primary/20 bg-primary/5 space-y-3 rounded-xl border p-4"
                >
                  <div className="flex items-center gap-3">
                    <span className="bg-background text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
                      <Repeat2 className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold">Booking rutin</h3>
                      <p className="text-muted-foreground mt-0.5 text-xs">
                        Jadwal mingguan dengan Value Pack
                      </p>
                    </div>
                  </div>
                  <p className="text-muted-foreground text-xs leading-relaxed">
                    {!useMembership
                      ? 'Pilih Pakai membership untuk mengaktifkan booking rutin.'
                      : !localCustomerId
                        ? 'Pilih pelanggan yang memiliki Value Pack, lalu tambahkan lapangan dan jam bermain.'
                        : !membershipDiscount.activeMembership
                          ? 'Fitur ini tersedia untuk pelanggan dengan Value Pack yang sesuai.'
                          : !bookingItems.some(
                                (item) =>
                                  item.date === formatDateString(localSelectedDate) &&
                                  item.sport === courtSport
                              )
                            ? 'Tambahkan lapangan dan jam pada tanggal terpilih untuk membuat jadwal rutin.'
                            : `Ulangi lapangan dan jam dari tanggal ${formatDate(localSelectedDate, 'DD MMM YYYY')}.`}
                  </p>
                  <RecurringBookingDialog
                    templates={bookingItems.filter(
                      (item) =>
                        item.date === formatDateString(localSelectedDate) &&
                        item.sport === courtSport
                    )}
                    membershipEligible={
                      useMembership &&
                      !!membershipDiscount.activeMembership &&
                      !membershipDiscount.activeMembership.isSuspended &&
                      (membershipDiscount.activeMembership.membership.sport ?? 'PADEL') ===
                        courtSport
                    }
                    startDate={formatDateString(localSelectedDate)}
                    sport={courtSport}
                    onApply={(items, rule) => {
                      const merged = mergeBookingItems(bookingItems, items);
                      setBookings(merged);
                      setBookingItems(merged);
                      setRecurringBooking(rule);
                    }}
                  />
                  {recurringBooking && (
                    <div className="bg-background space-y-2 rounded-lg border p-3 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="lightSuccess">Siap diterapkan</Badge>
                        <span className="font-medium">
                          {recurringBooking.mode === 'ROLLING'
                            ? 'Mengikuti rolling window'
                            : recurringBooking.mode === 'DATES'
                              ? `Sampai ${formatDate(recurringBooking.endDate!, 'DD MMM YYYY')}`
                              : `${recurringBooking.months} bulan`}
                        </span>
                      </div>
                      <p className="text-muted-foreground leading-relaxed">
                        Booking dan invoice terpisah per tanggal dibuat saat checkout. Kuota
                        dipotong saat slot dimulai (WIB).
                      </p>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2 text-xs"
                        onClick={() => setRecurringBooking(null)}
                      >
                        Hapus aturan rutin
                      </Button>
                    </div>
                  )}
                  <div className="border-primary/10 border-t pt-2">
                    <RecurringBookingRules />
                  </div>
                </section>
              ) : undefined
            }
            bookingItems={
              internalBooking
                ? bookingItemsForDiscount.map((item) => ({
                    ...item,
                    price: 0,
                    normalPrice: 0,
                    discountPrice: 0
                  }))
                : bookingItemsForDiscount
            }
            selectedCustomerId={localCustomerId || null}
            selectedCustomerName={storeCustomerName}
            selectedCustomerPhone={storeCustomerPhone}
            walkInName={storeWalkInName}
            walkInPhone={storeWalkInPhone}
            adminNote={bookingAdminNote}
            onCustomerSelect={(customerId, customer) => {
              setLocalCustomerId(customerId);
              setSelectedCustomerId(customerId);
              setSelectedCustomer(customer); // Keep for membership discount calculation
              setSelectedCustomerDetails(customer.name, customer.phone);
              setWalkInCustomer(null, null);
            }}
            onCustomerClear={() => {
              setLocalCustomerId('');
              setSelectedCustomerId(null);
              setSelectedCustomer(null);
            }}
            onWalkInSet={(name, phone) => {
              setWalkInCustomer(name, phone);
              setLocalCustomerId('');
              setSelectedCustomerId(null);
              setSelectedCustomer(null);
            }}
            onAdminNoteChange={setBookingAdminNote}
            onWalkInClear={() => {
              setWalkInCustomer(null, null);
              setBookingAdminNote(null);
            }}
            courtTotal={internalBooking ? 0 : membershipDiscount.originalTotal}
            managementCourtPrices={managementPricing.courtPrices}
            managementCoverage={managementPricing.coverage}
            totalAmount={internalBooking ? 0 : totalPrice}
            membershipDiscountDetails={
              internalBooking
                ? {
                    canUseMembership: false,
                    slotsToDeduct: 0,
                    discountAmount: 0,
                    originalTotal: 0,
                    discountedTotal: 0,
                    activeMembership: null
                  }
                : membershipDiscount
            }
            useMembership={internalBooking ? false : recurringBooking ? true : useMembership}
            onUseMembershipChange={recurringBooking ? undefined : setUseMembership}
            onBookingGroupRemove={(items) => {
              const removed = new Set(items.map((item) => item.slotId));
              setBookings((previous) => previous.filter((item) => !removed.has(item.slotId)));
              const state = useBookingStore.getState();
              state.setBookingItems(state.bookingItems.filter((item) => !removed.has(item.slotId)));
            }}
            onBookingRemove={(courtId, timeSlot, date) => {
              // Find the booking index
              const bookingIndex = bookings.findIndex(
                (b) => b.courtId === courtId && b.timeSlot === timeSlot && b.date === date
              );
              if (bookingIndex !== -1) {
                handleRemoveBooking(bookingIndex);
              }
            }}
            primaryAction={{
              label: internalBooking ? 'Simpan Booking' : 'Tambah Layanan',
              onClick: handleAddServices,
              loading: internalBookingMutation.isPending,
              disabled:
                (!internalBooking && !localCustomerId && !(storeWalkInName && storeWalkInPhone)) ||
                (bookingPurpose !== 'REGULAR' && !activityName.trim()) ||
                bookings.length === 0
            }}
            secondaryActions={[
              {
                label: 'Clear All',
                onClick: () => {
                  setBookings([]);
                  setBookingItems([]);
                  setLocalCustomerId('');
                  setSelectedCustomerId(null);
                  setSelectedCustomer(null);
                  toast.info('All bookings cleared');
                },
                variant: 'outline'
              }
            ]}
            showAddOns={false}
            width="w-full min-w-0"
          />
        </div>
      </div>
    </div>
  );
}
