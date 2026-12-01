import { useState, useMemo } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { BarChart3 } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { useLinkTimeseries } from '@/hooks/use-analytics';
import { formatDay } from '@/lib/format';

interface ClicksChartProps {
  linkId: string;
  hideFilters?: boolean;
  rangeIdx?: number;
  onRangeChange?: (idx: number) => void;
}

export const ranges = [
  { label: '7d', days: 7, granularity: 'day' },
  { label: '30d', days: 30, granularity: 'day' },
  { label: '90d', days: 90, granularity: 'week' },
] as const;

export function ClicksChart({ linkId, hideFilters, rangeIdx: externalIdx, onRangeChange }: ClicksChartProps) {
  const [internalIdx, setInternalIdx] = useState(0);
  const rangeIdx = externalIdx ?? internalIdx;
  const setRangeIdx = onRangeChange ?? setInternalIdx;
  const range = ranges[rangeIdx];

  const { start, end } = useMemo(() => {
    const now = new Date();
    return {
      start: new Date(now.getTime() - range.days * 24 * 60 * 60 * 1000).toISOString(),
      end: now.toISOString(),
    };
  }, [range.days]);

  const { data, isLoading, error, refetch } = useLinkTimeseries(linkId, start, end, range.granularity);

  const chartData = (data || []).map((point) => ({
    ...point,
    label: formatDay(point.date),
  }));

  return (
    <div className="flex h-full flex-col">
      {!hideFilters && (
        <Tabs value={String(rangeIdx)} onValueChange={(v) => setRangeIdx(Number(v))} className="mb-4 shrink-0">
          <TabsList switcher>
            {ranges.map((r, i) => (
              <TabsTrigger key={r.label} value={String(i)}>
                {r.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}

      <div className="min-h-[180px] flex-1">
        {isLoading ? (
          <Skeleton className="h-full rounded-lg" />
        ) : error ? (
          <QueryError error={error} onRetry={() => refetch()} what="click data" />
        ) : chartData.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <EmptyState icon={BarChart3} title="No click data for this period" />
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 5, right: 5, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis dataKey="label" tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} tickMargin={4} />
              <YAxis tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} width={40} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--card)',
                  border: '1px solid var(--border)',
                  borderRadius: '0.5rem',
                  fontSize: '0.875rem',
                }}
              />
              <Area
                type="monotone"
                dataKey="clicks"
                stroke="var(--chart-1)"
                fill="var(--chart-1)"
                fillOpacity={0.1}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
