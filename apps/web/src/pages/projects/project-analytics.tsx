import { useState, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  MousePointerClick, Users, Store, Smartphone, TrendingUp, BarChart3, Globe, Link2, Share2,
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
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
import { formatDay, formatNumber, formatPercent } from '@/lib/format';

const ranges = [
  { label: '7d', days: 7, granularity: 'day' as const },
  { label: '30d', days: 30, granularity: 'day' as const },
  { label: '90d', days: 90, granularity: 'week' as const },
];

const tooltipStyle = {
  backgroundColor: 'var(--card)',
  border: '1px solid var(--border)',
  borderRadius: '0.5rem',
  fontSize: '0.75rem',
};

// One measure, one hue: the bar's length carries the count.
function BarRows({ title, entries }: { title: string; entries: Array<{ name: string; count: number }> }) {
  const max = Math.max(...entries.map((e) => e.count));
  const total = entries.reduce((s, e) => s + e.count, 0);
  return (
    <div>
      <h4 className="mb-2 text-xs font-medium text-muted-foreground">{title}</h4>
      <div className="space-y-2">
        {entries.map((entry, i) => (
          <div key={entry.name || i}>
            <div className="mb-0.5 flex items-center justify-between text-xs">
              <span className="truncate font-medium">{entry.name || 'Unknown'}</span>
              <span className="tabular-nums text-muted-foreground">
                {formatNumber(entry.count)} ({formatPercent(entry.count, total, 0)})
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full"
                style={{ width: `${max > 0 ? (entry.count / max) * 100 : 0}%`, backgroundColor: 'var(--chart-1)' }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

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

  const pieData = devices?.deviceTypes?.map((d) => ({ name: d.name || 'Unknown', value: d.count })) || [];
  const referrerTotal = referrers?.reduce((sum, r) => sum + r.count, 0) || 0;
  const geoTotal = geo?.countries?.reduce((sum, c) => sum + c.count, 0) || 0;

  return (
    <Page>
      <PageHeader title="Analytics" description="Project-wide performance metrics across all links." />

      {summaryQ.isLoading ? (
        <StatLoading count={5} />
      ) : summaryQ.error ? (
        <QueryError error={summaryQ.error} onRetry={() => summaryQ.refetch()} what="analytics" />
      ) : summary ? (
        <StatGrid className="lg:grid-cols-5">
          <StatCard label="Total Clicks" value={formatNumber(summary.totalClicks)} icon={MousePointerClick} />
          <StatCard label="Unique Visitors" value={formatNumber(summary.uniqueVisitors)} icon={Users} />
          <StatCard label="Store Redirects" value={formatNumber(summary.storeRedirects)} icon={Store} />
          <StatCard label="Installs" value={formatNumber(summary.matchedInstalls)} icon={Smartphone} />
          <StatCard label="Conversion Rate" value={formatPercent(summary.conversionRate, 1)} icon={TrendingUp} />
        </StatGrid>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Click Trends</CardTitle>
          <CardAction>
            <Tabs value={String(rangeIdx)} onValueChange={(v) => setRangeIdx(Number(v))}>
              <TabsList>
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
            ) : tsQ.error ? (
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
                  <Tooltip contentStyle={tooltipStyle} />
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
            <CardTitle>Devices & Browsers</CardTitle>
          </CardHeader>
          <CardContent>
            {devicesQ.isLoading ? (
              <Skeleton className="h-64 rounded-lg" />
            ) : devicesQ.error ? (
              <QueryError error={devicesQ.error} onRetry={() => devicesQ.refetch()} what="device data" />
            ) : !devices || devices.deviceTypes.length === 0 ? (
              <EmptyState icon={Smartphone} title="No device data" />
            ) : (
              <div className="space-y-6">
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={3} dataKey="value">
                      {pieData.map((_, index) => (
                        <Cell key={index} fill={`var(--chart-${(index % 3) + 1})`} stroke="var(--card)" strokeWidth={1} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend iconSize={8} wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
                <BarRows title="Operating System" entries={devices.operatingSystems} />
                <BarRows title="Browser" entries={devices.browsers} />
              </div>
            )}
          </CardContent>
        </Card>

        <TableCard title="Geographic Distribution">
          {geoQ.isLoading ? (
            <Skeleton className="m-4 h-64 rounded-lg" />
          ) : geoQ.error ? (
            <div className="p-4">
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
        <TableCard title="Top Referrers" description="Where your traffic is coming from">
          {referrersQ.isLoading ? (
            <Skeleton className="m-4 h-48 rounded-lg" />
          ) : referrersQ.error ? (
            <div className="p-4">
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
          title="Top Performing Links"
          description="By total clicks"
          actions={
            <Button variant="ghost" size="sm" asChild>
              <Link to={`/projects/${projectId}/links`}>View all</Link>
            </Button>
          }
        >
          {dashQ.isLoading ? (
            <Skeleton className="m-4 h-48 rounded-lg" />
          ) : dashQ.error ? (
            <div className="p-4">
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
