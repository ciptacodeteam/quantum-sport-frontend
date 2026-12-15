import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ allowed: false, post: vi.fn() }));
vi.mock('@/hooks/useRoleAccess', () => ({ useIsSuperAdmin: () => mocks.allowed }));
vi.mock('@/lib/adminApi', () => ({ adminApi: { post: mocks.post } }));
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
  expect(screen.getByText(/Invoice dan revenue tidak berubah/)).toBeInTheDocument();
  expect(mocks.post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /konfirmasi koreksi/i }));
  await waitFor(() =>
    expect(mocks.post).toHaveBeenCalledWith('/bookings/booking-1/membership-to-regular')
  );
});
