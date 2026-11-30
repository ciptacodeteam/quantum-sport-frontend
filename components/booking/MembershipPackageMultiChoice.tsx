import type { ActiveMembership } from '@/hooks/useMembershipDiscount';
import { Checkbox } from '@/components/ui/checkbox';

type Props = {
  memberships?: ActiveMembership[];
  selectedIds: string[];
  usage?: { membershipUserId: string; sessions: number }[];
  onChange: (ids: string[]) => void;
};
export default function MembershipPackageMultiChoice({
  memberships = [],
  selectedIds,
  usage = [],
  onChange
}: Props) {
  if (!memberships.length) return null;
  return (
    <fieldset className="mb-4 space-y-2">
      <legend className="mb-1 text-sm font-medium">Pilih paket yang ingin dipakai</legend>
      <p className="text-muted-foreground text-xs">
        Centang paket jika ingin memakai kuota. Bisa pilih lebih dari satu paket. Kuota dibagi
        otomatis sesuai jam bermain. Slot yang tidak tercakup dibayar reguler.
      </p>
      {memberships.map((pack) => {
        const sessions = usage.find((row) => row.membershipUserId === pack.id)?.sessions ?? 0;
        return (
          <label
            key={pack.id}
            className="flex cursor-pointer items-start gap-3 border border-black/15 p-3 text-sm"
          >
            <Checkbox
              aria-label={`Pakai paket ${pack.membership.name}`}
              checked={selectedIds.includes(pack.id)}
              disabled={pack.remainingSessions <= 0}
              onCheckedChange={(checked) =>
                onChange(
                  checked ? [...selectedIds, pack.id] : selectedIds.filter((id) => id !== pack.id)
                )
              }
            />
            <span className="space-y-1">
              <span className="block font-medium">{pack.membership.name}</span>
              <span className="text-muted-foreground block text-xs">
                Sisa {pack.remainingSessions} sesi · s.d.{' '}
                {new Date(pack.endDate).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' })}
              </span>
              {selectedIds.includes(pack.id) && (
                <span className="block text-xs">
                  {sessions} sesi akan dipakai · sisa setelah booking{' '}
                  {pack.remainingSessions - sessions} sesi
                </span>
              )}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
