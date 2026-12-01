import { useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft, Pencil, Play, Pause, Send, MoreVertical,
  Eye, MousePointer, TrendingUp, Users, XCircle,
  MessageSquare, PanelBottom, PanelTop, Maximize, BarChart3,
  type LucideIcon,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  useInAppMessage,
  useMessageAnalytics,
  useMessageTimeseries,
  useMessageButtonBreakdown,
  useActivateMessage,
  usePauseMessage,
  useDuplicateMessage,
  useDeleteInAppMessage,
  useTriggerMessage,
} from '@/hooks/use-in-app-messages';
import { toast } from '@/components/ui/use-toast';
import { isNotFound } from '@/lib/api';
import { Page, PageHeader } from '@/components/page';
import { StatGrid, StatCard } from '@/components/stat-card';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { PageLoading, StatLoading } from '@/components/loading';
import { formatDate, formatDay, formatNumber, formatPercent } from '@/lib/format';
import { Tip } from '@/components/tip';

const TYPE_LABELS: Record<string, { label: string; icon: LucideIcon }> = {
  modal: { label: 'Modal', icon: MessageSquare },
  bottom_sheet: { label: 'Bottom sheet', icon: PanelBottom },
  banner_top: { label: 'Top banner', icon: PanelTop },
  banner_bottom: { label: 'Bottom banner', icon: PanelBottom },
  fullscreen: { label: 'Full screen', icon: Maximize },
};

const RANGES = [
  { label: '7d', days: 7 },
  { label: '30d', days: 30 },
  { label: '90d', days: 90 },
  { label: 'All', days: 0 },
];

const tooltipStyle = {
  backgroundColor: 'var(--card)',
  border: '1px solid var(--border)',
  borderRadius: '0.5rem',
  fontSize: '0.75rem',
};

export default function CampaignDetailPage() {
  const { projectId, id } = useParams<{ projectId: string; id: string }>();
  const [rangeIdx, setRangeIdx] = useState(1);
  const [showTrigger, setShowTrigger] = useState(false);

  const range = RANGES[rangeIdx];
  // Fixed per range: a new timestamp on every render would be a new query every render.
  const { start, end } = useMemo(() => {
    const now = Date.now();
    return range.days > 0
      ? { start: new Date(now - range.days * 86400000).toISOString(), end: new Date(now).toISOString() }
      : { start: undefined, end: undefined };
  }, [range.days]);

  const { data: message, isLoading, error, refetch } = useInAppMessage(projectId, id);
  const analyticsQ = useMessageAnalytics(projectId, id);
  const tsQ = useMessageTimeseries(projectId, id, { start, end });
  const buttonsQ = useMessageButtonBreakdown(projectId, id);
  const { data: analytics } = analyticsQ;
  const { data: timeseries } = tsQ;
  const { data: buttonBreakdown } = buttonsQ;

  const activateMutation = useActivateMessage(projectId!);
  const pauseMutation = usePauseMessage(projectId!);
  const duplicateMutation = useDuplicateMessage(projectId!);
  const deleteMutation = useDeleteInAppMessage(projectId!);
  const triggerMutation = useTriggerMessage(projectId!);

  if (isLoading) return <PageLoading />;

  // A missing, foreign or malformed id is not found; anything else is a failed load.
  if (error && !message && !isNotFound(error)) {
    return (
      <Page>
        <QueryError error={error} onRetry={() => refetch()} what="this campaign" />
      </Page>
    );
  }

  if (!message) {
    return (
      <Page>
        <EmptyState
          icon={MessageSquare}
          title="Campaign not found."
          action={
            <Button variant="outline" asChild>
              <Link to={`/projects/${projectId}/in-app-messages`}>
                <ArrowLeft /> Back to in-app messages
              </Link>
            </Button>
          }
        />
      </Page>
    );
  }

  const clicks = analytics ? analytics.totalClicks + analytics.totalCtaClicks : 0;
  const type = TYPE_LABELS[message.messageType];

  // Funnel data for chart
  const funnelData = analytics ? [
    { name: 'Delivered', value: analytics.totalDelivered, fill: 'var(--chart-1)' },
    { name: 'Impressions', value: analytics.totalImpressions, fill: 'var(--chart-2)' },
    { name: 'Clicks', value: clicks, fill: 'var(--chart-3)' },
    { name: 'Dismissed', value: analytics.totalDismissals, fill: 'var(--chart-4)' },
  ] : [];

  const handleTrigger = async (targetType: 'all' | 'cohort' | 'users') => {
    try {
      const result = await triggerMutation.mutateAsync({
        messageId: message.id,
        targetType,
      });
      toast({ title: `Queued for ${result.queued} devices` });
      setShowTrigger(false);
    } catch {
      toast({ title: 'Could not trigger', variant: 'destructive' });
    }
  };

  return (
    <Page>
      <PageHeader
        title={message.name}
        back={{ to: `/projects/${projectId}/in-app-messages`, label: 'In-app messages' }}
        badge={<StatusBadge kind="inApp" status={message.status} />}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-1.5">
            {type && (
              <>
                <type.icon className="size-4" /> {type.label} ·{' '}
              </>
            )}
            Created {formatDate(message.createdAt)}
          </span>
        }
        actions={
          <DropdownMenu>
            <Tip label={`Actions for ${message.name}`}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={`Actions for ${message.name}`}>
                  <MoreVertical />
                </Button>
              </DropdownMenuTrigger>
            </Tip>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setShowTrigger(true)}>
                <Send /> Trigger now
              </DropdownMenuItem>
              {(message.status === 'draft' || message.status === 'paused') && (
                <DropdownMenuItem onClick={() => activateMutation.mutateAsync(message.id)}>
                  <Play /> Activate
                </DropdownMenuItem>
              )}
              {message.status === 'active' && (
                <DropdownMenuItem onClick={() => pauseMutation.mutateAsync(message.id)}>
                  <Pause /> Pause
                </DropdownMenuItem>
              )}
              <DropdownMenuItem asChild>
                <Link to={`/projects/${projectId}/in-app-messages/${id}/edit`}>
                  <Pencil /> Edit
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />

      {/* Stats Grid */}
      {analyticsQ.isLoading ? (
        <StatLoading count={6} />
      ) : analyticsQ.error && !analytics ? (
        <QueryError error={analyticsQ.error} onRetry={() => analyticsQ.refetch()} what="campaign analytics" />
      ) : analytics ? (
        <StatGrid className="lg:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Delivered" icon={MessageSquare} value={formatNumber(analytics.totalDelivered)} />
          <StatCard label="Impressions" icon={Eye} value={formatNumber(analytics.totalImpressions)} />
          <StatCard label="Clicks" icon={MousePointer} value={formatNumber(clicks)} />
          <StatCard label="CTR" icon={TrendingUp} value={formatPercent(clicks, analytics.totalImpressions)} />
          <StatCard label="Dismissed" icon={XCircle} value={formatNumber(analytics.totalDismissals)} />
          <StatCard label="Unique people" icon={Users} value={formatNumber(analytics.uniqueUsers)} />
        </StatGrid>
      ) : null}

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Timeseries Chart */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Performance over time</CardTitle>
              <CardAction>
                <Tabs value={String(rangeIdx)} onValueChange={(v) => setRangeIdx(Number(v))}>
                  <TabsList switcher>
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
              <div className="h-64">
                {tsQ.isLoading ? (
                  <Skeleton className="h-full rounded-lg" />
                ) : tsQ.error && !timeseries ? (
                  <QueryError error={tsQ.error} onRetry={() => tsQ.refetch()} what="performance over time" />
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
                      <Bar dataKey="dismissals" fill="var(--chart-4)" radius={[4, 4, 0, 0]} name="Dismissals" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState icon={BarChart3} title="No data available for this period" />
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Funnel / Button Breakdown; fed by the same query as the stat tiles, whose error panel is above */}
        {!(analyticsQ.error && !analytics) && (
          <Card>
            <CardHeader>
              <CardTitle>Conversion funnel</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                {analyticsQ.isLoading ? (
                  <Skeleton className="h-full rounded-lg" />
                ) : !analytics ? (
                  <EmptyState icon={BarChart3} title="No analytics data yet" />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={funnelData} layout="vertical" margin={{ left: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis type="number" tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} allowDecimals={false} />
                      <YAxis
                        dataKey="name"
                        type="category"
                        tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                        width={90}
                      />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                        {funnelData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Button click breakdown */}
      {buttonsQ.error && !buttonBreakdown ? (
        <QueryError error={buttonsQ.error} onRetry={() => buttonsQ.refetch()} what="button clicks" />
      ) : (
        buttonBreakdown && buttonBreakdown.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Button click breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {buttonBreakdown.map((b) => {
                  const total = buttonBreakdown.reduce((sum, x) => sum + x.clicks, 0);
                  return (
                    <div key={b.buttonId} className="flex items-center justify-between rounded-lg border p-3">
                      <span className="text-sm font-medium">{b.buttonId}</span>
                      <div className="flex items-center gap-3">
                        <div className="h-2 w-32 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${total > 0 ? (b.clicks / total) * 100 : 0}%` }}
                          />
                        </div>
                        <span className="min-w-16 text-right text-sm tabular-nums text-muted-foreground">
                          {formatNumber(b.clicks)} ({total > 0 ? formatPercent(b.clicks, total, 0) : '0%'})
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )
      )}

      {/* Message preview card */}
      <Card>
        <CardHeader>
          <CardTitle>Message preview</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border p-4 space-y-3 max-w-md">
            {message.imageUrl && (
              <img
                src={message.imageUrl}
                alt={message.title}
                className="w-full h-40 object-cover rounded-md"
              />
            )}
            <h3 className="text-base font-semibold">{message.title}</h3>
            {message.body && (
              <p className="text-sm text-muted-foreground">{message.body}</p>
            )}
            {message.buttons && message.buttons.length > 0 && (
              <div className="flex flex-col gap-2">
                {message.buttons.map((btn) => (
                  <div
                    key={btn.id}
                    className={`text-center text-sm py-2 rounded-md ${
                      btn.style === 'primary'
                        ? 'bg-primary text-primary-foreground'
                        : btn.style === 'secondary'
                          ? 'border border-primary text-primary'
                          : 'text-primary underline'
                    }`}
                  >
                    {btn.text}
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Trigger Dialog */}
      <Dialog open={showTrigger} onOpenChange={setShowTrigger}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Trigger message now</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Push "{message.name}" to people immediately. Select audience:
            </p>
            <div className="space-y-2">
              <Button className="w-full justify-start" variant="outline" onClick={() => handleTrigger('all')}>
                <Users className="mr-2 h-4 w-4" /> Everyone
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowTrigger(false)}>Cancel</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Page>
  );
}
