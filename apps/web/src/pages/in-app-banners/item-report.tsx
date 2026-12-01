import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Eye, MousePointer, TrendingUp, Image, BarChart3 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiGet, isNotFound } from '@/lib/api';
import { useBannerCategoryDetail, type InAppBanner, type WidgetTimeseriesPoint } from '@/hooks/use-inline-banners';
import { Page, PageHeader } from '@/components/page';
import { StatGrid, StatCard } from '@/components/stat-card';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { PageLoading } from '@/components/loading';
import { formatDateTime, formatDay, formatNumber, formatPercent } from '@/lib/format';
import { humanise } from '@/lib/labels';

const tooltipStyle = {
  backgroundColor: 'var(--card)',
  border: '1px solid var(--border)',
  borderRadius: '0.5rem',
  fontSize: '0.75rem',
};

const RANGES = [
  { label: '7d', days: 7, granularity: 'day' },
  { label: '30d', days: 30, granularity: 'day' },
  { label: '90d', days: 90, granularity: 'week' },
];

function useBannerDetail(bannerId: string | undefined) {
  return useQuery<InAppBanner>({
    queryKey: ['in-app-banner', bannerId],
    queryFn: () => apiGet<InAppBanner>(`/api/in-app-banners/${bannerId}`),
    enabled: !!bannerId,
  });
}

function useBannerTimeseries(
  categoryId: string | undefined,
  start?: string,
  end?: string,
  granularity?: string,
) {
  return useQuery<WidgetTimeseriesPoint[]>({
    queryKey: ['widget-analytics-timeseries', categoryId, start, end, granularity],
    queryFn: () => {
      const params: Record<string, unknown> = {};
      if (start) params.start = start;
      if (end) params.end = end;
      if (granularity) params.granularity = granularity;
      return apiGet<WidgetTimeseriesPoint[]>(
        `/api/banner-categories/${categoryId}/analytics/timeseries`,
        params,
      );
    },
    enabled: !!categoryId,
  });
}

export default function ItemReportPage() {
  const { projectId, type, categoryId, itemId } = useParams<{
    projectId: string;
    type: string;
    categoryId: string;
    itemId: string;
  }>();
  const [rangeIdx, setRangeIdx] = useState(1);
  const range = RANGES[rangeIdx];

  const { data: banner, isLoading, error, refetch } = useBannerDetail(itemId);
  const { data: category } = useBannerCategoryDetail(categoryId);

  // Fixed per range: a new timestamp on every render would be a new query every render.
  const { start, end } = useMemo(() => {
    const now = Date.now();
    return { start: new Date(now - range.days * 86400000).toISOString(), end: new Date(now).toISOString() };
  }, [range.days]);
  const tsQ = useBannerTimeseries(categoryId, start, end, range.granularity);
  const timeseries = tsQ.data;

  const widgetUrl = `/projects/${projectId}/widgets/${type}/${categoryId}`;
  const back = { to: widgetUrl, label: category?.name ?? 'Widget' };

  if (isLoading) return <PageLoading />;

  // A missing, foreign or malformed id is not found; anything else is a failed load.
  if (error && !banner && !isNotFound(error)) {
    return (
      <Page>
        <QueryError error={error} onRetry={() => refetch()} what="this item" />
      </Page>
    );
  }

  if (!banner) {
    return (
      <Page>
        <EmptyState
          icon={Image}
          title="Item not found."
          action={
            <Button variant="outline" asChild>
              <Link to={widgetUrl}>
                <ArrowLeft /> Back to {back.label.toLowerCase()}
              </Link>
            </Button>
          }
        />
      </Page>
    );
  }

  const meta = banner.metadata || {};
  const utmKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  const utmEntries = utmKeys
    .filter((k) => meta[k])
    .map((k) => ({ label: humanise(k.replace('utm_', '')), value: meta[k] as string }));

  return (
    <Page>
      <PageHeader
        title={banner.title}
        description={banner.clickUrl}
        back={back}
        badge={<StatusBadge kind="link" status={banner.isActive ? 'active' : 'inactive'} />}
      />

      {/* Image preview */}
      {banner.imageUrl && (
        <div className="h-40 w-full overflow-hidden rounded-lg bg-muted">
          <img src={banner.imageUrl} alt="" className="h-full w-full object-contain" />
        </div>
      )}

      <StatGrid className="lg:grid-cols-3">
        <StatCard label="Impressions" icon={Eye} value={formatNumber(banner.impressions)} />
        <StatCard label="Clicks" icon={MousePointer} value={formatNumber(banner.clicks)} />
        <StatCard label="CTR" icon={TrendingUp} value={formatPercent(banner.clicks, banner.impressions)} />
      </StatGrid>

      {/* Performance chart — shows widget-level traffic (per-item timeseries not yet available) */}
      <Card>
        <CardHeader>
          <CardTitle>Widget performance</CardTitle>
          <CardDescription>Aggregate traffic for the entire widget</CardDescription>
          <CardAction>
            <Tabs value={String(rangeIdx)} onValueChange={(v) => setRangeIdx(Number(v))}>
              <TabsList>
                {RANGES.map((r, i) => (
                  <TabsTrigger key={r.label} value={String(i)}>
                    {r.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </CardAction>
        </CardHeader>
        <CardContent>
          <div className="h-56">
            {tsQ.isLoading ? (
              <Skeleton className="h-full rounded-lg" />
            ) : tsQ.error && !timeseries ? (
              <QueryError error={tsQ.error} onRetry={() => tsQ.refetch()} what="widget performance" />
            ) : timeseries && timeseries.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={timeseries}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                    tickFormatter={(d) => formatDay(d)}
                  />
                  <YAxis tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => formatDay(d)} />
                  <Legend
                    iconSize={8}
                    wrapperStyle={{ fontSize: '12px' }}
                    formatter={(value) => <span className="text-muted-foreground">{value}</span>}
                  />
                  <Bar dataKey="impressions" fill="var(--chart-2)" radius={[4, 4, 0, 0]} name="Impressions" />
                  <Bar dataKey="clicks" fill="var(--chart-3)" radius={[4, 4, 0, 0]} name="Clicks" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState icon={BarChart3} title="No data available for this period" />
            )}
          </div>
        </CardContent>
      </Card>

      {/* UTM breakdown */}
      {utmEntries.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>UTM parameters</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {utmEntries.map((entry) => (
                <div key={entry.label} className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">{entry.label}</p>
                  <p className="mt-0.5 truncate text-sm font-medium">{entry.value}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Schedule info */}
      {(banner.startsAt || banner.expiresAt) && (
        <Card size="sm">
          <CardContent>
            <div className="flex gap-6 text-sm">
              {banner.startsAt && (
                <div>
                  <span className="text-muted-foreground">Starts: </span>
                  <span className="font-medium">{formatDateTime(banner.startsAt)}</span>
                </div>
              )}
              {banner.expiresAt && (
                <div>
                  <span className="text-muted-foreground">Expires: </span>
                  <span className="font-medium">{formatDateTime(banner.expiresAt)}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </Page>
  );
}
