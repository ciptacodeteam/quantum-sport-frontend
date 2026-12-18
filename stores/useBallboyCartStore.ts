'use client';

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { SelectedBallboy } from './useBookingStore';
import type { BookingItem } from './useBookingStore';
import { ballboyMatchesCourt } from '@/lib/ballboy-booking';

type BallboyCart = {
  branchId: string | null;
  items: SelectedBallboy[];
  courtBranchId: string | null;
  courtItems: SelectedBallboy[];
  setCourtItems: (branchId: string, items: SelectedBallboy[]) => void;
  clearCourtItems: () => void;
  clearStandaloneItems: () => void;
  setItems: (branchId: string, items: SelectedBallboy[]) => void;
  removeItem: (slotId: string) => void;
  clear: () => void;
  linkMatchingCourts: (branchId: string, courts: BookingItem[]) => void;
};

// Public ballboy choices stay separate from admin selections and from standalone orders.
export const useBallboyCartStore = create<BallboyCart>()(
  persist(
    (set) => ({
      courtBranchId: null,
      courtItems: [],
      setCourtItems: (courtBranchId, courtItems) => set({ courtBranchId, courtItems }),
      clearCourtItems: () => set({ courtBranchId: null, courtItems: [] }),
      clearStandaloneItems: () => set({ branchId: null, items: [] }),
      branchId: null,
      items: [],
      setItems: (branchId, items) => set({ branchId, items }),
      linkMatchingCourts: (branchId, courts) =>
        set((state) => {
          if (
            state.branchId !== branchId ||
            !state.items.length ||
            !courts.length ||
            (state.courtBranchId && state.courtBranchId !== branchId && state.courtItems.length)
          )
            return state;
          const linked = state.courtBranchId === branchId ? [...state.courtItems] : [];
          const remaining: SelectedBallboy[] = [];
          for (const item of state.items) {
            const matches = courts.filter((court) =>
              ballboyMatchesCourt({ ...item, courtSlotId: court.slotId }, court)
            );
            const court = matches.length === 1 ? matches[0] : undefined;
            if (
              !court ||
              linked.some(
                (entry) => entry.courtSlotId === court.slotId || entry.slotId === item.slotId
              )
            ) {
              remaining.push(item);
              continue;
            }
            linked.push({
              ...item,
              courtSlotId: court.slotId,
              courtId: court.courtId,
              courtName: court.courtName,
              courtSport: court.sport
            });
          }
          if (remaining.length === state.items.length) return state;
          return {
            items: remaining,
            branchId: remaining.length ? branchId : null,
            courtBranchId: branchId,
            courtItems: linked
          };
        }),
      removeItem: (slotId) =>
        set((state) => ({ items: state.items.filter((item) => item.slotId !== slotId) })),
      clear: () => set({ branchId: null, items: [], courtBranchId: null, courtItems: [] })
    }),
    { name: 'black-padel-ballboy-cart', storage: createJSONStorage(() => localStorage) }
  )
);
