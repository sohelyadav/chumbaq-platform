import { useState, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import {
  GitBranch, MousePointerClick, Eye, ShoppingCart, Mail, Search, Globe,
  Smartphone, Monitor, Clock,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useJourney, useChannelSummary } from '@/hooks/use-touchpoints';
import { Page, PageHeader } from '@/components/page';
import { TableCard } from '@/components/table-card';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { formatDateTime, formatNumber, formatPercent } from '@/lib/format';
import { humanise } from '@/lib/labels';

const TYPE_ICONS: Record<string, React.ElementType> = {
  click: MousePointerClick,
  view: Eye,
  conversion: ShoppingCart,
  email: Mail,
  search: Search,
  web: Globe,
  mobile: Smartphone,
  desktop: Monitor,
};

function getTypeIcon(type: string) {
  if (!type) return GitBranch;
  const lower = type.toLowerCase();
  if (lower.includes('click')) return MousePointerClick;
  if (lower.includes('view') || lower.includes('open')) return Eye;
  return TYPE_ICONS[lower] || GitBranch;
}

const DATE_RANGES = [
  { label: '7d', days: 7 },
  { label: '30d', days: 30 },
  { label: '90d', days: 90 },
];

export default function TouchpointsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [distinctIdInput, setDistinctIdInput] = useState('');
  const [activeDistinctId, setActiveDistinctId] = useState<string | undefined>();
  const [lookbackDays, setLookbackDays] = useState(30);
  const [rangeIdx, setRangeIdx] = useState(1);
  const range = DATE_RANGES[rangeIdx];

  const { start, end } = useMemo(() => {
    const now = new Date();
    return { start: new Date(now.getTime() - range.days * 24 * 60 * 60 * 1000).toISOString(), end: now.toISOString() };
  }, [range.days]);

  const journeyQ = useJourney(projectId, activeDistinctId, lookbackDays);
  const channelQ = useChannelSummary(projectId, start, end);
  const { data: journey } = journeyQ;
  const { data: channelSummary } = channelQ;

  const handleSearch = () => {
    const trimmed = distinctIdInput.trim();
    if (trimmed) {
      setActiveDistinctId(trimmed);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSearch();
  };

  return (
    <Page>
      <PageHeader title="Touchpoints" description="Explore user journeys and channel interactions." />

      {/* Journey Search */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">User Journey</CardTitle>
          <CardDescription className="text-xs">
            Search by distinct ID to view a user's touchpoint timeline
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 mb-4">
            <Input
              placeholder="Enter distinct ID..."
              value={distinctIdInput}
              onChange={(e) => setDistinctIdInput(e.target.value)}
              onKeyDown={handleKeyDown}
              className="max-w-sm"
            />
            <Button onClick={handleSearch} size="sm">
              Search
            </Button>
          </div>

          {!activeDistinctId ? (
            <EmptyState
              icon={Search}
              title="Look up a person"
              description="Enter a distinct ID to view the user journey"
            />
          ) : journeyQ.isLoading ? (
            <div className="space-y-3" aria-busy="true">
              {[...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-16 rounded-lg" />
              ))}
            </div>
          ) : journeyQ.error ? (
            <QueryError error={journeyQ.error} onRetry={() => journeyQ.refetch()} what="the user journey" />
          ) : !journey || journey.length === 0 ? (
            <EmptyState icon={GitBranch} title="No touchpoints found for this user" />
          ) : (
            <div className="relative space-y-0">
              {/* Timeline line */}
              <div className="absolute left-4 top-3 bottom-3 w-px bg-border" />

              {journey.map((tp, i) => {
                const Icon = getTypeIcon(tp.touchpointType);
                return (
                  <div key={tp.id || i} className="relative flex items-start gap-4 py-3">
                    {/* Timeline dot */}
                    <div className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-background">
                      <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className="text-xs">{humanise(tp.touchpointType)}</Badge>
                        {tp.channel && <Badge variant="secondary" className="text-xs">{humanise(tp.channel)}</Badge>}
                        {tp.platform && (
                          <span className="text-xs text-muted-foreground">{humanise(tp.platform)}</span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                        {tp.campaign && <span>Campaign: {tp.campaign}</span>}
                        {tp.utmSource && <span>utm_source: {tp.utmSource}</span>}
                        {tp.utmMedium && <span>utm_medium: {tp.utmMedium}</span>}
                      </div>
                      <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {formatDateTime(tp.touchedAt)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <TableCard
        title="Channel Distribution"
        description="Touchpoint volume by channel"
        actions={
          <Tabs value={String(rangeIdx)} onValueChange={(v) => setRangeIdx(Number(v))}>
            <TabsList>
              {DATE_RANGES.map((r, i) => (
                <TabsTrigger key={r.label} value={String(i)}>
                  {r.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        }
      >
        {channelQ.isLoading ? (
          <Skeleton className="m-4 h-48 rounded-lg" />
        ) : channelQ.error ? (
          <div className="p-4">
            <QueryError error={channelQ.error} onRetry={() => channelQ.refetch()} what="channel data" />
          </div>
        ) : !channelSummary || channelSummary.length === 0 ? (
          <EmptyState icon={GitBranch} title="No channel data available" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Channel</TableHead>
                <TableHead className="text-right">Touchpoints</TableHead>
                <TableHead className="text-right">Share</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {channelSummary.map((entry) => (
                <TableRow key={entry.channel}>
                  <TableCell className="font-medium">
                    <Badge variant="outline">{humanise(entry.channel)}</Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(entry.count)}</TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {formatPercent(entry.percentage, 100)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableCard>
    </Page>
  );
}
