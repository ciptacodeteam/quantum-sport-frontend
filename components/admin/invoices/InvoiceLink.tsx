'use client';

import Link from 'next/link';
import { FileDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useHasRole } from '@/hooks/useRoleAccess';

export default function InvoiceLink({ id }: { id?: string | null }) {
  const canDownload = useHasRole(['CASHIER']);
  if (!id) return null;
  return (
    <Button asChild variant="outline">
      <Link href={`/admin/kelola-transaksi/${id}`} target="_blank" rel="noopener noreferrer">
        <FileDown aria-hidden="true" /> {canDownload ? 'Lihat & unduh invoice' : 'Buka detail invoice'}
      </Link>
    </Button>
  );
}
