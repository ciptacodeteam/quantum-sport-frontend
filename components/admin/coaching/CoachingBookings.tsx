'use client';
import { useState } from 'react';
import { coachingGroupApi } from '@/api/admin/coachingGroup';
import { Eye } from 'lucide-react';
import CoachingBookingDetail from './CoachingBookingDetail';
import BookingDateFilter from '@/components/admin/bookings/BookingDateFilter';
import { useBookingDateFilter } from '@/hooks/useBookingDateFilter';

import Link from 'next/link';
import CancelCoachDialog from './CancelCoachDialog';
import ReplaceCoachDialog from './ReplaceCoachDialog';
import { useQuery } from '@tanstack/react-query';
import { createColumnHelper } from '@tanstack/react-table';
import { coachingApi, type CoachingBooking } from '@/api/admin/coaching';
import { useHasRole } from '@/hooks/useRoleAccess';
import { useAdminCourtSports } from '@/hooks/useAdminCourtSports';
import { formatScheduleSlotTime } from '@/lib/admin-schedule-time';
import { formatBookingDate } from '@/lib/booking-display';
import { getTwoWordName } from '@/lib/utils';
import { DataTable } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';

export default function CoachingBookings({ kind }: { kind: 'COACH' | 'BALLBOY' }) {
  const [detailId, setDetailId] = useState<string | null>(null);
  const { branchId } = useAdminCourtSports();
  const { dateRange, setDateRange, dateParams } = useBookingDateFilter();
  const [clubFilter, setClubFilter] = useState({ branchId, value: '' });
  const clubId = kind === 'COACH' && clubFilter.branchId === branchId ? clubFilter.value : '';
  const bookingParams = { ...dateParams, ...(clubId ? { coachingGroupId: clubId } : {}) };
  const clubs = useQuery({
    queryKey: ['admin', 'coaching-groups', branchId],
    queryFn: () => coachingGroupApi.list(branchId),
    enabled: kind === 'COACH'
  });
  const canManageCoaches = useHasRole(['SUPER_ADMIN']);
  const canCancelServices = useHasRole(
    kind === 'BALLBOY' ? ['SUPER_ADMIN', 'ADMIN', 'CASHIER'] : ['SUPER_ADMIN', 'CASHIER']
  );
  const query = useQuery({
    queryKey: ['admin', 'coaching', branchId, 'bookings', kind, bookingParams],
    queryFn: () => coachingApi.bookings(kind, bookingParams),
    refetchInterval: 15000
  });
  const col = createColumnHelper<CoachingBooking>();
  const columns = [
    col.accessor('name', { header: kind === 'COACH' ? 'Coach' : 'Ballboy' }),
    ...(kind === 'COACH'
      ? [
          col.accessor('coachingGroupName', {
            header: 'Club',
            cell: ({ getValue }) => getValue() || '-'
          })
        ]
      : []),
    col.display({
      id: 'customer',
      header: 'Pelanggan',
      cell: ({ row }) => <span>{row.original.customer}</span>
    }),
    col.display({
      id: 'time',
      header: 'Tanggal & Jam (WIB)',
      cell: ({ row: { original: r } }) => (
        <div>
          <p>{formatScheduleSlotTime(r.startAt, 'DD MMM YYYY')}</p>
          <p className="text-muted-foreground text-xs">
            {formatScheduleSlotTime(r.startAt)} - {formatScheduleSlotTime(r.endAt)}
          </p>
        </div>
      )
    }),
    col.accessor('court', { header: 'Lapangan' }),
    col.display({
      id: 'price',
      header: 'Harga layanan',
      cell: ({ row }) =>
        row.original.isClubSettled
          ? 'Lunas · Rp 0'
          : `Rp ${row.original.price.toLocaleString('id-ID')}`
    }),
    col.display({
      id: 'status',
      header: 'Status Pemesanan',
      cell: ({ row }) => (
        <div className="space-y-1.5">
          <Badge variant={row.original.status === 'CONFIRMED' ? 'lightSuccess' : row.original.status === 'HOLD' ? 'lightWarning' : 'secondary'}>
            {row.original.status === 'CONFIRMED'
              ? 'Dikonfirmasi'
              : row.original.status === 'HOLD'
                ? 'Menunggu pembayaran'
                : 'Dibatalkan'}
          </Badge>
          {row.original.status === 'HOLD' && row.original.holdExpiresAt && (
            <p className="text-muted-foreground text-xs">
              Batas {formatBookingDate(row.original.holdExpiresAt, 'DD MMM, HH:mm')} WIB
            </p>
          )}
        </div>
      )
    }),
    ...(kind === 'COACH'
      ? [
          col.display({
            id: 'clubSettlement',
            header: 'Lunas ke Club',
            cell: ({ row }) => (
              <Badge variant={row.original.isClubSettled ? 'lightSuccess' : 'lightWarning'}>
                {row.original.isInHouse
                  ? 'In-house'
                  : row.original.isClubSettled
                    ? 'Lunas ke Club'
                    : 'Belum lunas ke Club'}
              </Badge>
            )
          })
        ]
      : []),
    col.accessor('createdAt', {
      header: 'Dibuat Pada',
      cell: ({ row, getValue }) => (
        <div className="flex flex-col">
          <span className="text-muted-foreground text-xs">
            {row.original.cashier
              ? `Kasir: ${getTwoWordName(row.original.cashier.name)}`
              : 'Online'}
          </span>
          <span>{getValue() ? formatBookingDate(getValue()!, 'DD/MM/YYYY HH:mm') : '-'}</span>
        </div>
      )
    }),
    col.display({
      id: 'action',
      header: 'Aksi',
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={`Lihat detail ${row.original.name}`}
            title="Lihat detail pemesanan"
            onClick={() => setDetailId(row.original.id)}
          >
            <Eye aria-hidden="true" />
          </Button>
          {kind === 'COACH' && canManageCoaches && !row.original.isInHouse && (
            <>
              <ReplaceCoachDialog
                iconOnly
                bookingCoachId={row.original.id}
                currentName={row.original.name}
                startAt={row.original.startAt}
                status={row.original.status}
              />
            </>
          )}
          {canCancelServices && !row.original.isInHouse && (
            <CancelCoachDialog
              kind={kind}
              iconOnly
              bookingCoachId={row.original.id}
              currentName={row.original.name}
              startAt={row.original.startAt}
              status={row.original.status}
            />
          )}
        </div>
      )
    })
  ];
  const detail = query.data?.find((item) => item.id === detailId);
  return (
    <main className="space-y-6">
      <CoachingBookingDetail booking={detail} kind={kind} onClose={() => setDetailId(null)} />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">
            Pemesanan {kind === 'COACH' ? 'Coach' : 'Ballboy'}
          </h1>
          <p className="text-muted-foreground mt-2 text-sm">
            500 pemesanan terbaru. Buka detail untuk melihat informasi pelanggan dan invoice.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/schedule">Buka Schedule</Link>
        </Button>
      </div>
      {query.isError ? (
        <div role="alert">
          <p>Pemesanan belum dapat dimuat.</p>
          <Button onClick={() => void query.refetch()}>Coba lagi</Button>
        </div>
      ) : (
        <DataTable
          data={query.data ?? []}
          columns={columns}
          loading={query.isPending}
          enableRowSelection={false}
          enableColumnVisibility={false}
          rightActions={
            <div className="flex flex-wrap items-center gap-2">
              {kind === 'COACH' && (
                <div className="flex items-center gap-2">
                  <label htmlFor="coaching-bookings-club" className="text-sm">
                    Club
                  </label>
                  <Select
                    value={clubId || 'all'}
                    onValueChange={(value) =>
                      setClubFilter({ branchId, value: value === 'all' ? '' : value })
                    }
                    disabled={clubs.isPending || clubs.isError}
                  >
                    <SelectTrigger
                      id="coaching-bookings-club"
                      className="bg-background min-w-44 gap-4"
                    >
                      <SelectValue placeholder="Semua club" />
                    </SelectTrigger>
                    <SelectContent align="start">
                      <SelectItem value="all">Semua club</SelectItem>
                      {clubs.data?.map((club) => (
                        <SelectItem key={club.id} value={club.id}>
                          {club.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {clubs.isError && (
                    <Button variant="outline" onClick={() => void clubs.refetch()}>
                      Muat ulang club
                    </Button>
                  )}
                </div>
              )}
              <BookingDateFilter value={dateRange} onChange={setDateRange} />
            </div>
          }
        />
      )}
    </main>
  );
}
