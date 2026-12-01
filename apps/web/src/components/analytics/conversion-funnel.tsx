import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { useLinkAnalytics } from '@/hooks/use-analytics';
import { formatPercent } from '@/lib/format';

interface ConversionFunnelProps {
  linkId: string;
}

export function ConversionFunnel({ linkId }: ConversionFunnelProps) {
  const { data, isLoading, error, refetch } = useLinkAnalytics(linkId);

  if (isLoading) {
    return <Skeleton className="h-64 rounded-lg" />;
  }

  if (error) {
    return <QueryError error={error} onRetry={() => refetch()} what="the conversion funnel" />;
  }

  if (!data || data.totalClicks === 0) {
    return <EmptyState icon={TrendingUp} title="No conversion data available" />;
  }

  const funnelData = [
    { stage: 'Clicks', value: data.totalClicks },
    { stage: 'Store redirects', value: data.storeRedirects },
    { stage: 'Installs', value: data.matchedInstalls },
    { stage: 'Conversions', value: data.conversionsByType.reduce((sum, c) => sum + c.count, 0) },
  ];

  return (
    <div className="space-y-6">
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={funnelData} layout="vertical">
          <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
          <XAxis type="number" tick={{ fill: 'var(--muted-foreground)' }} allowDecimals={false} />
          <YAxis
            type="category"
            dataKey="stage"
            width={120}
            tick={{ fill: 'var(--muted-foreground)' }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--card)',
              border: '1px solid var(--border)',
              borderRadius: '0.5rem',
              fontSize: '0.875rem',
            }}
          />
          <Bar dataKey="value" fill="var(--chart-1)" radius={[0, 4, 4, 0]} />
        </BarChart>
      </ResponsiveContainer>

      {/* Funnel metrics */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg bg-muted p-3 text-center">
          <p className="text-sm text-muted-foreground">Store redirect rate</p>
          <p className="text-lg font-semibold tabular-nums">{formatPercent(data.storeRedirects, data.totalClicks)}</p>
        </div>
        <div className="rounded-lg bg-muted p-3 text-center">
          <p className="text-sm text-muted-foreground">Install rate</p>
          <p className="text-lg font-semibold tabular-nums">{formatPercent(data.matchedInstalls, data.totalClicks)}</p>
        </div>
        <div className="rounded-lg bg-muted p-3 text-center">
          <p className="text-sm text-muted-foreground">Conversion rate</p>
          <p className="text-lg font-semibold tabular-nums">{formatPercent(data.conversionRate, 1)}</p>
        </div>
      </div>
    </div>
  );
}
