import { useState, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { Activity, ChevronDown, ChevronRight } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { humanise } from '@/lib/labels';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell,
} from '@/components/ui/table';
import {
  SelectRoot as Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { useProjectEvents, useEventNames, useEventVolume, useEventBreakdown } from '@/hooks/use-events';
import { TableCard } from '@/components/table-card';
import { Page, PageHeader } from '@/components/page';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { TableLoading } from '@/components/loading';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateTime, formatDay, formatNumber } from '@/lib/format';

const PAGE_SIZE = 30;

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

export default function EventExplorerPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [rangeIdx, setRangeIdx] = useState(1);
  const [eventFilter, setEventFilter] = useState('');
  const [page, setPage] = useState(1);
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const range = ranges[rangeIdx];

  const { start, end } = useMemo(() => {
    const now = new Date();
    return { start: new Date(now.getTime() - range.days * 86_400_000).toISOString(), end: now.toISOString() };
  }, [range.days]);

  const { data: eventNames } = useEventNames(projectId);
  const { data: volume, isLoading: volumeLoading, error: volumeError, refetch: refetchVolume } = useEventVolume(projectId, {
    start, end, granularity: range.granularity, eventName: eventFilter || undefined,
  });
  const { data: breakdown, error: breakdownError, refetch: refetchBreakdown } = useEventBreakdown(projectId, { start, end });
  const { data: eventsResponse, isLoading: eventsLoading, error: eventsError, refetch: refetchEvents } = useProjectEvents(projectId, {
    page, limit: PAGE_SIZE, eventName: eventFilter || undefined, start, end,
  });

  const chartData = (volume || []).map((point) => ({
    ...point,
    label: formatDay(point.date),
  }));

  const breakdownData = (breakdown || []).slice(0, 10);
  const events = eventsResponse?.data;

  return (
    <Page>
      <PageHeader title="Events" description="Browse all tracked events across your project." />

      <div className="flex flex-wrap items-center gap-3">
        <Select value={eventFilter} onValueChange={(v) => { setEventFilter(v === 'all' ? '' : v); setPage(1); }}>
          <SelectTrigger aria-label="Filter by event" className="w-[180px]">
            <SelectValue placeholder="All events" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All events</SelectItem>
            {eventNames?.map((en) => (
              <SelectItem key={en.eventName} value={en.eventName}>
                {en.eventName} ({en.count})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Tabs value={String(rangeIdx)} onValueChange={(v) => { setRangeIdx(Number(v)); setPage(1); }}>
          <TabsList switcher>
            {ranges.map((r, i) => (
              <TabsTrigger key={r.label} value={String(i)}>
                {r.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {/* Volume Chart */}
      <Card className="p-4">
        <p className="mb-3 text-sm font-medium">Event volume</p>
        <div className="h-[240px]">
          {volumeLoading ? (
            <Skeleton className="h-full" />
          ) : volumeError ? (
            <QueryError error={volumeError} onRetry={() => refetchVolume()} what="event volume" />
          ) : chartData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No events in this period</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="label" tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
                <YAxis tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} width={40} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="count" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.1} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>Top events</CardTitle>
          </CardHeader>
          <CardContent>
            {breakdownError ? (
              <QueryError error={breakdownError} onRetry={() => refetchBreakdown()} what="top events" />
            ) : breakdownData.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">No data</p>
            ) : (
              <div className="space-y-2">
                {breakdownData.map((item, i) => {
                  const max = breakdownData[0]?.count || 1;
                  return (
                    <div key={item.eventName}>
                      <div className="mb-0.5 flex items-center justify-between text-xs">
                        <span className="truncate font-mono font-medium">{item.eventName}</span>
                        <span className="ml-2 shrink-0 tabular-nums text-muted-foreground">{formatNumber(item.count)}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${(item.count / max) * 100}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Event log */}
        <div className="lg:col-span-2">
        <TableCard title="Event log" description="Raw events with properties">
            {eventsLoading ? (
              <TableLoading columns={5} />
            ) : eventsError ? (
              <div className="p-6">
                <QueryError error={eventsError} onRetry={() => refetchEvents()} what="events" />
              </div>
            ) : !events || events.length === 0 ? (
              <EmptyState icon={Activity} title="No events found." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8" />
                    <TableHead>Event</TableHead>
                    <TableHead>Person</TableHead>
                    <TableHead>Platform</TableHead>
                    <TableHead>Time</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {events.map((event) => (
                    <>
                      <TableRow key={event.id}>
                        <TableCell className="w-8 pr-0">
                          {event.properties && Object.keys(event.properties).length > 0 ? (
                            <button
                              type="button"
                              aria-label={expandedRow === event.id ? 'Hide properties' : 'Show properties'}
                              aria-expanded={expandedRow === event.id}
                              onClick={() => setExpandedRow(expandedRow === event.id ? null : event.id)}
                              className="text-muted-foreground hover:text-foreground"
                            >
                              {expandedRow === event.id ? (
                                <ChevronDown className="size-4" />
                              ) : (
                                <ChevronRight className="size-4" />
                              )}
                            </button>
                          ) : null}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="font-mono text-xs">{event.eventName}</Badge>
                        </TableCell>
                        <TableCell className="max-w-[120px] truncate font-mono text-xs text-muted-foreground">
                          {event.distinctId?.slice(0, 12) || '—'}
                        </TableCell>
                        <TableCell className="text-sm">{event.platform ? humanise(event.platform) : '—'}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDateTime(event.timestamp)}
                        </TableCell>
                      </TableRow>
                      {expandedRow === event.id && event.properties && (
                        <TableRow key={`${event.id}-props`}>
                          <TableCell colSpan={5} className="bg-muted/30 px-6 py-2">
                            <pre className="whitespace-pre-wrap font-mono text-xs text-muted-foreground">
                              {JSON.stringify(event.properties, null, 2)}
                            </pre>
                          </TableCell>
                        </TableRow>
                      )}
                    </>
                  ))}
                </TableBody>
              </Table>
            )}
        </TableCard>
        </div>
      </div>
    </Page>
  );
}
