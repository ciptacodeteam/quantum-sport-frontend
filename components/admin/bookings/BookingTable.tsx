'use client';
import BookingDateFilter from '@/components/admin/bookings/BookingDateFilter';
import { useBookingDateFilter } from '@/hooks/useBookingDateFilter';

import { approveBookingApi, exportBookingsApi, updateBookingStatusApi } from '@/api/admin/booking';
import BookingRowActions from '@/components/admin/bookings/BookingRowActions';
import type { PaginationState, SortingState } from '@tanstack/react-table';
import { useSearchParams } from 'next/navigation';
import { isMembershipBooking } from '@/lib/booking-membership';
import { parseBookingAdminNote } from '@/lib/booking-admin-note';
import { bookingPurposeLabel, isInternalBooking } from '@/lib/booking-purpose';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/clipboard-copy';
import { DataTable } from '@/components/ui/data-table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { BOOKING_STATUS_BADGE_VARIANT, BookingStatus } from '@/lib/constants';
import { bookingScheduleInJakarta, formatBookingDate } from '@/lib/booking-display';
import { formatPhone, getTwoWordName } from '@/lib/utils';
import { adminBookingTableQueryOptions } from '@/queries/admin/booking';
import type { Booking } from '@/types/model';
import { IconFileExcel, IconPlus } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createColumnHelper } from '@tanstack/react-table';
import Link from 'next/link';
import { useMemo, useState, useEffect } from 'react';
import { toast } from 'sonner';

const formatDate = formatBookingDate;

const isBefore = (date1: Date | string, date2: Date | string): boolean => {
  const d1 = date1 instanceof Date ? date1 : new Date(date1);
  const d2 = date2 instanceof Date ? date2 : new Date(date2);
  return d1.getTime() < d2.getTime();
};

// Helper function to convert numeric status to BookingStatus enum
const getBookingStatus = (status: number | BookingStatus): BookingStatus => {
  if (typeof status === 'string') {
    return status as BookingStatus;
  }
  // Map numeric enum to string enum
  const statusMap: Record<number, BookingStatus> = {
    0: BookingStatus.HOLD,
    1: BookingStatus.CONFIRMED,
    2: BookingStatus.CANCELLED
  };
  return statusMap[status] || BookingStatus.HOLD;
};

type BookingTableProps = {
  courtSport?: 'PADEL' | 'TENNIS';
};

const BookingTable = ({ courtSport }: BookingTableProps) => {
  const queryClient = useQueryClient();
  const params = useSearchParams();
  const [pagination, setPagination] = useState<PaginationState>(() => {
    const page = Number(params.get('page') || 1),
      limit = Number(params.get('limit') || 10);
    return {
      pageIndex: Number.isInteger(page) && page >= 1 && page <= 100000 ? page - 1 : 0,
      pageSize: Number.isInteger(limit) && limit >= 1 && limit <= 100 ? limit : 10
    };
  });
  const [sorting, setSorting] = useState<SortingState>([{ id: 'createdAt', desc: true }]);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const resetPage = () => setPagination((previous) => ({ ...previous, pageIndex: 0 }));
  const { dateRange, setDateRange, dateParams } = useBookingDateFilter();
  const [checkoutType, setCheckoutType] = useState('all');

  const { mutate: updateStatus } = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      updateBookingStatusApi(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'bookings'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'schedule'] });
      for (const key of ['coaching', 'booked-ballboys', 'booked-coaches', 'analytics', 'inhouse'])
        void queryClient.invalidateQueries({ queryKey: ['admin', key] });
      toast.success('Status pemesanan berhasil diperbarui.');
    },
    onError: () => {
      toast.error('Gagal memperbarui status pemesanan.');
    }
  });

  const {
    mutate: approveBooking,
    isPending: isApproving,
    variables: approvingBookingId
  } = useMutation({
    mutationFn: (id: string) => approveBookingApi(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'bookings'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'schedule'] });
      for (const key of ['coaching', 'booked-ballboys', 'booked-coaches', 'analytics', 'inhouse'])
        void queryClient.invalidateQueries({ queryKey: ['admin', key] });
      toast.success('Pemesanan berhasil dikonfirmasi.');
    },
    onError: () => {
      toast.error('Gagal mengkonfirmasi pemesanan.');
    }
  });

  const colHelper = createColumnHelper<Booking>();

  const columns = useMemo(
    () => [
      colHelper.accessor('invoice.number', {
        header: 'Invoice',
        cell: (info) =>
          isInternalBooking(info.row.original) && !info.getValue() ? (
            <Badge variant="outline">{bookingPurposeLabel(info.row.original.purpose)}</Badge>
          ) : (
            <div className="flex min-w-44 items-center gap-2">
              <span className="font-mono text-xs" title={info.getValue() || undefined}>
                {info.getValue() || 'Belum ada invoice'}
              </span>
              {info.getValue() && (
                <CopyButton
                  variant="ghost"
                  size="sm"
                  aria-label="Salin nomor invoice"
                  content={info.getValue()}
                />
              )}
            </div>
          )
      }),
      colHelper.accessor('user.name', {
        header: 'Pelanggan',
        cell: ({ row, getValue }) => {
          const user = row.original.user;
          if (!user) return '-';
          return (
            <div className="flex flex-col">
              <span className="font-medium">{getValue()}</span>
              {user.phone && (
                <span className="text-muted-foreground text-xs">{formatPhone(user.phone)}</span>
              )}
            </div>
          );
        }
      }),
      colHelper.accessor('details', {
        header: 'Keterangan',
        enableSorting: false,
        cell: (info) => {
          const details = info.getValue() || [];
          const dates = bookingScheduleInJakarta(details);
          if (!dates.length) return '-';
          const courts = [
            ...new Map(
              dates.flatMap((date) => date.courts).map((court) => [court.id, court])
            ).values()
          ];
          const firstDate = formatBookingDate(dates[0].date, 'DD MMM YYYY');
          const lastDate = formatBookingDate(dates[dates.length - 1].date, 'DD MMM YYYY');
          return (
            <div className="w-56 max-w-56 space-y-1">
              <p className="truncate text-sm font-medium">
                {courts[0]?.name}
                {courts.length > 1 ? ` +${courts.length - 1} lapangan` : ''}
              </p>
              <p className="text-muted-foreground text-xs">
                {details.length} slot · {dates.length === 1 ? firstDate : `${dates.length} tanggal`}
              </p>
              {dates.length > 1 && (
                <p className="text-muted-foreground text-xs">
                  {firstDate} – {lastDate}
                </p>
              )}
            </div>
          );
        }
      }),
      colHelper.accessor(
        (booking) =>
          isInternalBooking(booking)
            ? bookingPurposeLabel(booking.purpose)
            : isMembershipBooking(booking)
              ? 'Membership'
              : 'Reguler',
        {
          id: 'checkoutType',
          enableSorting: false,
          header: 'Jenis pemesanan',
          cell: (info) => (
            <Badge variant={info.getValue() === 'Membership' ? 'lightInfo' : 'outline'}>
              {info.getValue()}
            </Badge>
          )
        }
      ),
      colHelper.accessor('status', {
        header: 'Status',
        cell: (info) => {
          const status = getBookingStatus(info.getValue() as number | BookingStatus);
          return (
            <div className="space-y-1.5">
              <Badge variant={BOOKING_STATUS_BADGE_VARIANT[status]}>
                {status === BookingStatus.CONFIRMED
                  ? 'Dikonfirmasi'
                  : status === BookingStatus.HOLD
                    ? 'Menunggu'
                    : 'Dibatalkan'}
              </Badge>
              {status === BookingStatus.HOLD && info.row.original.holdExpiresAt && (
                <p className="text-muted-foreground text-xs">
                  Batas {formatDate(info.row.original.holdExpiresAt, 'DD MMM, HH:mm')}
                </p>
              )}
            </div>
          );
        }
      }),
      colHelper.accessor('totalPrice', {
        header: 'Total',
        enableSorting: false,
        cell: (info) => {
          const total = info.getValue();
          const booking = info.row.original;
          const processingFee = booking.processingFee || 0;
          const corrected = parseBookingAdminNote(booking.adminNote ?? '').history.some((entry) =>
            entry.raw.startsWith('[MEMBERSHIP_CORRECTION] ')
          );
          const format = (value: number) => `Rp ${new Intl.NumberFormat('id-ID').format(value)}`;
          const hasPriceDetails =
            Array.isArray(booking.coaches) &&
            Array.isArray(booking.ballboys) &&
            Array.isArray(booking.inventories) &&
            Array.isArray(booking.details);
          const correctedValue =
            corrected && hasPriceDetails
              ? (booking.details ?? []).reduce((sum, detail) => {
                  const covered = (booking.coaches ?? []).some(
                    (coach: any) =>
                      coach.courtSlotId === detail.slotId &&
                      coach.inHouseUsage &&
                      !coach.inHouseUsage.restoredAt
                  );
                  return (
                    sum +
                    (covered
                      ? 0
                      : (detail.correctedPrice ?? (detail.discountPrice || detail.price)))
                  );
                }, 0) +
                (booking.coaches ?? []).reduce(
                  (sum, coach: any) => sum + Number(coach.price ?? 0),
                  0
                ) +
                (booking.ballboys ?? []).reduce(
                  (sum, ballboy) => sum + Number(ballboy.price ?? 0),
                  0
                ) +
                (booking.inventories ?? []).reduce(
                  (sum, item: any) => sum + Number(item.price ?? 0) * Number(item.quantity ?? 0),
                  0
                )
              : 0;
          return (
            <div className="flex flex-col">
              <span className="font-semibold tabular-nums">
                {format(corrected && hasPriceDetails ? correctedValue : total + processingFee)}
              </span>
              {corrected && (
                <span className="text-muted-foreground text-xs">
                  {hasPriceDetails
                    ? `Estimasi harga sesuai aturan tarif · Tagihan ${format(total + processingFee)}`
                    : 'Tagihan historis · Rincian harga belum tersedia'}
                </span>
              )}
              {processingFee > 0 && (
                <span className="text-muted-foreground text-xs">
                  (termasuk fee: Rp {new Intl.NumberFormat('id-ID').format(processingFee)})
                </span>
              )}
            </div>
          );
        }
      }),
      colHelper.accessor('createdAt', {
        header: 'Dibuat Pada',
        cell: (info) => {
          return (
            <div className="flex flex-col">
              <span className="text-muted-foreground text-xs">
                {info.row.original.cashier
                  ? `Kasir: ${getTwoWordName(info.row.original.cashier.name)}`
                  : 'Online'}
              </span>

              {formatDate(info.getValue(), 'DD/MM/YYYY HH:mm')}
            </div>
          );
        }
      }),
      colHelper.accessor('holdExpiresAt', {
        header: 'Kedaluwarsa',
        cell: (info) => {
          const expiresAt = info.getValue();
          if (!expiresAt) return '-';
          const now = new Date();
          const isExpired = isBefore(expiresAt, now);
          return (
            <Tooltip>
              <TooltipTrigger>
                <span className={isExpired ? 'text-destructive' : ''}>
                  {formatDate(expiresAt, 'DD/MM/YYYY HH:mm')}
                </span>
              </TooltipTrigger>
              {isExpired && (
                <TooltipContent>
                  <p>Pemesanan sudah kedaluwarsa</p>
                </TooltipContent>
              )}
            </Tooltip>
          );
        }
      }),
      colHelper.display({
        id: 'actions',
        header: 'Aksi',
        cell: ({ row }) => {
          const booking = row.original;
          const status = getBookingStatus(booking.status as number | BookingStatus);

          return (
            <BookingRowActions
              booking={booking}
              status={status}
              approving={isApproving && approvingBookingId === booking.id}
              onApprove={() => approveBooking(booking.id)}
              onRescheduleSuccess={() => {
                void queryClient.invalidateQueries({ queryKey: ['admin', 'bookings'] });
                void queryClient.invalidateQueries({ queryKey: ['admin', 'schedule'] });
              }}
            />
          );
        }
      })
    ],
    [colHelper, updateStatus, approveBooking, isApproving, approvingBookingId, queryClient]
  );

  const queryParams = useMemo(() => {
    const params: Record<string, string> = {};
    if (checkoutType !== 'all') params.checkoutType = checkoutType;
    if (courtSport) params.courtSport = courtSport;
    return { ...params, ...dateParams, ...(debouncedSearch ? { search: debouncedSearch } : {}) };
  }, [checkoutType, courtSport, dateParams, debouncedSearch]);

  const sortFields: Record<string, string> = {
    invoice_number: 'invoice',
    user_name: 'customer',
    status: 'status',
    createdAt: 'createdAt',
    holdExpiresAt: 'holdExpiresAt'
  };
  const exportParams = {
    ...queryParams,
    sortBy: sortFields[sorting[0]?.id] ?? 'createdAt',
    order: sorting[0] ? (sorting[0].desc ? 'desc' : 'asc') : 'desc'
  };
  const requestParams = {
    ...exportParams,
    page: String(pagination.pageIndex + 1),
    limit: String(pagination.pageSize)
  };
  const { data, isPending, isError, refetch } = useQuery({
    ...adminBookingTableQueryOptions(requestParams),
    enabled: search.trim() === debouncedSearch
  });

  return (
    <div className="[&_thead]:bg-muted/50 min-w-0 space-y-4 [&_td]:align-middle [&_th]:text-xs">
      {isError && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-lg border p-4 text-sm"
        >
          <p>Data pemesanan belum dapat dimuat. Silakan coba lagi.</p>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Coba lagi
          </Button>
        </div>
      )}
      <DataTable
        loading={isPending || search.trim() !== debouncedSearch}
        data={data?.items || []}
        serverSide
        totalCount={data?.total ?? 0}
        paginationState={pagination}
        onPaginationChange={(page, pageSize) => setPagination({ pageIndex: page - 1, pageSize })}
        sortingState={sorting}
        onSortChange={(next) => {
          setSorting(next);
          resetPage();
        }}
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value.slice(0, 200));
          resetPage();
        }}
        columns={columns}
        enableRowSelection={false}
        getRowId={(row) => row.id}
        searchPlaceholder="Cari invoice atau pelanggan..."
        columnVisibilityLabel="Kolom"
        columnVisibilityStorageKey={`quantum:booking-columns:${courtSport || 'all'}`}
        rightActions={
          <div className="flex flex-wrap items-center gap-2">
            <BookingDateFilter
              value={dateRange}
              onChange={(range) => {
                setDateRange(range);
                resetPage();
              }}
            />
            <div className="flex items-center gap-2">
              <label htmlFor="checkout-filter" className="sr-only">
                Jenis pemesanan
              </label>
              <Select
                value={checkoutType}
                onValueChange={(value) => {
                  setCheckoutType(value);
                  resetPage();
                }}
              >
                <SelectTrigger id="checkout-filter" className="h-9 w-48 rounded-lg shadow-none">
                  <SelectValue placeholder="Semua pemesanan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua pemesanan</SelectItem>
                  <SelectItem value="regular">Reguler</SelectItem>
                  <SelectItem value="membership">Membership</SelectItem>
                  <SelectItem value="coach_training">Training Coach</SelectItem>
                  <SelectItem value="event">Event</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button
              variant="outline"
              size="sm"
              disabled={search.trim() !== debouncedSearch}
              onClick={async () => {
                try {
                  const blob = await exportBookingsApi(exportParams);
                  const url = window.URL.createObjectURL(new Blob([blob]));
                  const link = document.createElement('a');
                  link.href = url;
                  const filename = `bookings-export-${new Date().toISOString().split('T')[0]}.xlsx`;
                  link.setAttribute('download', filename);
                  document.body.appendChild(link);
                  link.click();
                  link.remove();
                  window.URL.revokeObjectURL(url);
                  toast.success('Export Successful', {
                    description: 'Bookings data has been exported successfully.'
                  });
                } catch (error) {
                  console.error('Bookings export failed:', error);
                  toast.error('Export Failed', {
                    description: 'Failed to export bookings. Please try again.'
                  });
                }
              }}
              className="h-9 justify-start rounded-lg shadow-none"
            >
              <IconFileExcel className="mr-2 h-4 w-4" />
              Export
            </Button>
          </div>
        }
        addButton={
          <Button asChild className="h-9 rounded-lg">
            <Link
              href={`/admin/booking-lapangan${courtSport ? `?courtSport=${courtSport}` : ''}`}
              prefetch
            >
              <IconPlus />
              Tambah booking
            </Link>
          </Button>
        }
      />
    </div>
  );
};
export default BookingTable;
