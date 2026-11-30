import { expect, it, vi, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import MembershipPackageMultiChoice from './MembershipPackageMultiChoice';
afterEach(cleanup);
it('lets the user select both packages and shows the planned deductions', () => {
  const pack = {
    id: 'old',
    startDate: '2026-01-01',
    endDate: '2035-01-01',
    remainingSessions: 1,
    remainingDuration: 30,
    isExpired: false,
    isSuspended: false,
    membership: { id: 'a', name: 'Elite', price: 100 }
  };
  const fresh = {
    ...pack,
    id: 'new',
    remainingSessions: 4,
    membership: { ...pack.membership, name: 'After Hour' }
  };
  const change = vi.fn();
  const { rerender } = render(
    <MembershipPackageMultiChoice
      memberships={[pack, fresh]}
      selectedIds={['old']}
      onChange={change}
    />
  );
  fireEvent.click(screen.getByRole('checkbox', { name: 'Pakai paket After Hour' }));
  expect(change).toHaveBeenCalledWith(['old', 'new']);
  rerender(
    <MembershipPackageMultiChoice
      memberships={[pack, fresh]}
      selectedIds={['old', 'new']}
      usage={[
        { membershipUserId: 'old', sessions: 1 },
        { membershipUserId: 'new', sessions: 2 }
      ]}
      onChange={change}
    />
  );
  expect(
    screen.getAllByRole('checkbox').every((box) => box.getAttribute('data-state') === 'checked')
  ).toBe(true);
  expect(screen.getByText('1 sesi akan dipakai · sisa setelah booking 0 sesi')).toBeInTheDocument();
  expect(screen.getByText('2 sesi akan dipakai · sisa setelah booking 2 sesi')).toBeInTheDocument();
});
