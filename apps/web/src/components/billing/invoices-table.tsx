import { useState } from 'react';
import { Receipt } from 'lucide-react';
import type { BillingInvoiceView } from '@chumbaq/shared';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { INVOICES_PAGE_SIZE, useInvoices } from '@/hooks/use-billing';
import { formatPaise, safeProviderUrl } from '@/lib/billing-format';
import { TableCard } from '@/components/table-card';
import { EmptyState } from '@/components/empty-state';
import { Pagination } from '@/components/pagination';
import { QueryError } from '@/components/query-error';
import { TableLoading } from '@/components/loading';
import { formatDate } from '@/lib/format';
import { humanise } from '@/lib/labels';

const day = (iso: string | null) => (iso ? formatDate(iso) : null);

/** Paise as rupees; another currency (never one of our prices) as its minor units and code. */
function money(paise: number, currency: string): string {
  return currency.trim() === 'INR' ? formatPaise(paise) : `${paise} ${currency} (minor units)`;
}

function period(invoice: BillingInvoiceView): string {
  const start = day(invoice.periodStart);
  const end = day(invoice.periodEnd);
  if (start && end) return `${start} to ${end}`;
  return start ?? end ?? '—';
}

/** The provider's invoice page, in a new tab; nothing for anything but an https link. */
function InvoiceLink({ url }: { url: string | null }) {
  const href = safeProviderUrl(url);
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-sm underline underline-offset-4">
      View
    </a>
  );
}

/** The account's invoices from the provider, newest first, each opening the provider's own page. */
export function InvoicesTable() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error, refetch } = useInvoices(page);

  if (isLoading) {
    return (
      <TableCard title="Invoices">
        <TableLoading columns={5} />
      </TableCard>
    );
  }
  if (error) {
    return (
      <TableCard title="Invoices">
        <div className="p-4">
          <QueryError error={error} onRetry={() => refetch()} what="your invoices" />
        </div>
      </TableCard>
    );
  }
  if (!data || data.meta.total === 0) {
    return (
      <TableCard title="Invoices">
        <EmptyState icon={Receipt} title="No invoices yet." description="They appear here after your first payment." />
      </TableCard>
    );
  }
  // No tax column when nothing listed carries any: untaxed prices are charged as shown.
  const showTax = data.data.some((invoice) => invoice.taxPaise > 0);

  return (
    <TableCard
      title="Invoices"
      footer={<Pagination page={page} pageSize={INVOICES_PAGE_SIZE} total={data.meta.total} onPageChange={setPage} />}
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Invoice</TableHead>
            <TableHead>Period</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            {showTax && <TableHead className="text-right">GST</TableHead>}
            <TableHead>Status</TableHead>
            <TableHead className="sr-only">Link</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.data.map((invoice) => (
            <TableRow key={invoice.id}>
              <TableCell className="font-mono text-xs">{invoice.number ?? day(invoice.issuedAt) ?? '—'}</TableCell>
              <TableCell>{period(invoice)}</TableCell>
              <TableCell className="text-right tabular-nums">{money(invoice.amountPaise, invoice.currency)}</TableCell>
              {showTax && (
                <TableCell className="text-right tabular-nums">{money(invoice.taxPaise, invoice.currency)}</TableCell>
              )}
              <TableCell>
                <Badge variant={invoice.status === 'paid' ? 'secondary' : 'outline'}>{humanise(invoice.status)}</Badge>
              </TableCell>
              <TableCell>
                <InvoiceLink url={invoice.shortUrl} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  );
}
