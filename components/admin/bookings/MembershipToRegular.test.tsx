import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  allowed: false,
  post: vi.fn(),
  get: vi.fn().mockResolvedValue({ data: {} })
}));
vi.mock('@/hooks/useRoleAccess', () => ({ useIsSuperAdmin: () => mocks.allowed }));
vi.mock('@/lib/adminApi', () => ({ adminApi: { post: mocks.post, get: mocks.get } }));
vi.mock('@/components/ui/date-picker-input', () => ({ default: ({ onValueChange }: any) => <button type="button" onClick={() => onValueChange(new Date(2026, 11, 3))}>Pilih tanggal uji</button> }));
import MembershipToRegular from './MembershipToRegular';
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
function show() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MembershipToRegular bookingId="booking-1" eligible />
    </QueryClientProvider>
  );
}
it('hides correction from non-super-admin users', () => {
  mocks.allowed = false;
  show();
  expect(screen.queryByRole('button', { name: /ubah membership/i })).toBeNull();
});
it('requires confirmation and explains that the invoice stays unchanged', async () => {
  mocks.allowed = true;
  mocks.post.mockResolvedValue({ data: { data: { restoredSessions: 1 } } });
  show();
  fireEvent.click(screen.getByRole('button', { name: /ubah membership/i }));
  expect(screen.getByText(/Invoice awal tetap sama/)).toBeInTheDocument();
  expect(mocks.post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /konfirmasi koreksi/i }));
  await waitFor(() =>
    expect(mocks.post).toHaveBeenCalledWith('/bookings/booking-1/membership-to-regular')
  );
});

it('submits only the amount entered and converts WIB to UTC after correction', async () => {
  Element.prototype.scrollIntoView = vi.fn();
  mocks.allowed = true;
  mocks.get.mockImplementation(async (url: string) =>
    url.includes('payment-methods')
      ? { data: { data: [{ id: 'cash', name: 'Tunai', isActive: true, isOffline: true }] } }
      : { data: {} }
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MembershipToRegular bookingId="b" eligible corrected />
    </QueryClientProvider>
  );
  fireEvent.click(await screen.findByText('Catat pembayaran lapangan'));
  fireEvent.click(await screen.findByText('Pilih tanggal uji'));
  fireEvent.click(screen.getByRole('combobox', { name: /Metode pembayaran/ }));
  fireEvent.click(await screen.findByRole('option', { name: 'Tunai' }));
  fireEvent.change(screen.getByLabelText(/Nominal lapangan/), { target: { value: '150000' } });
  const time = screen.getByLabelText(/Jam diterima/) as HTMLInputElement;
  fireEvent.change(time, { target: { value: '1100' } });
  expect(time.value).toBe('11:00');
  fireEvent.change(time, { target: { value: '2560' } });
  expect(time.checkValidity()).toBe(false);
  fireEvent.change(time, { target: { value: '1100' } });
  fireEvent.click(screen.getByText('Simpan pembayaran'));
  await waitFor(() =>
    expect(mocks.post).toHaveBeenCalledWith('/bookings/b/correction-payment', {
      amount: 150000,
      paidAt: '2026-12-03T04:00:00.000Z',
      paymentMethodId: 'cash'
    })
  );
});
