'use client';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useHasRole } from '@/hooks/useRoleAccess';
import { createManagementCustomerApi, updateManagementCustomerApi } from '@/api/admin/customer';
import { getApiErrorMessage } from '@/lib/api-error';
import type { Customer } from '@/types/model';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from '@/components/ui/dialog';

export function ManagementCustomerForm({
  customer,
  onSaved
}: {
  customer?: Customer;
  onSaved?: () => void;
}) {
  const allowed = useHasRole(['ADMIN', 'SUPER_ADMIN']);
  const client = useQueryClient();
  const [enabled, setEnabled] = useState(customer?.isManagement ?? !customer);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [from, setFrom] = useState(customer?.managementValidFrom?.slice(0, 10) ?? '');
  const [courtPrice, setCourtPrice] = useState(String(customer?.managementCourtHourlyPrice ?? 0));
  const [coachPrice, setCoachPrice] = useState(String(customer?.managementCoachHourlyPrice ?? 0));
  const [extraPrice, setExtraPrice] = useState(
    String(customer?.managementExtraParticipantHourlyPrice ?? 0)
  );
  const [courtRates, setCourtRates] = useState({
    managementPadelHappyHourlyPrice: String(customer?.managementPadelHappyHourlyPrice ?? 0),
    managementPadelPeakHourlyPrice: String(customer?.managementPadelPeakHourlyPrice ?? 0),
    managementTennisHappyHourlyPrice: String(customer?.managementTennisHappyHourlyPrice ?? 0),
    managementTennisPeakHourlyPrice: String(customer?.managementTennisPeakHourlyPrice ?? 0)
  });
  const validPrices = [courtPrice, coachPrice, extraPrice, ...Object.values(courtRates)].every(
    (value) =>
      /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) <= 2147483647
  );
  const save = useMutation({
    mutationFn: () =>
      customer
        ? updateManagementCustomerApi(customer.id, {
            isManagement: enabled,
            managementCourtHourlyPrice: enabled ? Number(courtPrice) : 0,
            managementCoachHourlyPrice: enabled ? Number(coachPrice) : 0,
            managementExtraParticipantHourlyPrice: enabled ? Number(extraPrice) : 0,
            ...Object.fromEntries(
              Object.entries(courtRates).map(([key, value]) => [key, enabled ? Number(value) : 0])
            ),
            managementValidFrom: from || null,
            managementValidUntil: null
          })
        : createManagementCustomerApi({
            name: name.trim(),
            phone: phone.trim(),
            managementValidFrom: from || null,
            managementValidUntil: null
          }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['admin', 'customers'] });
      toast.success(
        customer ? 'Pengaturan Management diperbarui.' : 'Pelanggan Management berhasil dibuat.'
      );
      onSaved?.();
    }
  });
  if (!allowed) return null;
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (allowed && (!customer || !enabled || validPrices) && !save.isPending) save.mutate();
      }}
    >
      {!customer && (
        <>
          <div className="space-y-2">
            <Label htmlFor="management-name">Nama pelanggan</Label>
            <Input
              id="management-name"
              required
              minLength={3}
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={save.isPending}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="management-phone">Nomor WhatsApp</Label>
            <Input
              id="management-phone"
              type="tel"
              required
              minLength={10}
              maxLength={20}
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="081234567890"
              disabled={save.isPending}
            />
          </div>
        </>
      )}
      {customer && (
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="management-enabled">Pelanggan Management</Label>
          <Switch
            id="management-enabled"
            checked={enabled}
            onCheckedChange={setEnabled}
            disabled={save.isPending}
          />
        </div>
      )}
      <p className="text-muted-foreground text-xs leading-relaxed">
        Harga khusus untuk lapangan dan coaching satuan in-house yang dipesan melalui dashboard
        admin/kasir. Tarif coaching dan booking lapangan biasa diatur terpisah untuk akun ini.
        Booking website, membership, dan paket prabayar mengikuti ketentuan masing-masing.
      </p>
      <div className="max-w-sm">
        <div className="space-y-2">
          <Label htmlFor="management-from">Berlaku mulai (opsional)</Label>
          <Input
            id="management-from"
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            disabled={save.isPending || !enabled}
          />
        </div>
      </div>
      {customer && enabled && (
        <fieldset className="space-y-3 rounded-lg border p-4" disabled={save.isPending}>
          <legend className="px-1 text-sm font-medium">Coaching In-house</legend>
          <p className="text-muted-foreground text-xs">
            Harga lapangan saat coaching dan harga coach berlaku untuk semua lapangan. Rp0 mengikuti
            harga normal. Tarif peserta tambahan berlaku mulai orang kedua; Rp0 mengikuti tarif
            normal.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="management-court-price">Lapangan coaching per jam (Rp)</Label>
              <Input
                id="management-court-price"
                type="number"
                min={0}
                max={2147483647}
                step={1}
                required
                value={courtPrice}
                onChange={(event) => setCourtPrice(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="management-coach-price">Coach In-house per jam (Rp)</Label>
              <Input
                id="management-coach-price"
                type="number"
                min={0}
                max={2147483647}
                step={1}
                required
                value={coachPrice}
                onChange={(event) => setCoachPrice(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="management-extra-price">Peserta tambahan per orang/jam (Rp)</Label>
              <Input
                id="management-extra-price"
                type="number"
                min={0}
                max={2147483647}
                step={1}
                required
                value={extraPrice}
                onChange={(event) => setExtraPrice(event.target.value)}
              />
            </div>
          </div>
          {!validPrices && (
            <p role="alert" className="text-destructive text-xs">
              Isi harga dengan angka bulat mulai dari Rp0.
            </p>
          )}
        </fieldset>
      )}
      {customer && enabled && (
        <fieldset className="space-y-4 rounded-lg border p-4" disabled={save.isPending}>
          <legend className="px-1 text-sm font-medium">
            Booking lapangan biasa (tanpa coaching In-house)
          </legend>
          <p className="text-muted-foreground text-xs">
            Berlaku untuk semua lapangan sesuai olahraga. Jam Happy Hour dan Peak Hour mengikuti
            pengaturan cabang dan tanggal bermain. Rp0 mengikuti harga normal.
          </p>
          {(['PADEL', 'TENNIS'] as const).map((sport) => (
            <div key={sport} className="space-y-3">
              <p className="text-sm font-medium">{sport === 'PADEL' ? 'Padel' : 'Tennis'}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {(['Happy', 'Peak'] as const).map((band) => {
                  const key =
                    `management${sport === 'PADEL' ? 'Padel' : 'Tennis'}${band}HourlyPrice` as keyof typeof courtRates;
                  const id = `management-${sport.toLowerCase()}-${band.toLowerCase()}`;
                  return (
                    <div key={key} className="space-y-2">
                      <Label htmlFor={id}>
                        {sport === 'PADEL' ? 'Padel' : 'Tennis'} · {band} Hour per jam (Rp)
                      </Label>
                      <Input
                        id={id}
                        type="number"
                        min={0}
                        max={2147483647}
                        step={1}
                        required
                        value={courtRates[key]}
                        onChange={(event) =>
                          setCourtRates((current) => ({ ...current, [key]: event.target.value }))
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </fieldset>
      )}
      {save.isError && (
        <p role="alert" className="text-destructive text-sm">
          {getApiErrorMessage(save.error, 'Pengaturan Management belum dapat disimpan.')}
        </p>
      )}
      <Button
        type="submit"
        disabled={
          save.isPending ||
          (customer && enabled && !validPrices) ||
          (!customer && (name.trim().length < 3 || phone.trim().length < 10))
        }
      >
        {save.isPending
          ? 'Menyimpan…'
          : customer
            ? 'Simpan pengaturan Management'
            : 'Buat pelanggan Management'}
      </Button>
    </form>
  );
}
export default function CreateManagementCustomer() {
  const allowed = useHasRole(['ADMIN', 'SUPER_ADMIN']);
  const [open, setOpen] = useState(false);
  if (!allowed) return null;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button onClick={() => setOpen(true)}>Buat pelanggan Management</Button>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Buat pelanggan Management</DialogTitle>
          <DialogDescription>
            Untuk pelanggan baru. Jika nomor sudah terdaftar, aktifkan Management melalui detail
            pelanggan.
          </DialogDescription>
        </DialogHeader>
        <ManagementCustomerForm onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
