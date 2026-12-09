import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { Dialog } from '@/components/ui/dialog';
import { BookingStatus } from '@/lib/constants';
import type { Booking } from '@/types/model';
import BookingStatusDialog from './BookingStatusDialog';

const mocks = vi.hoisted(() => ({ cancel: vi.fn() }));
vi.mock('@/api/admin/booking', () => ({ cancelBookingApi: mocks.cancel }));
vi.mock('@/hooks/useRoleAccess', () => ({ useHasRole: () => true }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it.each([BookingStatus.HOLD, BookingStatus.CONFIRMED])(
  'requires and submits the entered cancellation reason from management for %s bookings',
  async (status) => {
    const client = new QueryClient();
    const onCancelled = vi.fn();
    mocks.cancel.mockResolvedValue({ data: { status: 'CANCELLED' } });
    render(
      <QueryClientProvider client={client}>
        <Dialog open>
          <BookingStatusDialog
            booking={
              { id: 'booking-1', status, totalPrice: 150000, details: [] } as unknown as Booking
            }
            status={status}
            onApprove={vi.fn()}
            onCancelled={onCancelled}
          />
        </Dialog>
      </QueryClientProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Batalkan pemesanan' }));
    const confirm = screen.getByRole('button', { name: 'Ya, batalkan seluruh pemesanan' });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Alasan pembatalan/), { target: { value: '   ' } });
    expect(confirm).toBeDisabled();
    expect(mocks.cancel).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Alasan pembatalan/), {
      target: { value: '  Pelanggan berhalangan hadir  ' }
    });
    fireEvent.click(confirm);
    await waitFor(() =>
      expect(mocks.cancel).toHaveBeenCalledWith('booking-1', 'Pelanggan berhalangan hadir')
    );
    await waitFor(() => expect(onCancelled).toHaveBeenCalledOnce());
    client.clear();
  }
);
