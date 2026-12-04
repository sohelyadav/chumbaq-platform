import { useState, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  MousePointerClick, Users, Store, Smartphone, TrendingUp, BarChart3, Globe, Link2, Share2,
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell,
} from '@/components/ui/table';
import {
  useProjectAnalyticsSummary,
  useProjectTimeseries,
  useProjectDevices,
  useProjectGeo,
  useProjectReferrers,
  useProjectDashboardStats,
} from '@/hooks/use-analytics';
import { Page, PageHeader } from '@/components/page';
import { StatGrid, StatCard } from '@/components/stat-card';
import { TableCard } from '@/components/table-card';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { StatLoading } from '@/components/loading';
import { DeviceBreakdownView } from '@/components/analytics/device-breakdown';
import { formatDay, formatNumber, formatPercent } from '@/lib/format';
import { chartTooltipStyle } from '@/components/analytics/chart-style';

const ranges = [
  { label: '7d', days: 7, granularity: 'day' as const },
  { label: '30d', days: 30, granularity: 'day' as const },
  { label: '90d', days: 90, granularity: 'week' as const },
];

export default function ProjectAnalyticsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [rangeIdx, setRangeIdx] = useState(1);
  const range = ranges[rangeIdx];

  const { start, end } = useMemo(() => {
    const now = new Date();
    return { start: new Date(now.getTime() - range.days * 24 * 60 * 60 * 1000).toISOString(), end: now.toISOString() };
  }, [range.days]);

  const summaryQ = useProjectAnalyticsSummary(projectId);
  const tsQ = useProjectTimeseries(projectId, start, end, range.granularity);
  const devicesQ = useProjectDevices(projectId);
  const geoQ = useProjectGeo(projectId);
  const referrersQ = useProjectReferrers(projectId);
  const dashQ = useProjectDashboardStats(projectId!);
  const { data: summary } = summaryQ;
  const { data: timeseries } = tsQ;
  const { data: devices } = devicesQ;
  const { data: geo } = geoQ;
  const { data: referrers } = referrersQ;
  const { data: dashStats } = dashQ;

  const chartData = (timeseries || []).map((point) => ({
    ...point,
    label: formatDay(point.date),
  }));

  const referrerTotal = referrers?.reduce((sum, r) => sum + r.count, 0) || 0;
  const geoTotal = geo?.countries?.reduce((sum, c) => sum + c.count, 0) || 0;

  return (
    <Page>
      <PageHeader title="Analytics" description="Project-wide performance metrics across all links." />

      {summaryQ.isLoading ? (
        <StatLoading count={5} />
      ) : summaryQ.error && !summaryQ.data ? (
        <QueryError error={summaryQ.error} onRetry={() => summaryQ.refetch()} what="analytics" />
      ) : summary ? (
        <StatGrid className="lg:grid-cols-5">
          <StatCard label="Total clicks" value={formatNumber(summary.totalClicks)} icon={MousePointerClick} />
          <StatCard label="Unique visitors" value={formatNumber(summary.uniqueVisitors)} icon={Users} />
          <StatCard label="Store redirects" value={formatNumber(summary.storeRedirects)} icon={Store} />
          <StatCard label="Installs" value={formatNumber(summary.matchedInstalls)} icon={Smartphone} />
          <StatCard label="Conversion rate" value={formatPercent(summary.conversionRate, 1)} icon={TrendingUp} />
        </StatGrid>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Click trends</CardTitle>
          <CardAction>
            <Tabs value={String(rangeIdx)} onValueChange={(v) => setRangeIdx(Number(v))}>
              <TabsList switcher>
                {ranges.map((r, i) => (
                  <TabsTrigger key={r.label} value={String(i)}>
                    {r.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </CardAction>
        </CardHeader>
        <CardContent>
          <div className="h-[280px]">
            {tsQ.isLoading ? (
              <Skeleton className="h-full rounded-lg" />
            ) : tsQ.error && !tsQ.data ? (
              <QueryError error={tsQ.error} onRetry={() => tsQ.refetch()} what="click trends" />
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
                  <Tooltip contentStyle={chartTooltipStyle} />
                  <Area type="monotone" dataKey="clicks" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.1} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Devices & browsers</CardTitle>
          </CardHeader>
          <CardContent>
            {devicesQ.isLoading ? (
              <Skeleton className="h-64 rounded-lg" />
            ) : devicesQ.error && !devicesQ.data ? (
              <QueryError error={devicesQ.error} onRetry={() => devicesQ.refetch()} what="device data" />
            ) : !devices || devices.deviceTypes.length === 0 ? (
              <EmptyState icon={Smartphone} title="No device data" />
            ) : (
              <DeviceBreakdownView data={devices} className="lg:grid-cols-1" />
            )}
          </CardContent>
        </Card>

        <TableCard title="Geographic distribution">
          {geoQ.isLoading ? (
            <Skeleton className="m-6 h-64 rounded-lg" />
          ) : geoQ.error && !geoQ.data ? (
            <div className="p-6">
              <QueryError error={geoQ.error} onRetry={() => geoQ.refetch()} what="geographic data" />
            </div>
          ) : !geo || geo.countries.length === 0 ? (
            <EmptyState icon={Globe} title="No geographic data" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Country</TableHead>
                  <TableHead className="text-right">Clicks</TableHead>
                  <TableHead className="text-right">Share</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {geo.countries.slice(0, 10).map((entry) => (
                  <TableRow key={entry.code || entry.name}>
                    <TableCell className="font-medium">
                      {entry.name}
                      {entry.code && <span className="ml-1.5 text-xs text-muted-foreground">{entry.code}</span>}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(entry.count)}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {formatPercent(entry.count, geoTotal)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <TableCard title="Top referrers" description="Where your traffic is coming from">
          {referrersQ.isLoading ? (
            <Skeleton className="m-6 h-48 rounded-lg" />
          ) : referrersQ.error && !referrersQ.data ? (
            <div className="p-6">
              <QueryError error={referrersQ.error} onRetry={() => referrersQ.refetch()} what="referrers" />
            </div>
          ) : !referrers || referrers.length === 0 ? (
            <EmptyState icon={Share2} title="No referrer data" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Referrer</TableHead>
                  <TableHead className="text-right">Clicks</TableHead>
                  <TableHead className="text-right">Share</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {referrers.slice(0, 10).map((entry) => (
                  <TableRow key={entry.referrer}>
                    <TableCell className="max-w-[200px] truncate font-medium">{entry.referrer || 'Direct'}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(entry.count)}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {formatPercent(entry.count, referrerTotal)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableCard>

        <TableCard
          title="Top performing links"
          description="By total clicks"
          actions={
            <Button variant="ghost" size="sm" asChild>
              <Link to={`/projects/${projectId}/links`}>View all</Link>
            </Button>
          }
        >
          {dashQ.isLoading ? (
            <Skeleton className="m-6 h-48 rounded-lg" />
          ) : dashQ.error && !dashQ.data ? (
            <div className="p-6">
              <QueryError error={dashQ.error} onRetry={() => dashQ.refetch()} what="top links" />
            </div>
          ) : dashStats?.topLinks && dashStats.topLinks.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Link</TableHead>
                  <TableHead className="text-right">Clicks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dashStats.topLinks.map((link) => (
                  <TableRow key={link.id}>
                    <TableCell>
                      <Link to={`/projects/${projectId}/links/${link.id}`} className="text-sm font-medium hover:underline">
                        {link.title || link.shortCode}
                      </Link>
                      <p className="font-mono text-xs text-muted-foreground">{link.shortCode}</p>
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{formatNumber(link.clicks)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState icon={Link2} title="No links yet" />
          )}
        </TableCard>
      </div>
    </Page>
  );
}
