import type { ActiveMembership } from '@/hooks/useMembershipDiscount';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';

type Props = {
  memberships?: ActiveMembership[];
  activeMembership: { id: string } | null;
  onChange: (id: string) => void;
  recurring?: boolean;
};

export default function MembershipPackageChoice({
  memberships = [],
  activeMembership,
  onChange,
  recurring
}: Props) {
  if (recurring)
    return (
      <p className="text-muted-foreground mb-3 text-xs">
        Booking rutin memakai kuota paket lama terlebih dahulu, lalu paket baru yang sesuai olahraga
        dan jam bermain. Kuota dipotong saat sesi dimulai.
      </p>
    );
  if (!memberships.length) return null;
  return (
    <div className="mb-3 space-y-1">
      <span className="text-xs font-medium">Pilih paket</span>
      <Select value={activeMembership?.id ?? ''} onValueChange={onChange}>
        <SelectTrigger aria-label="Pilih paket membership" className="w-full">
          <SelectValue placeholder="Pilih paket" />
        </SelectTrigger>
        <SelectContent>
          {memberships.map((pack) => (
            <SelectItem key={pack.id} value={pack.id} disabled={pack.remainingSessions <= 0}>
              {pack.membership.name} · {pack.remainingSessions} sesi · s.d.{' '}
              {new Date(pack.endDate).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' })}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
