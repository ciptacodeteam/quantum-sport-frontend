import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useBookingStore } from '@/stores/useBookingStore';
import { useBallboyCartStore } from '@/stores/useBallboyCartStore';
import { useBranchStore } from '@/stores/useBranchStore';
import CustomerCheckout from '@/components/checkout/CustomerCheckout';
const mocks = vi.hoisted(() => ({
  methods: [] as any[],
  membership: false,
  multi: false,
  mutate: vi.fn(),
  confirm: vi.fn().mockResolvedValue(true),
  user: { id: 'customer' },
  checkoutSuccess: null as null | ((data: any) => void),
  pending: false
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/components/headers/MainHeader', () => ({ default: () => null }));
vi.mock('@/components/checkout/CourtBallboyPicker', () => ({
  default: ({ sessions, onSave, onCancel }: any) => (
    <div>
      <button
        onClick={() =>
          onSave([
            {
              ballboyId: 'ballboy',
              ballboyName: 'Budi',
              slotId: 'linked-ballboy',
              courtSlotId: sessions[0].slotId,
              courtId: sessions[0].courtId,
              courtName: sessions[0].courtName,
              date: sessions[0].date,
              timeSlot: '08:00 - 09:00',
              startAt: sessions[0].startAt,
              endAt: sessions[0].endAt,
              courtSport: sessions[0].sport,
              price: 45000
            }
          ])
        }
      >
        Simpan add-ons
      </button>
      <button onClick={onCancel}>Batal add-ons</button>
    </div>
  )
}));

vi.mock('@/hooks/useMembershipDiscount', async () => {
  const { selectMembershipSlots } = await import('@/lib/membership-slot-selection');
  const { selectMultipleMembershipSlots } = await import('@/lib/multiple-membership-slots');
  return {
    useMembershipDiscount: (
      _id: string,
      items: any[],
      _data: any,
      _isUser: boolean,
      sport: any,
      _use: boolean,
      requested: string[] | null,
      _deferred: boolean,
      selectedIds: string[] | null
    ) => {
      const activeMembership = mocks.membership
        ? {
            id: 'membership-user',
            startDate: '2020-01-01',
            endDate: '2035-01-01',
            remainingSessions: 5,
            remainingDuration: 30,
            isExpired: false,
            isSuspended: false,
            membership: {
              id: 'pack',
              name: 'All Hour',
              price: 1000000,
              sessions: 10,
              sport,
              type: 'ALL_HOUR' as const
            }
          }
        : null;
      const memberships =
        mocks.multi && activeMembership
          ? [
              { ...activeMembership, remainingSessions: 1 },
              {
                ...activeMembership,
                id: 'second-wallet',
                remainingSessions: 2,
                membership: { ...activeMembership.membership, name: 'Second package' }
              }
            ]
          : activeMembership
            ? [activeMembership]
            : [];
      if (Array.isArray(selectedIds)) {
        const packs = memberships.filter((pack) => selectedIds.includes(pack.id));
        return {
          activeMembership: packs[0] ?? null,
          memberships,
          selectedMembershipUserIds: packs.map((pack) => pack.id),
          remainingSessions: packs.reduce((sum, pack) => sum + pack.remainingSessions, 0),
          ...selectMultipleMembershipSlots(items, packs, requested, sport)
        };
      }
      return {
        memberships,
        activeMembership,
        remainingSessions: activeMembership?.remainingSessions ?? 0,
        ...selectMembershipSlots(items, activeMembership, requested, sport)
      };
    }
  };
});
vi.mock('@/hooks/useXenditTokenization', () => ({
  useXenditCardCollection: () => ({ collectCard: vi.fn(), isLoading: false })
}));
vi.mock('@/components/ui/confirm-dialog', () => ({ useConfirm: () => mocks.confirm }));
vi.mock('@/components/forms/payment/SavedCardSelector', () => ({ default: () => null }));
vi.mock('@/components/forms/payment/CreditCardForm', () => ({ default: () => null }));
vi.mock('@/queries/profile', () => ({ profileQueryOptions: { queryKey: ['profile'] } }));
vi.mock('@/queries/paymentMethod', () => ({
  paymentMethodsQueryOptions: () => ({ queryKey: ['payment-methods'] })
}));
vi.mock('@/mutations/booking', () => ({
  checkoutMutationOptions: (options: { onSuccess: (data: any) => void }) => {
    mocks.checkoutSuccess = options.onSuccess;
    return {};
  },
  applyPromoMutationOptions: () => ({})
}));
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
  useQuery: (options: { queryKey: string[] }) => ({
    data: options.queryKey[0] === 'profile' ? mocks.user : mocks.methods,
    isPending: false
  }),
  useMutation: () => ({
    mutate: mocks.mutate,
    mutateAsync: vi.fn(),
    reset: vi.fn(),
    isPending: mocks.pending
  })
}));
import CheckoutPage from './page';
afterEach(() => {
  cleanup();
  mocks.pending = false;
  mocks.membership = false;
  mocks.multi = false;
  mocks.methods = [];
  mocks.mutate.mockClear();
  useBookingStore.getState().clearAll();
  useBallboyCartStore.getState().clear();
});
it('ignores a legacy equipment-only cart and hides add-on ordering', () => {
  useBookingStore.getState().clearAll();
  useBookingStore.getState().addInventory({
    inventoryId: 'balls',
    inventoryName: 'Tennis Balls',
    quantity: 2,
    price: 50000,
    timeSlot: 'default'
  });
  renderCheckout();
  expect(screen.getByText('Belum ada pesanan')).toBeInTheDocument();
  expect(screen.queryByText('Tennis Balls')).toBeNull();
  expect(screen.queryByText('Tambah Add-Ons')).toBeNull();
});

it('shows payment loading after checkout even when the cart is cleared before navigation', () => {
  addMembershipCourt();
  renderCheckout();
  act(() => mocks.checkoutSuccess?.({ data: { invoiceNumber: 'INV-TEST' } }));
  expect(screen.getByText('Menyiapkan pesanan')).toBeInTheDocument();
  expect(screen.queryByText('Belum ada pesanan')).toBeNull();
});
it('shows a processing indicator while the checkout request is pending', () => {
  mocks.pending = true;
  addMembershipCourt();
  renderCheckout();
  expect(screen.getByText('Mengonfirmasi pesanan')).toBeInTheDocument();
});

function renderCheckout() {
  const view = render(<CheckoutPage />);
  const choice = screen.queryByRole('checkbox', { name: 'Pakai paket All Hour' });
  if (mocks.membership && choice) fireEvent.click(choice);
  return view;
}
function addMembershipCourt() {
  mocks.membership = true;
  useBookingStore.getState().setBookingItems([
    {
      slotId: 'court-slot',
      courtId: 'court',
      courtName: 'Court 1',
      timeSlot: '08:00',
      endTime: '09:00',
      date: '2030-10-23',
      startAt: '2030-10-23T08:00:00Z',
      endAt: '2030-10-23T09:00:00Z',
      price: 200000
    }
  ]);
}
it('confirms membership-covered bookings without a selected payment method', async () => {
  addMembershipCourt();
  renderCheckout();
  expect(screen.queryByText('Pilih Metode Pembayaran')).toBeNull();
  expect(screen.queryByText('Kode Promo')).toBeNull();
  const button = screen.getAllByRole('button', { name: 'Konfirmasi booking' })[0];
  expect(button).toBeEnabled();
  fireEvent.click(button);
  await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
  expect(mocks.mutate.mock.calls[0][0]).toMatchObject({
    courtSlots: ['court-slot'],
    useMembership: true
  });
  expect(mocks.mutate.mock.calls[0][0]).not.toHaveProperty('paymentMethodId');
});
it('ignores legacy add-ons when confirming a membership-covered court', async () => {
  addMembershipCourt();
  useBookingStore.getState().addInventory({
    inventoryId: 'towel',
    inventoryName: 'Towel',
    quantity: 1,
    price: 20000,
    timeSlot: 'default'
  });
  renderCheckout();
  expect(screen.queryByText('Towel')).toBeNull();
  expect(screen.queryByText('Pilih Metode Pembayaran')).toBeNull();
  expect(screen.queryByText('Subtotal add-ons')).toBeNull();
  fireEvent.click(screen.getAllByRole('button', { name: 'Konfirmasi booking' })[0]);
  await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
  const payload = mocks.mutate.mock.calls[0][0];
  expect(payload.courtSlots).toEqual(['court-slot']);
  for (const key of ['inventories', 'coachSlots', 'ballboySlots'])
    expect(payload).not.toHaveProperty(key);
});
it('does not require a stored card for a zero-rupiah membership booking', async () => {
  addMembershipCourt();
  mocks.methods = [{ id: 'card', name: 'Kartu', channel: 'CARDS', fees: 5000, percentage: '2' }];
  renderCheckout();
  await waitFor(() =>
    expect(screen.getAllByRole('button', { name: 'Konfirmasi booking' })[0]).toBeEnabled()
  );
  fireEvent.click(screen.getAllByRole('button', { name: 'Konfirmasi booking' })[0]);
  await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
  expect(mocks.mutate.mock.calls[0][0]).not.toHaveProperty('cardPayment');
  expect(screen.queryByText('Ganti Metode')).toBeNull();
});

it('lets customers pay cash for one hour while using membership for the other hours', async () => {
  addMembershipCourt();
  const first = useBookingStore.getState().bookingItems[0];
  useBookingStore.getState().setBookingItems(
    [8, 9, 10].map((hour, index) => ({
      ...first,
      slotId: `court-slot-${index}`,
      timeSlot: `${String(hour).padStart(2, '0')}:00`,
      endTime: `${String(hour + 1).padStart(2, '0')}:00`,
      startAt: `2030-10-23T${String(hour).padStart(2, '0')}:00:00+07:00`,
      endAt: `2030-10-23T${String(hour + 1).padStart(2, '0')}:00:00+07:00`
    }))
  );
  mocks.methods = [{ id: 'qris', name: 'QRIS', channel: 'QRIS', fees: 1000, percentage: '0' }];
  renderCheckout();
  const toggles = screen.getAllByRole('checkbox', { name: /Pakai membership untuk/ });
  expect(toggles).toHaveLength(3);
  toggles.forEach((toggle) => expect(toggle).toBeChecked());
  fireEvent.click(toggles[1]);
  expect(toggles[0]).toBeChecked();
  expect(toggles[1]).not.toBeChecked();
  expect(toggles[2]).toBeChecked();
  expect(screen.getByText('Potongan Value Pack (2 jam)')).toBeInTheDocument();
  expect(screen.getAllByText('Rp201.110').length).toBeGreaterThan(0);
  fireEvent.click(screen.getAllByRole('button', { name: /Bayar Sekarang/i })[0]);
  await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
  expect(mocks.mutate.mock.calls[0][0]).toMatchObject({
    courtSlots: ['court-slot-0', 'court-slot-1', 'court-slot-2'],
    membershipCourtSlotIds: ['court-slot-0', 'court-slot-2'],
    membershipUserId: 'membership-user',
    useMembership: true,
    paymentMethodId: 'qris'
  });
});

it('selects all membership hours again using Pilih semua', async () => {
  addMembershipCourt();
  mocks.methods = [{ id: 'qris', name: 'QRIS', channel: 'QRIS', fees: 1000, percentage: '0' }];
  renderCheckout();
  const toggle = screen.getByRole('checkbox', { name: /Pakai membership untuk/ });
  fireEvent.click(toggle);
  expect(screen.queryAllByRole('button', { name: 'Konfirmasi booking' })).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: 'Pilih semua' }));
  expect(toggle).toBeChecked();
  expect(screen.queryByText('Termasuk membership')).toBeNull();
  fireEvent.click(screen.getAllByRole('button', { name: 'Konfirmasi booking' })[0]);
  await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
  expect(mocks.mutate.mock.calls[0][0]).toMatchObject({ membershipCourtSlotIds: ['court-slot'] });
  expect(mocks.mutate.mock.calls[0][0]).not.toHaveProperty('paymentMethodId');
});

it('shows an unavailable membership choice without hiding cash booking', () => {
  addMembershipCourt();
  mocks.membership = false;
  renderCheckout();
  expect(screen.getByRole('checkbox', { name: /Pakai membership untuk/ })).toBeDisabled();
  expect(screen.getByText('Pilih paket untuk memakai kuota')).toBeInTheDocument();
});

it('clears all membership checks with Batalkan pilihan and can select them again', () => {
  addMembershipCourt();
  const first = useBookingStore.getState().bookingItems[0];
  useBookingStore
    .getState()
    .setBookingItems([
      first,
      { ...first, slotId: 'second-slot', timeSlot: '09:00', endTime: '10:00' }
    ]);
  renderCheckout();
  fireEvent.click(screen.getByRole('button', { name: 'Batalkan pilihan' }));
  screen
    .getAllByRole('checkbox', { name: /Pakai membership untuk/ })
    .forEach((checkbox) => expect(checkbox).not.toBeChecked());
  expect(screen.queryByText('Potongan Value Pack (2 jam)')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Pilih semua' }));
  screen
    .getAllByRole('checkbox', { name: /Pakai membership untuk/ })
    .forEach((checkbox) => expect(checkbox).toBeChecked());
  expect(screen.getByText('Potongan Value Pack (2 jam)')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Batalkan pilihan' })).toBeEnabled();
});

it('shows a lower regular rate comparison without changing the customer membership selection', () => {
  addMembershipCourt();
  const first = useBookingStore.getState().bookingItems[0];
  useBookingStore.getState().setBookingItems([{ ...first, price: 50000 }]);
  renderCheckout();
  expect(screen.getByText('Harga reguler lebih rendah')).toBeInTheDocument();
  expect(screen.getByText('Rp50.000/jam')).toBeInTheDocument();
  expect(screen.getByText('Rp100.000/jam')).toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: /Pakai membership untuk/ })).toBeChecked();
});

it('does not suggest a cheaper regular rate when membership is cheaper', () => {
  addMembershipCourt();
  renderCheckout();
  expect(screen.queryByText('Harga reguler lebih rendah')).toBeNull();
});

function addBallboyOrder() {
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
      startAt: '2030-10-23 08:00:00',
      endAt: '2030-10-23 09:00:00',
      price: 45000,
      courtSport: 'TENNIS'
    }
  ]);
  mocks.methods = [{ id: 'qris', name: 'QRIS', channel: 'QRIS', fees: 1000, percentage: '0' }];
}
it('checks out standalone ballboy slots without court items or membership usage', async () => {
  addMembershipCourt();
  addBallboyOrder();
  render(<CustomerCheckout ballboyOnly />);
  expect(screen.getByRole('region', { name: 'Detail pesanan ballboy' })).toHaveTextContent('Budi');
  expect(screen.queryByText('Court 1')).toBeNull();
  expect(screen.queryByText(/Potongan Value Pack/)).toBeNull();
  expect(screen.getAllByText('Rp46.110').length).toBeGreaterThan(0);
  fireEvent.click(screen.getAllByRole('button', { name: 'Bayar Sekarang' })[0]);
  await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
  const payload = mocks.mutate.mock.calls[0][0];
  expect(payload).toMatchObject({
    ballboySlots: ['ballboy-slot'],
    useMembership: false,
    paymentMethodId: 'qris'
  });
  expect(payload).not.toHaveProperty('courtSlots');
  expect(payload).not.toHaveProperty('coachSlots');
  act(() => mocks.checkoutSuccess?.({ data: { invoiceNumber: 'INV-BALLBOY' } }));
  expect(useBallboyCartStore.getState().items).toEqual([]);
  expect(useBookingStore.getState().bookingItems).toHaveLength(1);
});
it('does not show a ballboy cart from a different branch', () => {
  addBallboyOrder();
  useBallboyCartStore.setState({ branchId: 'other-branch' });
  render(<CustomerCheckout ballboyOnly />);
  expect(screen.getByText('Belum ada pesanan')).toBeInTheDocument();
  expect(screen.queryByText('Budi')).toBeNull();
});
it('blocks payment for expired ballboy hours', () => {
  addBallboyOrder();
  useBallboyCartStore.setState({
    items: useBallboyCartStore
      .getState()
      .items.map((item) => ({ ...item, startAt: '2020-01-01 08:00:00' }))
  });
  render(<CustomerCheckout ballboyOnly />);
  expect(screen.getByRole('alert')).toHaveTextContent('sudah lewat');
  screen
    .getAllByRole('button', { name: 'Bayar Sekarang' })
    .forEach((button) => expect(button).toBeDisabled());
});

function addTennisCourt(membership = false) {
  addMembershipCourt();
  mocks.membership = membership;
  useBranchStore.setState({
    branch: { id: 'cemara', name: 'Cemara', address: '', isActive: true }
  });
  useBookingStore
    .getState()
    .setBookingItems(
      useBookingStore.getState().bookingItems.map((item) => ({ ...item, sport: 'TENNIS' }))
    );
  mocks.methods = [{ id: 'qris', name: 'QRIS', channel: 'QRIS', fees: 1000, percentage: '0' }];
}
it.each(['PADEL', 'TENNIS'] as const)(
  'adds ballboy and pays courts and add-ons in one %s checkout',
  async (sport) => {
    addTennisCourt();
    useBookingStore
      .getState()
      .setBookingItems(useBookingStore.getState().bookingItems.map((item) => ({ ...item, sport })));
    renderCheckout();
    const button = screen.getByRole('button', { name: 'Tambah Add-ons' });
    expect(button).toHaveClass('border-dotted', 'bg-transparent');
    fireEvent.click(button);
    fireEvent.click(screen.getByRole('button', { name: 'Simpan add-ons' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('region', { name: 'Add-ons lapangan' })).toHaveTextContent(
      'Ballboy · Budi'
    );
    expect(screen.getAllByText('Rp246.110').length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole('button', { name: 'Bayar Sekarang' })[0]);
    await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
    expect(mocks.mutate.mock.calls[0][0]).toMatchObject({
      courtSlots: ['court-slot'],
      ballboySlots: [{ slotId: 'linked-ballboy', courtSlotId: 'court-slot' }],
      paymentMethodId: 'qris',
      useMembership: false
    });
  }
);
it.each(['PADEL', 'TENNIS'] as const)(
  'charges the ballboy while the %s court is paid with Value Pack',
  async (sport) => {
    addTennisCourt(true);
    useBookingStore
      .getState()
      .setBookingItems(useBookingStore.getState().bookingItems.map((item) => ({ ...item, sport })));
    renderCheckout();
    expect(screen.getAllByRole('button', { name: 'Konfirmasi booking' }).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Add-ons' }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan add-ons' }));
    expect(screen.getAllByText('Rp46.110').length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole('button', { name: 'Bayar Sekarang' })[0]);
    await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
    expect(mocks.mutate.mock.calls[0][0]).toMatchObject({
      courtSlots: ['court-slot'],
      ballboySlots: [{ slotId: 'linked-ballboy', courtSlotId: 'court-slot' }],
      useMembership: true,
      paymentMethodId: 'qris'
    });
    fireEvent.click(screen.getByRole('button', { name: /Hapus ballboy Budi/ }));
    expect(useBallboyCartStore.getState().courtItems).toEqual([]);
    expect(screen.getAllByRole('button', { name: 'Konfirmasi booking' }).length).toBeGreaterThan(0);
  }
);
it('cancels add-on selection without changing the court order', () => {
  addTennisCourt();
  renderCheckout();
  fireEvent.click(screen.getByRole('button', { name: 'Tambah Add-ons' }));
  fireEvent.click(screen.getByRole('button', { name: 'Batal add-ons' }));
  expect(useBallboyCartStore.getState().courtItems).toEqual([]);
  expect(screen.getAllByText('Rp201.110').length).toBeGreaterThan(0);
});

it('submits both checked wallet IDs and previews both deductions for a combined user checkout', async () => {
  addMembershipCourt();
  mocks.multi = true;
  const item = useBookingStore.getState().bookingItems[0]!;
  useBookingStore
    .getState()
    .setBookingItems([
      { ...item, timeSlot: '08:00 - 11:00', endTime: '11:00', endAt: '2030-10-23T11:00:00Z' }
    ]);
  renderCheckout();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Pakai paket Second package' }));
  expect(screen.getByText('1 sesi akan dipakai · sisa setelah booking 0 sesi')).toBeInTheDocument();
  expect(screen.getByText('2 sesi akan dipakai · sisa setelah booking 0 sesi')).toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button', { name: 'Konfirmasi booking' })[0]!);
  await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
  expect(mocks.mutate.mock.calls[0][0]).toMatchObject({
    membershipUserIds: ['membership-user', 'second-wallet'],
    membershipCourtSlotIds: ['court-slot'],
    useMembership: true
  });
  expect(mocks.mutate.mock.calls[0][0]).not.toHaveProperty('membershipUserId');
});

it('keeps every package unchecked for an ordinary customer and submits regular payment until the user opts in', async () => {
  addMembershipCourt();
  mocks.methods = [{ id: 'qris', name: 'QRIS', channel: 'QRIS', fees: 1000, percentage: '0' }];
  render(<CheckoutPage />);
  expect(screen.getByRole('checkbox', { name: 'Pakai paket All Hour' })).not.toBeChecked();
  expect(screen.getByRole('checkbox', { name: /Pakai membership untuk/ })).not.toBeChecked();
  expect(screen.queryByText(/Potongan Value Pack/)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Ulangi mingguan' })).toBeNull();
  fireEvent.click(screen.getAllByRole('button', { name: /Bayar Sekarang/i })[0]!);
  await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
  expect(mocks.mutate.mock.calls[0][0]).toMatchObject({
    useMembership: false,
    membershipCourtSlotIds: [],
    paymentMethodId: 'qris'
  });
  expect(mocks.mutate.mock.calls[0][0]).not.toHaveProperty('membershipUserId');
  expect(mocks.mutate.mock.calls[0][0]).not.toHaveProperty('membershipUserIds');
  expect(mocks.mutate.mock.calls[0][0]).not.toHaveProperty('recurringBooking');
});
it('requires a fresh explicit package choice even if the shared cart still contains an admin recurring rule', () => {
  addMembershipCourt();
  useBookingStore
    .getState()
    .setRecurringBooking({
      mode: 'ROLLING',
      weekdays: [1],
      startDate: '2030-10-23',
      previewThrough: '2030-11-23',
      sourceSlotIds: ['court-slot']
    });
  render(<CheckoutPage />);
  expect(screen.getByRole('checkbox', { name: 'Pakai paket All Hour' })).not.toBeChecked();
  expect(screen.queryByRole('button', { name: 'Ulangi mingguan' })).toBeNull();
  expect(screen.queryByText(/Potongan Value Pack/)).toBeNull();
});
