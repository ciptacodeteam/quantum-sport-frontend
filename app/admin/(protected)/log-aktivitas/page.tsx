'use client';
import { DataTable } from '@/components/ui/data-table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import type { ColumnDef } from '@tanstack/react-table';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { adminApi } from '@/lib/adminApi';
import { useAdminCourtSports } from '@/hooks/useAdminCourtSports';
import { useRoleAccess } from '@/hooks/useRoleAccess';
import { formatBookingDate } from '@/lib/booking-display';
import { Button } from '@/components/ui/button';

type Activity = {
  id: string;
  createdAt: string;
  source: string;
  event: string;
  actorType: string;
  actorId: string | null;
  actorName: string | null;
  path: string;
  target: string | null;
  details: { previousPrice?: number; newPrice?: number } | null;
  method: string | null;
  status: number | null;
  branchId: string | null;
};
type Page = { items: Activity[]; total: number; page: number; limit: number };

const columns: ColumnDef<Activity>[] = [
  {
    header: 'Waktu (WIB)',
    cell: ({ row: { original: item } }) =>
      formatBookingDate(item.createdAt, 'DD MMM YYYY, HH:mm:ss')
  },
  {
    header: 'Sumber',
    cell: ({ row: { original: item } }) =>
      item.source === 'ADMIN' ? 'Admin' : item.source === 'SYSTEM' ? 'Integrasi' : 'Website'
  },
  {
    header: 'Pelaku',
    cell: ({ row: { original: item } }) => (
      <>
        {item.actorName ||
          (item.actorType === 'INTEGRATION'
            ? 'Integrasi'
            : item.actorType === 'ANONYMOUS'
              ? 'Pengunjung'
              : item.actorId || 'Tidak diketahui')}
        <span className="text-muted-foreground block text-xs">
          {item.actorType === 'STAFF' ? 'Staf' : item.actorType === 'CUSTOMER' ? 'Pelanggan' : ''}
        </span>
      </>
    )
  },
  {
    header: 'Aktivitas',
    cell: ({ row: { original: item } }) =>
      item.event === 'PAGE_VIEW' ? 'Buka halaman' : item.event === 'CLICK' ? 'Klik' : 'Operasi'
  },
  {
    header: 'Halaman / operasi',
    cell: ({ row: { original: item } }) => (
      <div className="max-w-md min-w-48 break-all whitespace-normal">
        {item.method && `${item.method} `}
        {item.path}
        {item.target && <span className="text-muted-foreground block text-xs">{item.target}</span>}
        {item.details?.previousPrice !== undefined && item.details.newPrice !== undefined && (
          <span className="block text-xs">
            Harga: Rp {item.details.previousPrice.toLocaleString('id-ID')} → Rp{' '}
            {item.details.newPrice.toLocaleString('id-ID')}
          </span>
        )}
      </div>
    )
  },
  {
    header: 'Hasil',
    cell: ({ row: { original: item } }) =>
      item.status
        ? item.status < 400
          ? `Berhasil (${item.status})`
          : `Gagal (${item.status})`
        : '—'
  }
];

export default function ActivityLogPage() {
  const { hasAccess, isLoading } = useRoleAccess({ allowedRoles: ['ADMIN'] });
  const { branchId } = useAdminCourtSports();
  const params = useSearchParams();
  const [pagination, setPagination] = useState(() => {
    const page = Number(params.get('page'));
    const limit = Number(params.get('limit'));
    return {
      pageIndex: Number.isInteger(page) && page >= 1 && page <= 100000 ? page - 1 : 0,
      pageSize: [10, 20, 30, 40, 50].includes(limit) ? limit : 10
    };
  });
  const page = pagination.pageIndex + 1;
  const limit = pagination.pageSize;
  const [source, setSource] = useState('');
  const [event, setEvent] = useState('');
  const query = useQuery({
    queryKey: ['admin', 'activity-logs', branchId, page, limit, source, event],
    enabled: hasAccess,
    queryFn: async () =>
      (
        await adminApi.get('/activity-logs', {
          params: { page, limit, ...(source && { source }), ...(event && { event }) }
        })
      ).data.data as Page
  });
  if (isLoading || !hasAccess) return null;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Log Aktivitas</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Aktivitas website dan dashboard mulai dicatat setelah fitur diaktifkan.
        </p>
      </div>

      {query.isError && (
        <div role="alert" className="flex items-center gap-3 text-sm">
          <p>Log aktivitas belum dapat dimuat.</p>
          <Button variant="outline" onClick={() => void query.refetch()}>
            Coba lagi
          </Button>
        </div>
      )}
      <div className="[&_thead]:bg-muted/50 min-w-0 [&_th]:text-xs">
        <DataTable
          columns={columns}
          data={query.data?.items ?? []}
          loading={query.isPending}
          getRowId={(item) => item.id}
          enableGlobalSearch={false}
          enableRowSelection={false}
          enableColumnVisibility={false}
          serverSide
          totalCount={query.data?.total ?? 0}
          paginationState={pagination}
          onPaginationChange={(next, size) =>
            setPagination({ pageIndex: next - 1, pageSize: size })
          }
          rightActions={
            <span className="text-muted-foreground text-sm">
              {query.data?.total.toLocaleString('id-ID') ?? '—'} aktivitas
            </span>
          }
          addButton={
            <>
              <div className="flex items-center gap-2">
                <label htmlFor="activity-source" className="text-sm font-medium">
                  Sumber
                </label>
                <Select
                  value={source || 'all'}
                  onValueChange={(value) => {
                    setSource(value === 'all' ? '' : value);
                    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
                  }}
                >
                  <SelectTrigger
                    id="activity-source"
                    aria-label="Sumber aktivitas"
                    className="h-9 w-48 rounded-lg shadow-none"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua</SelectItem>
                    <SelectItem value="WEB">Website</SelectItem>
                    <SelectItem value="SYSTEM">Integrasi</SelectItem>
                    <SelectItem value="ADMIN">Dashboard admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="activity-event" className="text-sm font-medium">
                  Jenis
                </label>
                <Select
                  value={event || 'all'}
                  onValueChange={(value) => {
                    setEvent(value === 'all' ? '' : value);
                    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
                  }}
                >
                  <SelectTrigger
                    id="activity-event"
                    aria-label="Jenis aktivitas"
                    className="h-9 w-48 rounded-lg shadow-none"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua</SelectItem>
                    <SelectItem value="PAGE_VIEW">Kunjungan halaman</SelectItem>
                    <SelectItem value="CLICK">Klik</SelectItem>
                    <SelectItem value="ACTION">Operasi</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          }
        />
      </div>
    </div>
  );
}
