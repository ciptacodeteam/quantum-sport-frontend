import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: [{ id: '1', number: 'INV-001' }], isPending: false })
}));
vi.mock('@/queries/admin/invoice', () => ({ adminInvoicesQueryOptions: () => ({}) }));
vi.mock('@/components/ui/data-table', () => ({
  DataTable: ({ data }: { data: { number: string }[] }) => <div>{data[0]?.number}</div>
}));

import InvoiceTable from './InvoiceTable';

afterEach(cleanup);

it('passes loaded invoices to the transaction table', () => {
  render(<InvoiceTable />);
  expect(screen.getByText('INV-001')).toBeInTheDocument();
});
