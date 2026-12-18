import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useBookingStore } from '@/stores/useBookingStore';
import { useBallboyCartStore } from '@/stores/useBallboyCartStore';
import { useBranchStore } from '@/stores/useBranchStore';
import CartSheet from './CartSheet';
import { getCheckoutSelections } from '@/lib/checkout-selections';
const mocks = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }));
afterEach(() => {
  cleanup();
  useBallboyCartStore.getState().clear();
  useBookingStore.getState().clearAll();
  useBookingStore.getState().setCartOpen(false);
  vi.clearAllMocks();
});
function addLegacyEquipment() {
  useBookingStore.getState().addInventory({
    inventoryId: 'balls',
    inventoryName: 'Tennis Balls',
    quantity: 2,
    price: 50000,
    timeSlot: 'default'
  });
}
it('does not offer equipment-only checkout from a legacy cart', () => {
  addLegacyEquipment();
  render(<CartSheet />);
  fireEvent.click(screen.getByRole('button', { name: 'Buka keranjang booking' }));
  expect(screen.queryByText('Tennis Balls')).toBeNull();
  expect(screen.getByRole('button', { name: /Checkout/ })).toBeDisabled();
});
it('checks out courts without including legacy equipment in the subtotal', () => {
  addLegacyEquipment();
  useBookingStore.getState().setBookingItems([
    {
      courtId: 'court',
      courtName: 'Padel 1',
      slotId: 'slot',
      date: '2030-10-23',
      timeSlot: '08:00',
      endTime: '09:00',
      price: 200000
    }
  ]);
  render(<CartSheet />);
  fireEvent.click(screen.getByRole('button', { name: 'Buka keranjang booking' }));
  expect(screen.getByText('Padel 1')).toBeInTheDocument();
  expect(screen.queryByText('Tennis Balls')).toBeNull();
  expect(screen.queryByText('Rp250.000')).toBeNull();
  const checkout = screen.getByRole('button', { name: /Checkout/ });
  expect(checkout).toBeEnabled();
  fireEvent.click(checkout);
  expect(mocks.push).toHaveBeenCalledWith('/checkout');
  expect(useBookingStore.getState().selectedInventories).toHaveLength(1);
});

it('shows standalone ballboy services and offers their separate checkout', () => {
  useBranchStore.setState({
    branch: { id: 'cemara', name: 'Cemara', address: '', isActive: true }
  });
  useBallboyCartStore.getState().setItems('cemara', [
    {
      ballboyId: 'ballboy',
      ballboyName: 'Budi',
      slotId: 'ballboy-slot',
      date: '2030-10-23',
      timeSlot: '08:00 - 09:00',
      price: 45000
    }
  ]);
  render(<CartSheet />);
  fireEvent.click(screen.getByRole('button', { name: 'Buka keranjang booking' }));
  expect(screen.getByRole('region', { name: 'Keranjang ballboy' })).toHaveTextContent('Budi');
  fireEvent.click(screen.getByRole('button', { name: /Checkout ballboy/ }));
  expect(mocks.push).toHaveBeenCalledWith('/add-ons/checkout');
});

it('links a previously selected ballboy to a matching court for one checkout', async () => {
  useBranchStore.setState({
    branch: { id: 'cemara', name: 'Cemara', address: '', isActive: true }
  });
  useBallboyCartStore.getState().setItems('cemara', [
    {
      ballboyId: 'ballboy',
      ballboyName: 'Budi',
      slotId: 'ballboy-slot',
      date: '2030-10-23',
      timeSlot: '08:00 - 09:00',
      startAt: '2030-10-23T08:00:00',
      endAt: '2030-10-23T09:00:00',
      price: 45000
    }
  ]);
  useBookingStore.getState().setBookingItems([
    {
      courtId: 'court',
      courtName: 'Padel 1',
      slotId: 'court-slot',
      sport: 'PADEL',
      date: '2030-10-23',
      timeSlot: '08:00',
      endTime: '09:00',
      price: 200000
    }
  ]);
  render(<CartSheet />);
  fireEvent.click(screen.getByRole('button', { name: 'Buka keranjang booking' }));
  expect(await screen.findByRole('region', { name: 'Ballboy untuk lapangan' })).toHaveTextContent(
    'Budi'
  );
  expect(screen.getByText('Rp245.000')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Checkout ballboy/ })).toBeNull();
  expect(useBallboyCartStore.getState().courtItems[0]).toMatchObject({
    slotId: 'ballboy-slot',
    courtSlotId: 'court-slot'
  });
  expect(
    getCheckoutSelections({
      bookingItems: useBookingStore.getState().bookingItems,
      selectedCoaches: [],
      selectedInventories: [],
      selectedBallboys: useBallboyCartStore.getState().courtItems
    })
  ).toMatchObject({
    courtSlots: ['court-slot'],
    ballboySlots: [{ slotId: 'ballboy-slot', courtSlotId: 'court-slot' }]
  });
  fireEvent.click(screen.getByRole('button', { name: /Checkout/ }));
  expect(mocks.push).toHaveBeenCalledWith('/checkout');
});

it('keeps a ballboy separate when multiple courts match the same hour', () => {
  useBranchStore.setState({
    branch: { id: 'cemara', name: 'Cemara', address: '', isActive: true }
  });
  useBallboyCartStore.getState().setItems('cemara', [
    {
      ballboyId: 'ballboy',
      ballboyName: 'Budi',
      slotId: 'ballboy-slot',
      date: '2030-10-23',
      timeSlot: '08:00 - 09:00',
      startAt: '2030-10-23T08:00:00',
      endAt: '2030-10-23T09:00:00',
      price: 45000
    }
  ]);
  const court = {
    courtId: 'court',
    courtName: 'Padel 1',
    slotId: 'court-slot',
    sport: 'PADEL' as const,
    date: '2030-10-23',
    timeSlot: '08:00',
    endTime: '09:00',
    price: 200000
  };
  useBookingStore
    .getState()
    .setBookingItems([court, { ...court, courtId: 'court2', slotId: 'court-slot2' }]);
  render(<CartSheet />);
  fireEvent.click(screen.getByRole('button', { name: 'Buka keranjang booking' }));
  expect(screen.getByText(/belum cocok dengan satu jadwal lapangan/)).toBeInTheDocument();
  expect(useBallboyCartStore.getState().items).toHaveLength(1);
  expect(useBallboyCartStore.getState().courtItems).toHaveLength(0);
});
