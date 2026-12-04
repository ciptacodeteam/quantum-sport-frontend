import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import RecurringBookingRules from './RecurringBookingRules';
const mocks = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), role: 'ADMIN' }));
vi.mock('@/lib/adminApi', () => ({ adminApi: { get: mocks.get, put: mocks.put } }));
vi.mock('@/hooks/useRoleAccess', () => ({
  useHasRole: (roles: string[]) => roles.includes(mocks.role)
}));
const rule = {
  id: 'rule',
  isActive: false,
  stoppedAt: null,
  startDate: '2026-12-01',
  endDate: '2099-01-01',
  weekdays: [1],
  templates: [{ courtName: 'Court A', time: '19:00' }],
  user: { name: 'Budi', phone: '081' },
  occurrences: []
};
const clients: QueryClient[] = [];
function mount(value = rule) {
  mocks.get.mockResolvedValue({ data: { data: [value] } });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  });
  clients.push(client);
  render(
    <QueryClientProvider client={client}>
      <RecurringBookingRules />
    </QueryClientProvider>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Kelola booking rutin' }));
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.role = 'ADMIN';
  mocks.put.mockResolvedValue({});
});
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
});
it('confirms cancellation of future bookings even for fully-generated finite rules', async () => {
  mount();
  fireEvent.click(await screen.findByRole('button', { name: 'Hentikan perpanjangan' }));
  expect(mocks.put).not.toHaveBeenCalled();
  expect(screen.getByText(/Hentikan rutin dan batalkan booking/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Jeda rutin' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Lanjutkan rutin' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Ya, hentikan dan lepas slot' }));
  await waitFor(() => expect(mocks.put).toHaveBeenCalledWith('/bookings/recurring/rule/stop'));
});
it('keeps the confirmation open when stopping fails', async () => {
  mocks.put.mockRejectedValue(new Error('Gagal'));
  mount();
  fireEvent.click(await screen.findByRole('button', { name: 'Hentikan perpanjangan' }));
  fireEvent.click(screen.getByRole('button', { name: 'Ya, hentikan dan lepas slot' }));
  await waitFor(() => expect(mocks.put).toHaveBeenCalledOnce());
  expect(screen.getByRole('button', { name: 'Ya, hentikan dan lepas slot' })).toBeInTheDocument();
});
it('does not stop when the admin cancels the confirmation', async () => {
  mount();
  fireEvent.click(await screen.findByRole('button', { name: 'Hentikan perpanjangan' }));
  fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
  expect(mocks.put).not.toHaveBeenCalled();
  expect(
    screen.queryByRole('button', { name: 'Ya, hentikan dan lepas slot' })
  ).not.toBeInTheDocument();
});
it('hides stopping from cashiers', async () => {
  mocks.role = 'CASHIER';
  mount();
  await screen.findByText('Budi');
  expect(screen.queryByRole('button', { name: 'Hentikan perpanjangan' })).not.toBeInTheDocument();
});
