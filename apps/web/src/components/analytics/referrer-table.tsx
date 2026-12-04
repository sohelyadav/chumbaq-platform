import { Link2 } from 'lucide-react';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { useLinkReferrers } from '@/hooks/use-analytics';
import { formatNumber, formatPercent } from '@/lib/format';

interface ReferrerTableProps {
  linkId: string;
}

export function ReferrerTable({ linkId }: ReferrerTableProps) {
  const { data, isLoading, error, refetch } = useLinkReferrers(linkId);

  if (isLoading) {
    return <Skeleton className="h-64 rounded-lg" />;
  }

  if (error && !data) {
    return <QueryError error={error} onRetry={() => refetch()} what="referrers" />;
  }

  if (!data || data.length === 0) {
    return <EmptyState icon={Link2} title="No referrer data available" />;
  }

  const total = data.reduce((sum, r) => sum + r.count, 0);

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Referrer</TableHead>
          <TableHead className="text-right">Clicks</TableHead>
          <TableHead className="text-right">Share</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map((entry) => (
          <TableRow key={entry.referrer}>
            <TableCell className="font-medium">
              {entry.referrer || 'Direct / Unknown'}
            </TableCell>
            <TableCell className="text-right tabular-nums">{formatNumber(entry.count)}</TableCell>
            <TableCell className="text-right tabular-nums text-muted-foreground">
              {formatPercent(entry.count, total)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
