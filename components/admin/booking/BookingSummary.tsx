'use client';

import { pricedCoaches } from '@/lib/coach-session-pricing';
import { groupCourtBookingRanges } from '@/lib/court-booking-ranges';
import { useState, useEffect, useId } from 'react';
import dayjs from 'dayjs';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from '@/components/ui/command';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  adminCustomerSearchQueryOptions,
  type CustomerSearchResult
} from '@/queries/admin/customer';
import MembershipPackageChoice from '@/components/booking/MembershipPackageChoice';
import { useBookingStore } from '@/stores/useBookingStore';
import { useMembershipDiscount } from '@/hooks/useMembershipDiscount';
import { useTariffPeriods } from '@/hooks/useTariffPeriods';
import { calculateAdminCoachingDiscount } from '@/lib/admin-coaching-discount';
import { cn } from '@/lib/utils';
import type {
  BookingItem,
  SelectedBallboy,
  SelectedCoach,
  SelectedInventory
} from '@/stores/useBookingStore';
import { IconChevronDown, IconX } from '@tabler/icons-react';

/**
 * Props for the BookingSummary component
 */
export interface BookingSummaryProps {
  hourlyDiscount?: number;
  hourlyDiscountEnabled?: boolean;
  managementCourtPrices?: Record<string, number>;
  managementCoverage?: number;
  inHouseCoverage?: number;
  inHouseCourtPrices?: Record<string, number>;
  inHouseExtras?: number;
  inHouseSingleTotal?: number;
  inHousePricingPending?: boolean;
  /** Array of booking items (court bookings) */
  bookingItems: BookingItem[];

  /** Customer selection - ID of selected customer */
  selectedCustomerId: string | null;
  /** Customer name (for display when customer is selected but data not loaded yet) */
  selectedCustomerName?: string | null;
  /** Customer phone (for display when customer is selected but data not loaded yet) */
  selectedCustomerPhone?: string | null;
  /** Walk-in customer name */
  walkInName?: string | null;
  /** Walk-in customer phone */
  walkInPhone?: string | null;
  /** Admin note for walk-in/cashier booking */
  adminNote?: string | null;
  /** Callback when a customer is selected from search */
  onCustomerSelect: (customerId: string, customer: CustomerSearchResult) => void;
  /** Callback to clear selected customer */
  onCustomerClear: () => void;
  /** Callback to set walk-in customer details */
  onWalkInSet: (name: string, phone: string) => void;
  /** Callback to update admin note */
  onAdminNoteChange?: (note: string | null) => void;
  /** Callback to clear walk-in customer */
  onWalkInClear: () => void;

  /** Selected coaches (optional - for add-ons page) */
  selectedCoaches?: SelectedCoach[];
  /** Selected ballboys (optional - for add-ons page) */
  selectedBallboys?: SelectedBallboy[];
  /** Selected inventory items (optional - for add-ons page) */
  selectedInventories?: SelectedInventory[];
  /** Callback to remove a coach (optional - for add-ons page) */
  onCoachRemove?: (coachId: string, timeSlot: string, slotId?: string) => void;
  /** Callback to remove a ballboy (optional - for add-ons page) */
  onBallboyRemove?: (ballboyId: string, timeSlot: string, slotId?: string) => void;
  /** Callback to remove an inventory item (optional - for add-ons page) */
  onInventoryRemove?: (inventoryId: string, timeSlot?: string) => void;

  /** Total price for court bookings */
  courtTotal: number;
  /** Total price for coaches (optional - for add-ons page) */
  coachTotal?: number;
  /** Total price for ballboys (optional - for add-ons page) */
  ballboyTotal?: number;
  /** Total price for inventory (optional - for add-ons page) */
  inventoryTotal?: number;
  /** Membership discount amount (deprecated - use membershipDiscountDetails instead) */
  membershipDiscount?: number;
  /** Grand total amount */
  totalAmount: number;

  /** Membership discount details (optional - will be calculated if not provided) */
  membershipDiscountDetails?: {
    memberships?: import('@/hooks/useMembershipDiscount').ActiveMembership[];
    deferredUsage?: boolean;
    canUseMembership: boolean;
    slotsToDeduct: number;
    discountAmount: number;
    originalTotal?: number;
    discountedTotal?: number;
    activeMembership: {
      id: string;
      startDate: string;
      endDate: string;
      remainingSessions: number;
      remainingDuration: number;
      isExpired: boolean;
      isSuspended: boolean;
      membership: {
        id: string;
        name: string;
        price: number;
        sport?: 'PADEL' | 'TENNIS';
      };
    } | null;
  } | null;
  useMembership?: boolean;
  onUseMembershipChange?: (value: boolean) => void;

  /** Booking controls rendered alongside customer and membership information. */
  recurringControls?: React.ReactNode;
  bookingControls?: React.ReactNode;
  coachControls?: React.ReactNode;
  paymentControls?: React.ReactNode;

  /** Primary action button configuration */
  primaryAction?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
    loading?: boolean;
  };
  /** Secondary action buttons configuration */
  secondaryActions?: Array<{
    label: string;
    onClick: () => void;
    variant?: 'default' | 'outline' | 'destructive' | 'ghost' | 'link' | 'secondary';
    icon?: React.ReactNode;
  }>;

  /** Display options */
  /** Show customer selection UI (default: true) */
  showCustomerSelection?: boolean;
  customerOptional?: boolean;
  /** Show membership information (default: true) */
  showMembershipInfo?: boolean;
  /** Show add-ons section (coaches, inventory) (default: true) */
  showAddOns?: boolean;
  /** Show court bookings list (default: true) */
  showCourtBookings?: boolean;
  /** Callback to remove a court booking (optional - for booking-lapangan page) */
  onBookingRemove?: (courtId: string, timeSlot: string, date: string) => void;
  /** Remove all source slots in a displayed range in one state update. */
  onBookingGroupRemove?: (items: BookingItem[]) => void;

  /** Additional CSS classes */
  className?: string;
  /** Make the summary sticky on desktop (default: true) */
  sticky?: boolean;
  /** Width classes (default: 'w-full xl:w-[400px] xl:shrink-0') */
  width?: string;
}

/**
 * BookingSummary - A reusable component for displaying booking summary with customer selection,
 * membership info, court bookings, add-ons, and totals.
 *
 * @example
 * ```tsx
 * <BookingSummary
 *   bookingItems={bookings}
 *   selectedCustomerId={customerId}
 *   onCustomerSelect={(id, customer) => setCustomerId(id)}
 *   onCustomerClear={() => setCustomerId(null)}
 *   onWalkInSet={(name, phone) => setWalkIn({ name, phone })}
 *   onWalkInClear={() => setWalkIn({ name: null, phone: null })}
 *   courtTotal={total}
 *   totalAmount={grandTotal}
 *   primaryAction={{
 *     label: 'Proceed to Add-Ons',
 *     onClick: handleProceed
 *   }}
 * />
 * ```
 */

const formatCurrency = (value: number) => {
  return `Rp ${value.toLocaleString('id-ID')}`;
};

export default function BookingSummary({
  hourlyDiscount = 0,
  hourlyDiscountEnabled = false,
  bookingItems,
  selectedCustomerId,
  selectedCustomerName,
  selectedCustomerPhone,
  walkInName,
  walkInPhone,
  adminNote,
  onCustomerSelect,
  onCustomerClear,
  onWalkInSet,
  onAdminNoteChange,
  onWalkInClear,
  selectedCoaches = [],
  selectedBallboys = [],
  selectedInventories = [],
  onCoachRemove,
  onBallboyRemove,
  onInventoryRemove,
  courtTotal,
  coachTotal = 0,
  ballboyTotal = 0,
  inventoryTotal = 0,
  membershipDiscount: _membershipDiscountAmount = 0,
  totalAmount,
  inHouseCoverage = 0,
  inHouseCourtPrices = {},
  inHouseExtras = 0,
  inHouseSingleTotal = 0,
  inHousePricingPending = false,
  managementCourtPrices = {},
  managementCoverage = 0,
  membershipDiscountDetails,
  useMembership = true,
  onUseMembershipChange,
  recurringControls,
  bookingControls,
  coachControls,
  paymentControls,
  primaryAction,
  secondaryActions = [],
  showCustomerSelection = true,
  customerOptional = false,
  showMembershipInfo = true,
  showAddOns = true,
  showCourtBookings = true,
  onBookingRemove,
  onBookingGroupRemove,
  className,
  sticky = true,
  width = 'w-full min-w-0'
}: BookingSummaryProps) {
  const discountId = useId();
  const courtDiscountPerHour = useBookingStore((state) => state.courtDiscountPerHour);
  const setCourtDiscountPerHour = useBookingStore((state) => state.setCourtDiscountPerHour);
  const membershipChoiceId = useId();
  const descriptionId = useId();
  // Customer selection states
  const [isCustomerOpen, setIsCustomerOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerSearchResult | null>(null);
  const [isWalkInOpen, setIsWalkInOpen] = useState(false);
  const [walkInNameLocal, setWalkInNameLocal] = useState(walkInName || '');
  const [walkInPhoneLocal, setWalkInPhoneLocal] = useState(walkInPhone || '');
  const [adminNoteLocal, setAdminNoteLocal] = useState(adminNote || '');

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(customerSearch);
    }, 300);
    return () => clearTimeout(timer);
  }, [customerSearch]);

  // Update local walk-in state when props change
  useEffect(() => {
    setWalkInNameLocal(walkInName || '');
    setWalkInPhoneLocal(walkInPhone || '');
  }, [walkInName, walkInPhone]);

  useEffect(() => {
    setAdminNoteLocal(adminNote || '');
  }, [adminNote]);

  const currentCustomer = selectedCustomer?.id === selectedCustomerId ? selectedCustomer : null;

  // Reset selectedCustomer when selectedCustomerId becomes null (e.g., after booking is cleared)
  useEffect(() => {
    if (!selectedCustomerId || selectedCustomer?.id !== selectedCustomerId) {
      setSelectedCustomer(null);
      setCustomerSearch('');
      setDebouncedSearch('');
    }
  }, [selectedCustomerId]);

  // Use search endpoint for customers
  const { data: searchResults, isLoading: isSearching } = useQuery(
    adminCustomerSearchQueryOptions({
      q: debouncedSearch,
      limit: '20'
    })
  );

  // Group bookings by date
  const bookingsByDate = bookingItems.reduce(
    (groups, item) => {
      const date = item.date;
      if (!groups[date]) {
        groups[date] = {
          date,
          dayName: dayjs(date).format('dddd'),
          formattedDate: dayjs(date).format('DD MMM YYYY'),
          shortDate: dayjs(date).format('ddd, DD MMM'),
          items: []
        };
      }
      groups[date].items.push(item);
      return groups;
    },
    {} as Record<
      string,
      {
        date: string;
        dayName: string;
        formattedDate: string;
        shortDate: string;
        items: BookingItem[];
      }
    >
  );

  const equipmentGroups = Array.from(
    selectedInventories
      .reduce((groups, item) => {
        const group = groups.get(item.inventoryId) ?? {
          inventoryId: item.inventoryId,
          name: item.inventoryName,
          items: [] as SelectedInventory[],
          price: 0
        };
        group.items.push(item);
        group.price += item.price;
        groups.set(item.inventoryId, group);
        return groups;
      }, new Map<string, { inventoryId: string; name: string; items: SelectedInventory[]; price: number }>())
      .values()
  );

  // Keep the full wallet list available alongside customer search results.
  const { rules: tariffRules } = useTariffPeriods(true);
  const selectedMembershipUserId = useBookingStore((state) => state.selectedMembershipUserId);
  const setSelectedMembershipUserId = useBookingStore((state) => state.setSelectedMembershipUserId);
  const calculatedMembershipDiscount = useMembershipDiscount(
    selectedCustomerId || null,
    bookingItems,
    currentCustomer ? { activeMembership: currentCustomer.activeMembership } : null,
    false,
    undefined,
    useMembership,
    undefined,
    false,
    selectedMembershipUserId
  );

  // Use provided membership discount details if available, otherwise use calculated
  const membershipDiscount = membershipDiscountDetails || calculatedMembershipDiscount;

  const hasInHouseCourtPrices = Object.keys(inHouseCourtPrices).length > 0;
  const courtTariff = (item: BookingItem) =>
    managementCourtPrices[item.slotId] !== undefined
      ? 'management'
      : inHouseCourtPrices[item.slotId] === undefined
        ? 'regular'
        : inHouseCourtPrices[item.slotId] === 0
          ? 'package'
          : 'inhouse';

  const getPricing = (booking: BookingItem) => {
    const normalPrice = booking.normalPrice ?? booking.price;
    const discountPrice = booking.discountPrice ?? 0;
    const effectivePrice = discountPrice > 0 ? discountPrice : booking.price;
    const displayPrice = membershipDiscount.canUseMembership
      ? normalPrice
      : (managementCourtPrices[booking.slotId] ??
        inHouseCourtPrices[booking.slotId] ??
        effectivePrice);
    return { normalPrice, discountPrice, effectivePrice, displayPrice };
  };

  // Bundled discount is only relevant when add-ons (coaches) are shown
  const bundleDiscount =
    showAddOns && !membershipDiscount.canUseMembership && selectedCoaches.length > 0
      ? calculateAdminCoachingDiscount(
          bookingItems.filter((item) => managementCourtPrices[item.slotId] === undefined),
          selectedCoaches,
          tariffRules
        )
      : 0;

  const courtSubtotal =
    (membershipDiscount.originalTotal ?? courtTotal) - inHouseCoverage - managementCoverage;
  const finalTotal = Math.max(0, totalAmount - bundleDiscount);

  const handleCustomerSelect = (customer: CustomerSearchResult) => {
    setSelectedCustomer(customer);
    onCustomerSelect(customer.id, customer);
    setIsCustomerOpen(false);
    setCustomerSearch('');
    setDebouncedSearch('');
  };

  const handleWalkInSave = () => {
    if (!walkInNameLocal.trim() || !walkInPhoneLocal.trim()) {
      toast.error('Nama dan nomor telepon wajib diisi.');
      return;
    }
    onWalkInSet(walkInNameLocal.trim(), walkInPhoneLocal.trim());
    onAdminNoteChange?.(adminNoteLocal.trim() || null);
    toast.success('Walk-in customer disimpan');
    setIsWalkInOpen(false);
  };

  return (
    <div className={cn('min-w-0', width, className, sticky && 'xl:sticky xl:top-6 xl:self-start')}>
      <Card className="min-w-0 gap-5 py-5 sm:py-6">
        <CardHeader className="px-5 sm:px-6">
          <CardTitle className="text-base leading-snug">Ringkasan booking</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 px-5 sm:px-6">
          {/* Customer Selection */}
          {showCustomerSelection && (
            <div className="space-y-2">
              <label className="text-sm font-medium">
                {customerOptional ? 'Pelanggan / penanggung jawab (opsional)' : 'Pilih Pelanggan'}
              </label>
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <Popover
                    open={isCustomerOpen}
                    onOpenChange={(o) => {
                      setIsCustomerOpen(o);
                      setCustomerSearch('');
                      setDebouncedSearch('');
                    }}
                  >
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={isCustomerOpen}
                        className="h-11 w-full justify-between gap-2 overflow-hidden [&>span]:truncate"
                      >
                        <span className="truncate">
                          {isCustomerOpen
                            ? 'Cari pelanggan baru...'
                            : selectedCustomerId
                              ? currentCustomer?.name ||
                                selectedCustomerName ||
                                'Pilih pelanggan...'
                              : 'Pilih pelanggan...'}
                        </span>
                        <IconChevronDown
                          className="text-muted-foreground size-4 shrink-0"
                          aria-hidden="true"
                        />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-(--radix-popover-trigger-width) p-0">
                      <Command shouldFilter={false}>
                        <CommandInput
                          placeholder="Cari pelanggan (min 2 karakter)..."
                          value={customerSearch}
                          onValueChange={(text) => {
                            setCustomerSearch(text);
                            setDebouncedSearch('');
                          }}
                        />
                        <CommandList>
                          {isSearching ? (
                            <div className="text-muted-foreground py-6 text-center text-sm">
                              Mencari...
                            </div>
                          ) : debouncedSearch.length < 2 ? (
                            <div className="text-muted-foreground py-6 text-center text-sm">
                              Ketik minimal 2 karakter untuk mencari
                            </div>
                          ) : !searchResults || searchResults.length === 0 ? (
                            <CommandEmpty>Tidak ada hasil.</CommandEmpty>
                          ) : (
                            <CommandGroup>
                              {searchResults.map((customer) => (
                                <CommandItem
                                  key={customer.id}
                                  value={`${customer.name} ${customer.phone || ''}`}
                                  onSelect={() => handleCustomerSelect(customer)}
                                >
                                  <span className="truncate">
                                    {customer.name} {customer.phone && `(${customer.phone})`}
                                  </span>
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          )}
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
                {/* Walk-in customer capture */}
                <Dialog open={isWalkInOpen} onOpenChange={setIsWalkInOpen}>
                  <DialogTrigger asChild>
                    <Button type="button" variant="outline" size="sm" className="h-11">
                      Walk-in
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                      <DialogTitle>Tambah Walk-in Customer</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="walkInName">Nama</Label>
                        <Input
                          id="walkInName"
                          placeholder="Nama pelanggan"
                          value={walkInNameLocal}
                          onChange={(e) => setWalkInNameLocal(e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="walkInPhone">Nomor WhatsApp</Label>
                        <Input
                          id="walkInPhone"
                          placeholder="08xxxxxxxxxx"
                          value={walkInPhoneLocal}
                          onChange={(e) => setWalkInPhoneLocal(e.target.value)}
                        />
                      </div>
                      <div className="flex justify-end gap-2 pt-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setIsWalkInOpen(false)}
                        >
                          Batal
                        </Button>
                        <Button
                          type="button"
                          disabled={!walkInNameLocal.trim() || !walkInPhoneLocal.trim()}
                          onClick={handleWalkInSave}
                        >
                          Simpan
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>

              {/* Show current walk-in selection if available */}
              {(walkInName || walkInPhone) && !selectedCustomerId && (
                <div className="bg-muted mt-2 rounded-md border px-3 py-2 text-xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-medium">Walk-in:</span> <span>{walkInName || '-'}</span>
                      {walkInPhone && (
                        <span className="text-muted-foreground ml-1">({walkInPhone})</span>
                      )}
                    </div>
                    <Button type="button" variant="ghost" size="sm" onClick={onWalkInClear}>
                      Hapus
                    </Button>
                  </div>
                </div>
              )}

              {selectedCustomerId && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground min-w-0 text-xs break-words">
                    {currentCustomer?.phone || selectedCustomerPhone || ''}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSelectedCustomer(null);
                      onCustomerClear();
                    }}
                    className="h-9 shrink-0 px-2 text-xs"
                  >
                    Hapus
                  </Button>
                </div>
              )}
            </div>
          )}

          {onAdminNoteChange && (
            <div className="space-y-2">
              <Label htmlFor={descriptionId}>Description / Keterangan booking</Label>
              <Textarea
                id={descriptionId}
                placeholder="Contoh: permintaan lapangan atau keterangan pemesanan"
                value={adminNoteLocal}
                maxLength={1000}
                onChange={(event) => {
                  const value = event.target.value;
                  setAdminNoteLocal(value);
                  onAdminNoteChange(value || null);
                }}
                className="min-h-24"
              />
              <p className="text-muted-foreground text-xs">
                Catatan internal untuk admin/kasir. Maksimal 1.000 karakter.
              </p>
            </div>
          )}

          <Separator />

          {bookingControls}

          {showMembershipInfo && selectedCustomerId && (
            <MembershipPackageChoice
              memberships={membershipDiscount.memberships}
              activeMembership={membershipDiscount.activeMembership}
              onChange={setSelectedMembershipUserId}
              recurring={membershipDiscount.deferredUsage}
            />
          )}
          {/* Show membership information if available */}
          {showMembershipInfo && selectedCustomerId && membershipDiscount.activeMembership && (
            <div className="bg-primary/5 border-primary/20 mt-2 rounded-lg border p-3">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-primary text-xs font-medium">Membership Aktif</span>
                <Badge
                  variant={
                    membershipDiscount.activeMembership.isExpired ||
                    membershipDiscount.activeMembership.isSuspended
                      ? 'destructive'
                      : 'default'
                  }
                  className="text-[10px]"
                >
                  {membershipDiscount.activeMembership.isExpired
                    ? 'Expired'
                    : membershipDiscount.activeMembership.isSuspended
                      ? 'Suspended'
                      : 'Active'}
                </Badge>
              </div>
              <div className="space-y-1 text-[11px]">
                <div>
                  <span className="text-muted-foreground">Olahraga:</span>{' '}
                  <span className="font-medium">
                    {membershipDiscount.activeMembership.membership.sport}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Paket:</span>{' '}
                  <span className="font-medium">
                    {membershipDiscount.activeMembership.membership.name}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Sisa Sesi:</span>{' '}
                  <span className="font-medium">
                    {membershipDiscount.activeMembership.remainingSessions} sesi
                  </span>
                </div>
                {(onUseMembershipChange || membershipDiscount.deferredUsage) && (
                  <div className="border-primary/10 mt-3 space-y-2 border-t pt-3">
                    <p className="text-xs font-medium">Pembayaran lapangan</p>
                    <RadioGroup
                      aria-label="Pembayaran lapangan"
                      value={useMembership ? 'membership' : 'regular'}
                      disabled={!onUseMembershipChange}
                      onValueChange={(value) => onUseMembershipChange?.(value === 'membership')}
                      className="grid-cols-1 gap-2 min-[420px]:grid-cols-2"
                    >
                      <label
                        htmlFor={`${membershipChoiceId}-membership`}
                        className={`flex min-h-10 items-center gap-2.5 rounded-lg border px-3 py-2.5 text-xs ${useMembership ? 'border-primary/40 bg-background text-primary font-medium' : 'bg-background/70 text-muted-foreground'} ${onUseMembershipChange ? 'cursor-pointer' : 'cursor-not-allowed'}`}
                      >
                        <RadioGroupItem
                          id={`${membershipChoiceId}-membership`}
                          value="membership"
                        />
                        Pakai membership
                      </label>
                      <label
                        htmlFor={`${membershipChoiceId}-regular`}
                        className={`flex min-h-10 items-center gap-2.5 rounded-lg border px-3 py-2.5 text-xs ${!useMembership ? 'border-primary/40 bg-background text-primary font-medium' : 'bg-background/70 text-muted-foreground'} ${onUseMembershipChange ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}
                      >
                        <RadioGroupItem id={`${membershipChoiceId}-regular`} value="regular" />
                        {hasInHouseCourtPrices ? 'Bayar langsung' : 'Bayar reguler'}
                      </label>
                    </RadioGroup>
                    <p className="text-muted-foreground text-xs leading-relaxed">
                      {membershipDiscount.deferredUsage
                        ? 'Booking rutin wajib memakai membership. Hapus aturan rutin jika ingin bayar reguler.'
                        : !useMembership
                          ? hasInHouseCourtPrices
                            ? 'Tarif in-house berlaku pada jam yang memakai coach in-house; jam lainnya mengikuti tarif reguler. Kuota membership tidak digunakan.'
                            : 'Harga reguler berlaku. Kuota membership tidak digunakan.'
                          : 'Kuota digunakan jika olahraga, jam, dan saldo memenuhi ketentuan paket.'}
                    </p>
                  </div>
                )}
                {membershipDiscount.canUseMembership && bookingItems.length > 0 && (
                  <div className="text-primary mt-1 font-medium">
                    {membershipDiscount.slotsToDeduct} jam{' '}
                    {membershipDiscount.deferredUsage
                      ? 'dipotong saat jam bermain; saldo boleh minus'
                      : 'akan dipotong dari membership'}
                  </div>
                )}
              </div>
            </div>
          )}

          {recurringControls}

          {/* Court Bookings */}
          {showCourtBookings && (
            <div role="region" aria-label="Court bookings" className="space-y-2">
              <h4 className="text-muted-foreground text-sm font-medium">Court Bookings</h4>
              {bookingItems.length === 0 ? (
                <div className="bg-muted rounded-lg p-4 text-center">
                  <p className="text-muted-foreground text-xs">Belum ada lapangan yang dipilih</p>
                </div>
              ) : (
                Object.entries(bookingsByDate).map(([date, dateInfo]) => (
                  <div key={date} className="space-y-1">
                    <div className="text-muted-foreground text-xs font-medium">
                      {dateInfo.shortDate}
                    </div>
                    {groupCourtBookingRanges(dateInfo.items, courtTariff).map((booking) => {
                      const isFree = membershipDiscount.canUseMembership;
                      const isInHouse = courtTariff(booking.items[0]) !== 'regular';
                      const displayPrice = booking.items.reduce(
                        (sum, item) => sum + getPricing(item).displayPrice,
                        0
                      );

                      return (
                        <div
                          key={`${date}-${booking.courtId}-${booking.startAt}`}
                          className={cn(
                            'flex flex-wrap items-center justify-between gap-3 rounded-lg p-3 text-xs',
                            isFree ? 'border-l-4 border-l-green-500 bg-green-50' : 'bg-muted'
                          )}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <p className="truncate font-medium">{booking.courtName}</p>
                              {isFree && (
                                <Badge
                                  variant="outline"
                                  className="border-green-500 bg-green-50 text-[10px] text-green-700"
                                >
                                  Gratis
                                </Badge>
                              )}
                            </div>
                            <p className="text-muted-foreground">
                              {booking.startTime} - {booking.endTime}
                            </p>
                            {(hasInHouseCourtPrices ||
                              Object.keys(managementCourtPrices).length > 0) && (
                              <p
                                className={cn(
                                  'mt-1 text-[10px] font-medium',
                                  isInHouse ? 'text-primary' : 'text-muted-foreground'
                                )}
                              >
                                {courtTariff(booking.items[0]) === 'management'
                                  ? 'Tarif Management'
                                  : isInHouse
                                    ? displayPrice === 0
                                      ? 'Lapangan termasuk paket in-house'
                                      : 'Tarif lapangan in-house'
                                    : 'Tarif reguler'}
                              </p>
                            )}
                            {booking.items.length > 1 && (
                              <p className="text-muted-foreground mt-1 text-[10px]">
                                {booking.items.length} slot
                              </p>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="text-primary font-semibold tabular-nums">
                              {isInHouse && inHousePricingPending
                                ? 'Memuat tarif…'
                                : isFree
                                  ? 'Gratis'
                                  : formatCurrency(displayPrice)}
                            </span>
                            {(onBookingGroupRemove ||
                              (booking.items.length === 1 && onBookingRemove)) && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-9 w-9 p-0 text-red-500 hover:bg-red-50 hover:text-red-700"
                                aria-label={`Hapus ${booking.courtName} ${booking.date} ${booking.startTime} - ${booking.endTime}`}
                                onClick={() => {
                                  if (onBookingGroupRemove) onBookingGroupRemove(booking.items);
                                  else {
                                    const item = booking.items[0];
                                    onBookingRemove?.(item.courtId, item.timeSlot, item.date);
                                  }
                                }}
                              >
                                <IconX className="h-3 w-3" />
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          )}

          {showCourtBookings && hourlyDiscountEnabled && (
            <div className="space-y-2">
              <Label htmlFor={discountId}>Diskon lapangan per jam (Rp)</Label>
              <Input
                id={discountId}
                type="number"
                min={0}
                max={2147483647}
                step={1}
                value={courtDiscountPerHour || ''}
                placeholder="0"
                onChange={(event) => {
                  const amount = Number(event.target.value);
                  if (Number.isInteger(amount) && amount >= 0 && amount <= 2147483647)
                    setCourtDiscountPerHour(amount);
                }}
              />
              <p className="text-muted-foreground text-xs">
                Otomatis dikalikan durasi setiap lapangan. Maksimal sebesar harga lapangan.
              </p>
            </div>
          )}
          {coachControls}

          {/* Selected Coaches */}
          {showAddOns && onCoachRemove && selectedCoaches.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-muted-foreground text-sm font-medium">Selected Coaches</h4>
              {selectedCoaches.length === 0 ? (
                <div className="bg-muted rounded-lg p-4 text-center">
                  <p className="text-muted-foreground text-xs">Belum ada coach yang dipilih</p>
                </div>
              ) : (
                pricedCoaches(selectedCoaches).map((coach, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between gap-2 rounded bg-blue-50 p-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{coach.coachName}</p>
                      {coach.coachingGroupName && (
                        <p className="text-muted-foreground text-xs">
                          {coach.coachingGroupName} · {coach.participants ?? 1} member
                        </p>
                      )}
                      <p className="text-muted-foreground">
                        {dayjs(coach.date).format('DD MMM')} • {coach.timeSlot}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-primary font-semibold">
                        {coach.isClubSettled ? 'Lunas · Rp 0' : formatCurrency(coach.chargedPrice)}
                        {!coach.isClubSettled &&
                          coach.coachingGroupId &&
                          (coach.participants ?? 1) > 1 && (
                            <span className="text-muted-foreground block text-right text-[10px] font-normal">
                              {formatCurrency(coach.hourlyPrice)} + {(coach.participants ?? 1) - 1}{' '}
                              × {formatCurrency(coach.additionalHourPrice ?? coach.price)}
                            </span>
                          )}
                        {!coach.isClubSettled && coach.isAdditionalHour && (
                          <span className="block text-right text-[10px] font-normal">
                            Jam berikutnya
                          </span>
                        )}
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-9 w-9 p-0 text-red-500 hover:bg-red-50 hover:text-red-700"
                        onClick={() => onCoachRemove(coach.coachId, coach.timeSlot, coach.slotId)}
                      >
                        <IconX className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Selected Ballboys */}
          {showAddOns && onBallboyRemove && selectedBallboys.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-muted-foreground text-sm font-medium">Selected Ballboys</h4>
              {selectedBallboys.length === 0 ? (
                <div className="bg-muted rounded-lg p-4 text-center">
                  <p className="text-muted-foreground text-xs">Belum ada ballboy yang dipilih</p>
                </div>
              ) : (
                selectedBallboys.map((ballboy, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between gap-2 rounded bg-amber-50 p-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{ballboy.ballboyName}</p>
                      <p className="text-muted-foreground">
                        {dayjs(ballboy.date).format('DD MMM')} • {ballboy.timeSlot}
                        {ballboy.courtName ? ` • ${ballboy.courtName}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-primary font-semibold">
                        {formatCurrency(ballboy.price)}
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-9 w-9 p-0 text-red-500 hover:bg-red-50 hover:text-red-700"
                        onClick={() =>
                          onBallboyRemove(ballboy.ballboyId, ballboy.timeSlot, ballboy.slotId)
                        }
                      >
                        <IconX className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {showAddOns && onInventoryRemove && equipmentGroups.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-muted-foreground text-sm font-medium">Equipment</h4>
              {equipmentGroups.map((group) => {
                const quantities = group.items.map((item) => item.quantity);
                const min = Math.min(...quantities);
                const max = Math.max(...quantities);
                return (
                  <div
                    key={group.inventoryId}
                    className="bg-muted/50 flex flex-wrap items-center justify-between gap-3 rounded-lg p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug font-medium break-words">{group.name}</p>
                      <p className="text-muted-foreground mt-1 text-xs">
                        Qty: {min === max ? min : `${min}–${max}`}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-sm font-semibold tabular-nums">
                        {formatCurrency(group.price)}
                      </span>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="text-muted-foreground size-9"
                        aria-label={`Hapus ${group.name}`}
                        onClick={() =>
                          group.items.forEach((item) =>
                            onInventoryRemove(item.inventoryId, item.timeSlot)
                          )
                        }
                      >
                        <IconX className="size-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <Separator />

          {/* Totals */}
          <div className="space-y-2">
            {showCourtBookings && (
              <div className="flex items-center justify-between text-sm">
                <span>Lapangan</span>
                <span>
                  {inHousePricingPending ? 'Memuat tarif…' : formatCurrency(courtSubtotal)}
                </span>
              </div>
            )}
            {membershipDiscount.canUseMembership && membershipDiscount.slotsToDeduct > 0 && (
              <div className="flex items-center justify-between text-xs text-green-600">
                <span>Membership Discount ({membershipDiscount.slotsToDeduct} jam)</span>
                <span className="font-medium">
                  - {formatCurrency(membershipDiscount.discountAmount)}
                </span>
              </div>
            )}
            {showAddOns && (
              <>
                {coachTotal > 0 && (
                  <div className="flex items-center justify-between text-sm">
                    <span>Coaches</span>
                    <span>{formatCurrency(coachTotal)}</span>
                  </div>
                )}
                {ballboyTotal > 0 && (
                  <div className="flex items-center justify-between text-sm">
                    <span>Ballboys</span>
                    <span>{formatCurrency(ballboyTotal)}</span>
                  </div>
                )}
                {inventoryTotal > 0 && (
                  <div className="flex items-center justify-between text-sm">
                    <span>Equipment</span>
                    <span>{formatCurrency(inventoryTotal)}</span>
                  </div>
                )}
              </>
            )}
            {inHouseSingleTotal > 0 && (
              <div className="flex items-center justify-between text-sm">
                <span>Biaya coaching satuan</span>
                <span>{formatCurrency(inHouseSingleTotal)}</span>
              </div>
            )}
            {inHouseExtras > 0 && (
              <div className="flex items-center justify-between text-sm">
                <span>Tambahan peserta in-house</span>
                <span>{formatCurrency(inHouseExtras)}</span>
              </div>
            )}
            {bundleDiscount > 0 && (
              <div className="flex items-center justify-between text-xs text-blue-600">
                <span>Potongan Coaching (Admin)</span>
                <span className="font-medium">- {formatCurrency(bundleDiscount)}</span>
              </div>
            )}
            {hourlyDiscount > 0 && (
              <div className="flex items-center justify-between text-sm text-green-600">
                <span>Diskon lapangan</span>
                <span>- {formatCurrency(hourlyDiscount)}</span>
              </div>
            )}
            <Separator />
            <div className="flex items-center justify-between text-lg font-bold">
              <span>Total</span>
              <span className="text-primary">
                {inHousePricingPending ? 'Periksa tarif…' : formatCurrency(finalTotal)}
              </span>
            </div>
          </div>

          {paymentControls}

          {/* Action Buttons */}
          {(primaryAction || secondaryActions.length > 0) && (
            <div className="space-y-2 pt-4">
              {primaryAction && (
                <Button
                  className="h-11 w-full whitespace-normal"
                  size="default"
                  onClick={primaryAction.onClick}
                  disabled={primaryAction.disabled || primaryAction.loading}
                >
                  {primaryAction.loading ? 'Processing...' : primaryAction.label}
                </Button>
              )}
              {secondaryActions.map((action, index) => (
                <Button
                  key={index}
                  variant={action.variant || 'outline'}
                  className="h-11 w-full whitespace-normal"
                  size="sm"
                  onClick={action.onClick}
                >
                  {action.icon && <span className="mr-2">{action.icon}</span>}
                  {action.label}
                </Button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
