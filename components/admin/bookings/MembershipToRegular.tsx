'use client';

import { useState } from 'react';
import { adminPaymentMethodsQueryOptions } from '@/queries/admin/paymentMethod';
import { formatCurrency } from '@/lib/utils';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useIsSuperAdmin } from '@/hooks/useRoleAccess';
import { adminApi } from '@/lib/adminApi';
import { getApiErrorMessage } from '@/lib/api-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import DatePickerInput from '@/components/ui/date-picker-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import dayjs from 'dayjs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from '@/components/ui/dialog';
import { toast } from 'sonner';

export default function MembershipToRegular({
  bookingId,
  corrected = false,
  eligible
}: {
  bookingId: string;
  eligible: boolean;
  corrected?: boolean;
}) {
  const allowed = useIsSuperAdmin();
  const [converted, setConverted] = useState(false);
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: async () =>
      (await adminApi.post(`/bookings/${bookingId}/membership-to-regular`)).data.data as {
        restoredSessions: number;
      },
    onSuccess: async ({ restoredSessions }) => {
      setOpen(false);
      setConverted(true);
      toast.success(`Booking diubah ke reguler. Kuota ${restoredSessions} jam dikembalikan.`);
      await client.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error, 'Koreksi booking gagal.'))
  });
  if (!allowed || !eligible) return null;
  if (corrected || converted) return <CorrectionPayment key={bookingId} bookingId={bookingId} />;
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Ubah membership ke reguler
      </Button>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!mutation.isPending) setOpen(value);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ubah booking ke reguler?</DialogTitle>
            <DialogDescription>
              Kuota membership yang digunakan akan dikembalikan. Invoice awal tetap sama. Setelah
              koreksi, catat pembayaran lapangan manual agar masuk revenue. Koreksi ini hanya untuk
              jadwal yang sudah selesai.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={mutation.isPending} onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button disabled={mutation.isPending} onClick={() => mutation.mutate()}>
              Konfirmasi koreksi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function CorrectionPayment({ bookingId }: { bookingId: string }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState<Date | null | undefined>();
  const [method, setMethod] = useState('');
  const [time, setTime] = useState('');
  const client = useQueryClient();
  const url = `/bookings/${bookingId}/correction-payment`;
  const receipt = useQuery({
    queryKey: ['admin', 'correction-payment', bookingId],
    queryFn: async () => (await adminApi.get(url)).data.data ?? null
  });
  const methods = useQuery({ ...adminPaymentMethodsQueryOptions, enabled: open });
  const offline = (methods.data ?? []).filter(
    (m) =>
      m.isActive &&
      (m.isOffline ||
        ['CASH', 'EDC', 'QRIS_STATIC', 'BANK_TRANSFER_MANUAL'].includes(m.channel ?? ''))
  );
  const save = useMutation({
    mutationFn: (data: FormData) =>
      adminApi.post(url, {
        amount: Number(data.get('amount')),
        paidAt: new Date(`${dayjs(date).format('YYYY-MM-DD')}T${data.get('time')}:00+07:00`).toISOString(),
        paymentMethodId: method
      }),
    onSuccess: async () => {
      setOpen(false);
      toast.success('Pembayaran lapangan tercatat.');
      await client.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Gagal mencatat pembayaran.'));
      void receipt.refetch();
    }
  });
  if (receipt.isPending) return <span>Memeriksa pembayaran…</span>;
  if (receipt.isError)
    return <Button onClick={() => receipt.refetch()}>Coba lagi cek pembayaran</Button>;
  const bill = receipt.data;
  if (bill)
    return (
      <a className="text-primary text-sm underline" href={`/admin/kelola-transaksi/${bill.id}`}>
        Lapangan · {bill.number} · {formatCurrency(bill.total)} · {bill.payment.method.name} ·{' '}
        {new Date(bill.paidAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB{' '}
        {bill.status === 'CANCELLED' && '(Dibatalkan)'}
      </a>
    );
  return (
    <>
      <Button variant="outline" disabled={save.isPending} onClick={() => setOpen(true)}>
        Catat pembayaran lapangan
      </Button>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!save.isPending) setOpen(value);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Catat pembayaran lapangan</DialogTitle>
            <DialogDescription>
              Masukkan hanya uang lapangan yang diterima di luar invoice awal. Jangan sertakan
              ballboy atau layanan lain. Periksa kembali sebelum menyimpan. Hanya satu pembayaran
              per koreksi.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (!save.isPending && date && method) save.mutate(new FormData(event.currentTarget));
            }}
          >
            <label className="block">
              Nominal lapangan (Rp)
              <Input
                name="amount"
                type="number"
                min="1"
                max="2147483647"
                required
              />
            </label>
            <div className="space-y-1">
              <label htmlFor="correction-date">Tanggal diterima (WIB)</label>
              <DatePickerInput id="correction-date" value={date} onValueChange={setDate} minDate={new Date(2000, 0, 1)} />
            </div>
            <label className="block">
              Jam diterima (WIB)
              <Input
                name="time"
                inputMode="numeric"
                placeholder="JJ:MM, contoh 13:59"
                value={time}
                onChange={(event) => {
                  const digits = event.target.value.replace(/\D/g, '').slice(0, 4);
                  setTime(digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits);
                }}
                pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
                title="Masukkan jam yang valid, misalnya 13:59"
                required
              />
            </label>
            <div className="space-y-1">
              <label htmlFor="correction-method">Metode pembayaran</label>
              <Select value={method} onValueChange={setMethod}>
                <SelectTrigger id="correction-method" className="w-full"><SelectValue placeholder="Pilih metode" /></SelectTrigger>
                <SelectContent>
                {offline.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name}
                  </SelectItem>
                ))}
                </SelectContent>
              </Select>
            </div>
            {methods.isError && (
              <Button type="button" onClick={() => methods.refetch()}>
                Muat ulang metode
              </Button>
            )}
            {methods.isSuccess && !offline.length && <p>Tidak ada metode offline aktif.</p>}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={save.isPending}
                onClick={() => setOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={!offline.length || !date || !method || save.isPending}>
                Simpan pembayaran
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
