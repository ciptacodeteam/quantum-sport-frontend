import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import MembershipPackageChoice from './MembershipPackageChoice';
const old = {
  id: 'old',
  startDate: '2026-01-01',
  endDate: '2027-05-28',
  remainingSessions: 4,
  remainingDuration: 30,
  isExpired: false,
  isSuspended: false,
  membership: { id: 'pack', name: 'Elite', price: 100, sport: 'PADEL' as const }
};
afterEach(cleanup);
it('lets the user choose another wallet with its balance and expiry visible', () => {
  HTMLElement.prototype.scrollIntoView = vi.fn();
  const change = vi.fn();
  render(
    <MembershipPackageChoice
      memberships={[
        old,
        {
          ...old,
          id: 'new',
          membership: { ...old.membership, name: 'After Hour' },
          remainingSessions: 96
        }
      ]}
      activeMembership={old}
      onChange={change}
    />
  );
  fireEvent.keyDown(screen.getByRole('combobox', { name: 'Pilih paket membership' }), {
    key: 'ArrowDown'
  });
  const option = screen.getByRole('option', { name: /After Hour · 96 sesi/ });
  fireEvent.click(option);
  expect(change).toHaveBeenCalledWith('new');
});
it('explains the automatic order for routines and offers no manual override', () => {
  render(
    <MembershipPackageChoice
      memberships={[old]}
      activeMembership={old}
      onChange={vi.fn()}
      recurring
    />
  );
  expect(screen.getByText(/paket lama terlebih dahulu/)).toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});
