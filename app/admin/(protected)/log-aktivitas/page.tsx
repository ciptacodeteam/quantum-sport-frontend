'use client';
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

export default function ActivityLogPage() {
  const { hasAccess, isLoading } = useRoleAccess({ allowedRoles: ['ADMIN'] });
  const { branchId } = useAdminCourtSports();
  const [page, setPage] = useState(1);
  const [source, setSource] = useState('');
  const [event, setEvent] = useState('');
  const query = useQuery({
    queryKey: ['admin', 'activity-logs', branchId, page, source, event],
    enabled: hasAccess,
    queryFn: async () =>
      (
        await adminApi.get('/activity-logs', {
          params: { page, ...(source && { source }), ...(event && { event }) }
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
      <div className="flex flex-wrap gap-3">
        <label className="text-sm">
          Sumber{' '}
          <select
            aria-label="Sumber aktivitas"
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              setPage(1);
            }}
            className="bg-background ml-2 rounded border p-2"
          >
            <option value="">Semua</option>
            <option value="WEB">Website</option>
            <option value="SYSTEM">Integrasi</option>
            <option value="ADMIN">Dashboard admin</option>
          </select>
        </label>
        <label className="text-sm">
          Jenis{' '}
          <select
            aria-label="Jenis aktivitas"
            value={event}
            onChange={(e) => {
              setEvent(e.target.value);
              setPage(1);
            }}
            className="bg-background ml-2 rounded border p-2"
          >
            <option value="">Semua</option>
            <option value="PAGE_VIEW">Kunjungan halaman</option>
            <option value="CLICK">Klik</option>
            <option value="ACTION">Operasi</option>
          </select>
        </label>
      </div>
      {query.isPending ? (
        <p role="status">Memuat log aktivitas...</p>
      ) : query.isError ? (
        <div role="alert">
          <p>Log aktivitas belum dapat dimuat.</p>
          <Button variant="outline" onClick={() => void query.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[750px] text-left text-sm">
              <thead className="bg-muted/40">
                <tr>
                  {[
                    'Waktu (WIB)',
                    'Sumber',
                    'Pelaku',
                    'Aktivitas',
                    'Halaman / operasi',
                    'Hasil'
                  ].map((label) => (
                    <th key={label} className="p-3 font-medium">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {query.data.items.map((item) => (
                  <tr key={item.id} className="border-t">
                    <td className="p-3 whitespace-nowrap">
                      {formatBookingDate(item.createdAt, 'DD MMM YYYY, HH:mm:ss')}
                    </td>
                    <td className="p-3">
                      {item.source === 'ADMIN'
                        ? 'Admin'
                        : item.source === 'SYSTEM'
                          ? 'Integrasi'
                          : 'Website'}
                    </td>
                    <td className="p-3">
                      {item.actorName ||
                        (item.actorType === 'INTEGRATION'
                          ? 'Integrasi'
                          : item.actorType === 'ANONYMOUS'
                            ? 'Pengunjung'
                            : item.actorId || 'Tidak diketahui')}
                      <span className="text-muted-foreground block text-xs">
                        {item.actorType === 'STAFF'
                          ? 'Staf'
                          : item.actorType === 'CUSTOMER'
                            ? 'Pelanggan'
                            : ''}
                      </span>
                    </td>
                    <td className="p-3">
                      {item.event === 'PAGE_VIEW'
                        ? 'Buka halaman'
                        : item.event === 'CLICK'
                          ? 'Klik'
                          : 'Operasi'}
                    </td>
                    <td className="p-3 break-all">
                      {item.method && `${item.method} `}
                      {item.path}
                      {item.target && (
                        <span className="text-muted-foreground block text-xs">{item.target}</span>
                      )}
                      {item.details?.previousPrice !== undefined &&
                        item.details.newPrice !== undefined && (
                          <span className="block text-xs">
                            Harga: Rp {item.details.previousPrice.toLocaleString('id-ID')} → Rp{' '}
                            {item.details.newPrice.toLocaleString('id-ID')}
                          </span>
                        )}
                    </td>
                    <td className="p-3">
                      {item.status
                        ? item.status < 400
                          ? `Berhasil (${item.status})`
                          : `Gagal (${item.status})`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!query.data.items.length && (
              <p className="text-muted-foreground p-6 text-sm">Belum ada aktivitas.</p>
            )}
          </div>
          <div className="flex items-center justify-between gap-3 text-sm">
            <span>{query.data.total} aktivitas</span>
            <div className="flex items-center gap-2">
              <Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Sebelumnya
              </Button>
              <span>Halaman {page}</span>
              <Button
                variant="outline"
                disabled={page * query.data.limit >= query.data.total}
                onClick={() => setPage(page + 1)}
              >
                Berikutnya
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
