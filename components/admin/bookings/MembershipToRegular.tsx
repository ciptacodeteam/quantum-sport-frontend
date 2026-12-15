'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useIsSuperAdmin } from '@/hooks/useRoleAccess';
import { adminApi } from '@/lib/adminApi';
import { getApiErrorMessage } from '@/lib/api-error';
import { Button } from '@/components/ui/button';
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
  eligible
}: {
  bookingId: string;
  eligible: boolean;
}) {
  const allowed = useIsSuperAdmin();
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: async () =>
      (await adminApi.post(`/bookings/${bookingId}/membership-to-regular`)).data.data as {
        restoredSessions: number;
      },
    onSuccess: async ({ restoredSessions }) => {
      setOpen(false);
      toast.success(`Booking diubah ke reguler. Kuota ${restoredSessions} jam dikembalikan.`);
      await client.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error, 'Koreksi booking gagal.'))
  });
  if (!allowed || !eligible) return null;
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
              Kuota membership yang digunakan akan dikembalikan. Invoice dan revenue tidak berubah;
              pembayaran lapangan telah dilakukan secara manual. Koreksi ini hanya untuk jadwal yang
              sudah selesai.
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
