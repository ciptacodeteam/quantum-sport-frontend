'use client';
import type { InHouseChoice } from '@/api/admin/inhouseCoaching';
import { coachSessionsTotal } from '@/lib/coach-session-pricing';

import type { RecurringBookingRule } from '@/lib/recurring-booking';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface BookingItem {
  slotId: string;
  courtId: string;
  courtName: string;
  timeSlot: string;
  price: number;
  normalPrice?: number;
  discountPrice?: number;
  sport?: 'PADEL' | 'TENNIS';
  date: string;
  endTime: string;
  startAt?: string;
  endAt?: string;
}

const getBookingItemBasePrice = (item: BookingItem) => {
  const normalPrice = item.normalPrice ?? 0;
  const discountPrice = item.discountPrice ?? 0;
  if (discountPrice > 0) return discountPrice;
  if (item.price > 0) return item.price;
  return normalPrice;
};

export interface Coach {
  id: string;
  name: string;
  image: string;
  experience: string;
  specialization: string[];
  pricePerHour: number;
  rating: number;
  availability: {
    date: string;
    timeSlots: string[];
  }[];
}

export interface Ballboy {
  id: string;
  name: string;
  image: string;
  experience: string;
  pricePerHour: number;
  rating: number;
  availability: {
    date: string;
    timeSlots: string[];
  }[];
}

export interface InventoryItem {
  id: string;
  name: string;
  image: string;
  description: string;
  pricePerHour: number;
  category: 'racket' | 'balls' | 'shoes' | 'accessories';
  quantity: number;
  availability: {
    date: string;
    timeSlots: string[];
    availableQuantity: number;
  }[];
}

export interface SelectedCoach {
  isClubSettled?: boolean;
  participants?: number;
  additionalHourPrice?: number | null;
  coachingGroupId?: string;
  coachingGroupName?: string;
  coachId: string;
  coachName: string;
  timeSlot: string;
  price: number;
  date: string;
  slotId?: string;
  coachTypeId?: string | null;
  startAt?: string;
  endAt?: string;
  courtSport?: 'PADEL' | 'TENNIS';
}

export interface SelectedBallboy {
  courtSport?: 'PADEL' | 'TENNIS';
  ballboyId: string;
  ballboyName: string;
  timeSlot: string;
  price: number;
  date: string;
  slotId?: string;
  courtId?: string;
  courtName?: string;
  courtSlotId?: string;
  startAt?: string;
  endAt?: string;
}

export interface SelectedInventory {
  inventoryId: string;
  inventoryName: string;
  timeSlot?: string;
  price: number;
  quantity: number;
  date?: string;
  courtId?: string;
  courtName?: string;
  courtSlotId?: string;
  startAt?: string;
  endAt?: string;
  courtSport?: 'PADEL' | 'TENNIS';
}

interface BookingState {
  eventName: string;
  setEventName: (name: string) => void;
  courtDiscountPerHour: number;
  setCourtDiscountPerHour: (amount: number) => void;
  selectedInHouse: InHouseChoice[];
  setSelectedInHouse: (selections: InHouseChoice[]) => void;
  selectedMembershipUserId: string | null;
  setSelectedMembershipUserId: (id: string | null) => void;
  useMembership: boolean;
  setUseMembership: (enabled: boolean) => void;
  recurringBooking: RecurringBookingRule | null;
  setRecurringBooking: (rule: RecurringBookingRule | null) => void;
  // Court bookings
  bookingItems: BookingItem[];
  selectedDate: Date;
  selectedCustomerId: string | null;
  selectedCustomerName?: string | null;
  selectedCustomerPhone?: string | null;
  walkInName?: string | null;
  walkInPhone?: string | null;
  bookingAdminNote?: string | null;

  // Add-ons
  selectedCoaches: SelectedCoach[];
  selectedBallboys: SelectedBallboy[];
  selectedInventories: SelectedInventory[];

  // Totals
  courtTotal: number;
  coachTotal: number;
  ballboyTotal: number;
  inventoryTotal: number;
  membershipDiscount: number; // Discount amount from membership sessions

  // Coach description for admin checkout
  coachDescription?: string | null;

  // Cart Sheet
  isCartOpen: boolean;

  // Actions
  setBookingItems: (items: BookingItem[]) => void;
  removeBookingItem: (courtId: string, timeSlot: string, date: string) => void;
  setSelectedDate: (date: Date) => void;
  setSelectedCustomerId: (customerId: string | null) => void;
  setSelectedCustomerDetails: (name: string | null, phone: string | null) => void;
  setWalkInCustomer: (name: string | null, phone: string | null) => void;
  setBookingAdminNote: (note: string | null) => void;
  addCoach: (coach: SelectedCoach) => void;
  updateCoachParticipants: (slotId: string, participants: number) => void;
  updateCoachSettlement: (slotId: string, isClubSettled: boolean) => void;
  removeCoach: (coachId: string, timeSlot: string, slotId?: string) => void;
  addBallboy: (ballboy: SelectedBallboy) => void;
  removeBallboy: (ballboyId: string, timeSlot: string, slotId?: string) => void;
  addInventory: (inventory: SelectedInventory) => void;
  removeInventory: (inventoryId: string, timeSlot?: string) => void;
  updateInventoryQuantity: (inventoryId: string, timeSlot: string, quantity: number) => void;
  clearAll: () => void;
  setMembershipDiscount: (discount: number) => void;
  getTotalAmount: () => number;
  setCartOpen: (open: boolean) => void;

  // Coach description actions
  setCoachDescription: (value: string | null) => void;
}

export const useBookingStore = create<BookingState>()(
  persist(
    (set, get) => ({
      eventName: '',
      setEventName: (eventName) => set({ eventName }),
      courtDiscountPerHour: 0,
      setCourtDiscountPerHour: (amount) => set({ courtDiscountPerHour: amount }),
      selectedMembershipUserId: null,
      setSelectedMembershipUserId: (id) => set({ selectedMembershipUserId: id }),
      useMembership: true,
      setUseMembership: (enabled) =>
        set((state) =>
          state.recurringBooking && !enabled
            ? {}
            : { useMembership: enabled, ...(!enabled ? { membershipDiscount: 0 } : {}) }
        ),
      recurringBooking: null,
      setRecurringBooking: (recurringBooking) =>
        set({
          recurringBooking,
          ...(recurringBooking ? { useMembership: true, selectedInHouse: [] } : {})
        }),
      bookingItems: [],
      selectedDate: new Date(),
      selectedCustomerId: null,
      selectedCustomerName: null,
      selectedCustomerPhone: null,
      walkInName: null,
      walkInPhone: null,
      bookingAdminNote: null,
      selectedInHouse: [],
      setSelectedInHouse: (selectedInHouse) => set({ selectedInHouse }),
      selectedCoaches: [],
      selectedBallboys: [],
      selectedInventories: [],
      courtTotal: 0,
      coachTotal: 0,
      ballboyTotal: 0,
      inventoryTotal: 0,
      membershipDiscount: 0,
      coachDescription: null,
      isCartOpen: false,

      // Actions
      setBookingItems: (items) => {
        const courtTotal = items.reduce((sum, item) => sum + getBookingItemBasePrice(item), 0);
        const validCourtSlotIds = new Set(items.map((item) => item.slotId));
        const selectedBallboys = get().selectedBallboys.filter(
          (ballboy) => !ballboy.courtSlotId || validCourtSlotIds.has(ballboy.courtSlotId)
        );
        const ballboyTotal = selectedBallboys.reduce((sum, ballboy) => sum + ballboy.price, 0);
        const rule = get().recurringBooking;
        const recurringBooking =
          rule && rule.sourceSlotIds.every((id) => validCourtSlotIds.has(id)) ? rule : null;
        set({
          bookingItems: items,
          selectedInHouse: get().selectedInHouse.filter((item) =>
            validCourtSlotIds.has(item.courtSlotId)
          ),
          selectedBallboys,
          courtTotal,
          ballboyTotal,
          recurringBooking
        });
      },

      removeBookingItem: (courtId, timeSlot, date) => {
        const state = get();
        const newItems = state.bookingItems.filter(
          (item) => !(item.courtId === courtId && item.timeSlot === timeSlot && item.date === date)
        );
        const courtTotal = newItems.reduce((sum, item) => sum + getBookingItemBasePrice(item), 0);
        const validCourtSlotIds = new Set(newItems.map((item) => item.slotId));
        const selectedBallboys = state.selectedBallboys.filter(
          (ballboy) => !ballboy.courtSlotId || validCourtSlotIds.has(ballboy.courtSlotId)
        );
        const ballboyTotal = selectedBallboys.reduce((sum, ballboy) => sum + ballboy.price, 0);
        const rule = state.recurringBooking;
        const recurringBooking =
          rule && rule.sourceSlotIds.every((id) => validCourtSlotIds.has(id)) ? rule : null;
        set({
          bookingItems: newItems,
          selectedInHouse: state.selectedInHouse.filter((item) =>
            validCourtSlotIds.has(item.courtSlotId)
          ),
          selectedBallboys,
          courtTotal,
          ballboyTotal,
          recurringBooking
        });
      },

      setSelectedDate: (date) => set({ selectedDate: date }),

      setSelectedCustomerId: (customerId) =>
        set((state) =>
          customerId && customerId === state.selectedCustomerId
            ? { selectedCustomerId: customerId }
            : {
                selectedCustomerId: customerId,
                courtDiscountPerHour: 0,
                selectedMembershipUserId: null,
                selectedInHouse: [],
                selectedCustomerName: null,
                selectedCustomerPhone: null,
                membershipDiscount: 0,
                useMembership: true,
                recurringBooking: null
              }
        ),

      setSelectedCustomerDetails: (name, phone) =>
        set({ selectedCustomerName: name, selectedCustomerPhone: phone }),

      setWalkInCustomer: (name, phone) => set({ walkInName: name, walkInPhone: phone }),
      setBookingAdminNote: (note) => set({ bookingAdminNote: note }),

      addCoach: (coach) => {
        const state = get();
        const exists = state.selectedCoaches.find((c) => {
          if (coach.slotId) {
            return c.slotId === coach.slotId;
          }

          return (
            c.coachId === coach.coachId && c.timeSlot === coach.timeSlot && c.date === coach.date
          );
        });

        if (!exists) {
          const newCoaches = [...state.selectedCoaches, coach];
          const coachTotal = coachSessionsTotal(newCoaches);
          set({ selectedCoaches: newCoaches, coachTotal });
        }
      },

      updateCoachSettlement: (slotId, isClubSettled) => {
        set((state) => {
          const selectedCoaches = state.selectedCoaches.map((coach) =>
            coach.slotId === slotId ? { ...coach, isClubSettled } : coach
          );
          return { selectedCoaches, coachTotal: coachSessionsTotal(selectedCoaches) };
        });
      },
      updateCoachParticipants: (slotId, participants) => {
        if (!Number.isInteger(participants) || participants < 1 || participants > 100) return;
        set((state) => {
          const selectedCoaches = state.selectedCoaches.map((coach) =>
            coach.slotId === slotId && coach.coachingGroupId ? { ...coach, participants } : coach
          );
          return { selectedCoaches, coachTotal: coachSessionsTotal(selectedCoaches) };
        });
      },

      removeCoach: (coachId, timeSlot, slotId) => {
        const state = get();
        const newCoaches = state.selectedCoaches.filter((c) => {
          if (slotId) {
            return c.slotId !== slotId;
          }

          return !(c.coachId === coachId && c.timeSlot === timeSlot);
        });
        const coachTotal = coachSessionsTotal(newCoaches);
        set({ selectedCoaches: newCoaches, coachTotal });
      },

      addBallboy: (ballboy) => {
        const state = get();
        const exists = state.selectedBallboys.find((b) => {
          if (ballboy.courtSlotId) {
            return b.courtSlotId === ballboy.courtSlotId;
          }

          if (ballboy.slotId) {
            return b.slotId === ballboy.slotId;
          }

          return (
            b.ballboyId === ballboy.ballboyId &&
            b.timeSlot === ballboy.timeSlot &&
            b.date === ballboy.date
          );
        });

        if (!exists) {
          const newBallboys = [...state.selectedBallboys, ballboy];
          const ballboyTotal = newBallboys.reduce((sum, b) => sum + b.price, 0);
          set({ selectedBallboys: newBallboys, ballboyTotal });
        }
      },

      removeBallboy: (ballboyId, timeSlot, slotId) => {
        const state = get();
        const newBallboys = state.selectedBallboys.filter((b) => {
          if (slotId) {
            return b.slotId !== slotId;
          }

          return !(b.ballboyId === ballboyId && b.timeSlot === timeSlot);
        });
        const ballboyTotal = newBallboys.reduce((sum, b) => sum + b.price, 0);
        set({ selectedBallboys: newBallboys, ballboyTotal });
      },

      addInventory: (inventory) => {
        const state = get();
        const keyTimeSlot = inventory.timeSlot ?? 'default';
        const existingIndex = state.selectedInventories.findIndex(
          (i) =>
            i.inventoryId === inventory.inventoryId && (i.timeSlot ?? 'default') === keyTimeSlot
        );

        let newInventories;
        if (existingIndex >= 0) {
          newInventories = [...state.selectedInventories];
          newInventories[existingIndex] = {
            ...newInventories[existingIndex],
            ...inventory,
            timeSlot: keyTimeSlot
          };
        } else {
          newInventories = [
            ...state.selectedInventories,
            {
              ...inventory,
              timeSlot: keyTimeSlot
            }
          ];
        }

        const inventoryTotal = newInventories.reduce((sum, i) => sum + i.price, 0);
        set({ selectedInventories: newInventories, inventoryTotal });
      },

      removeInventory: (inventoryId, timeSlot = 'default') => {
        const state = get();
        const newInventories = state.selectedInventories.filter(
          (i) => !(i.inventoryId === inventoryId && (i.timeSlot ?? 'default') === timeSlot)
        );
        const inventoryTotal = newInventories.reduce((sum, i) => sum + i.price, 0);
        set({ selectedInventories: newInventories, inventoryTotal });
      },

      updateInventoryQuantity: (inventoryId, timeSlot = 'default', quantity) => {
        const state = get();
        const newInventories = state.selectedInventories.map((i) => {
          if (
            i.inventoryId === inventoryId &&
            (i.timeSlot ?? 'default') === (timeSlot ?? 'default')
          ) {
            const unitPrice = i.quantity > 0 ? i.price / i.quantity : 0;
            return { ...i, quantity, price: unitPrice * quantity };
          }
          return i;
        });
        const inventoryTotal = newInventories.reduce((sum, i) => sum + i.price, 0);
        set({ selectedInventories: newInventories, inventoryTotal });
      },

      clearAll: () =>
        set({
          eventName: '',
          courtDiscountPerHour: 0,
          selectedMembershipUserId: null,
          useMembership: true,
          recurringBooking: null,
          bookingItems: [],
          selectedInHouse: [],
          selectedCoaches: [],
          selectedBallboys: [],
          selectedInventories: [],
          selectedCustomerId: null,
          selectedCustomerName: null,
          selectedCustomerPhone: null,
          walkInName: null,
          walkInPhone: null,
          bookingAdminNote: null,
          courtTotal: 0,
          coachTotal: 0,
          ballboyTotal: 0,
          inventoryTotal: 0,
          membershipDiscount: 0,
          coachDescription: null
        }),

      setMembershipDiscount: (discount) => set({ membershipDiscount: discount }),

      setCoachDescription: (value) => set({ coachDescription: value }),

      getTotalAmount: () => {
        const state = get();
        // Apply membership discount to court total only
        const discountedCourtTotal = Math.max(0, state.courtTotal - state.membershipDiscount);
        return discountedCourtTotal + state.coachTotal + state.ballboyTotal + state.inventoryTotal;
      },

      setCartOpen: (open) => set({ isCartOpen: open })
    }),
    {
      name: 'booking-storage',
      storage: typeof window !== 'undefined' ? createJSONStorage(() => sessionStorage) : undefined,
      partialize: (state) => ({
        eventName: state.eventName,
        selectedMembershipUserId: state.selectedMembershipUserId,
        courtDiscountPerHour: state.courtDiscountPerHour,
        useMembership: state.useMembership,
        recurringBooking: state.recurringBooking,
        bookingItems: state.bookingItems,
        selectedDate: state.selectedDate,
        selectedCustomerId: state.selectedCustomerId,
        selectedCustomerName: state.selectedCustomerName,
        selectedCustomerPhone: state.selectedCustomerPhone,
        walkInName: state.walkInName,
        walkInPhone: state.walkInPhone,
        bookingAdminNote: state.bookingAdminNote,
        selectedInHouse: state.selectedInHouse,
        selectedCoaches: state.selectedCoaches,
        selectedBallboys: state.selectedBallboys,
        selectedInventories: state.selectedInventories,
        courtTotal: state.courtTotal,
        coachTotal: state.coachTotal,
        ballboyTotal: state.ballboyTotal,
        inventoryTotal: state.inventoryTotal,
        membershipDiscount: state.membershipDiscount,
        coachDescription: state.coachDescription
      })
    }
  )
);
