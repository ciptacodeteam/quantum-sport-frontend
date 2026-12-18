import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import ActivityPageTracker from './ActivityPageTracker';
const mocks = vi.hoisted(() => ({
  post: vi.fn().mockResolvedValue({}),
  adminPost: vi.fn().mockResolvedValue({})
}));
vi.mock('next/navigation', () => ({ usePathname: () => '/booking' }));
vi.mock('@/lib/api', () => ({ api: { post: mocks.post } }));
vi.mock('@/lib/adminApi', () => ({ adminApi: { post: mocks.adminPost } }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it('records page views and button clicks without collecting form input', async () => {
  render(
    <>
      <ActivityPageTracker />
      <input aria-label="password" defaultValue="secret" />
      <button>Tambah ke keranjang</button>
    </>
  );
  await waitFor(() =>
    expect(mocks.post).toHaveBeenCalledWith('/activity-events', { path: '/booking' })
  );
  fireEvent.click(screen.getByRole('button', { name: 'Tambah ke keranjang' }));
  expect(mocks.post).toHaveBeenCalledWith('/activity-events', {
    path: '/booking',
    event: 'CLICK',
    target: 'Tambah ke keranjang'
  });
  expect(JSON.stringify(mocks.post.mock.calls)).not.toContain('secret');
});
