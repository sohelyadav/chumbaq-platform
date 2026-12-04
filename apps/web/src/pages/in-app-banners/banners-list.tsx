import { useState, useMemo } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { Plus, Trash2, Image, Grid3X3, Play, Layers, GalleryHorizontal, Copy, ChevronDown, Pencil, Eye, MousePointer, TrendingUp, Users } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tip } from '@/components/tip';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  useBannerCategories,
  useDeleteBannerCategory,
  useInAppBanners,
  useWidgetAnalyticsSummary,
  useWidgetAnalyticsTimeseries,
  type BannerCategory,
} from '@/hooks/use-inline-banners';
import { toast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import { TableCard } from '@/components/table-card';
import { Page, PageHeader } from '@/components/page';
import { StatGrid, StatCard } from '@/components/stat-card';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { NotFound } from '@/components/route-error';
import { StatLoading, TableLoading } from '@/components/loading';
import { useConfirm } from '@/components/confirm';
import { formatDate, formatDay, formatNumber, formatPercent } from '@/lib/format';
import { CHART_MAX_BAR_SIZE, chartTooltipStyle } from '@/components/analytics/chart-style';

const WIDGET_TYPES: Record<string, { layout: string; backendLayout: string; label: string; icon: typeof Image; description: string; itemLabel: string }> = {
  banners: {
    layout: 'single',
    backendLayout: 'single',
    label: 'Banners',
    icon: Image,
    description: 'Full-width or section-width promotional images with CTA',
    itemLabel: 'banner',
  },
  carousels: {
    layout: 'carousel',
    backendLayout: 'carousel',
    label: 'Carousels',
    icon: Layers,
    description: 'Auto-rotating horizontal slider of multiple items',
    itemLabel: 'slide',
  },
  stories: {
    layout: 'single',
    backendLayout: 'stories',
    label: 'Stories',
    icon: Play,
    description: 'Sequential full-screen cards like Instagram stories',
    itemLabel: 'story',
  },
  grids: {
    layout: 'grid',
    backendLayout: 'grid',
    label: 'Grids',
    icon: Grid3X3,
    description: 'Multi-item grid layout for product tiles and recommendations',
    itemLabel: 'tile',
  },
  'swipe-strips': {
    layout: 'swipe_strip',
    backendLayout: 'swipe_strip',
    label: 'Swipe strips',
    icon: GalleryHorizontal,
    description: 'Horizontal scrollable strip of cards',
    itemLabel: 'card',
  },
};

export default function BannerCategoriesListPage() {
  const { projectId, type } = useParams<{ projectId: string; type: string }>();
  const navigate = useNavigate();
  const widgetType = WIDGET_TYPES[type || ''];
  const { data: allCategories, isLoading, error, refetch } = useBannerCategories(projectId);
  const deleteCategory = useDeleteBannerCategory(projectId!);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const confirm = useConfirm();

  if (!widgetType) {
    return <NotFound />;
  }

  const categories = allCategories?.filter((c) => c.layout === widgetType.backendLayout) ?? [];
  const isSingleLayout = widgetType.layout === 'single';

  const handleRowClick = (category: BannerCategory) => {
    setExpandedId(expandedId === category.id ? null : category.id);
  };

  return (
    <Page>
      <PageHeader
        title={widgetType.label}
        description={widgetType.description}
        actions={
          <Button onClick={() => navigate(`/projects/${projectId}/widgets/${type}/new`)}>
            <Plus /> New {widgetType.label.slice(0, -1).toLowerCase()}
          </Button>
        }
      />

      <TableCard>
        {isLoading ? (
          <TableLoading columns={7} />
        ) : error && !allCategories ? (
          <div className="p-6">
            <QueryError error={error} onRetry={() => refetch()} what={widgetType.label.toLowerCase()} />
          </div>
        ) : categories.length === 0 ? (
          <EmptyState
            icon={widgetType.icon}
            title={`No ${widgetType.label.toLowerCase()} yet.`}
            description="Create one to get started."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[280px]">{widgetType.label.slice(0, -1)}</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>{isSingleLayout ? 'Aspect ratio' : 'Items'}</TableHead>
                <TableHead>Last updated</TableHead>
                <TableHead className="text-right">Impressions</TableHead>
                <TableHead className="text-right">Clicks</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.map((category) => (
                <ExpandableBannerRow
                  key={category.id}
                  category={category}
                  detailHref={`/projects/${projectId}/widgets/${type}/${category.id}`}
                  isExpanded={expandedId === category.id}
                  onToggle={() => handleRowClick(category)}
                  onDelete={async () => {
                    const ok = await confirm({
                      title: `Delete this ${widgetType.itemLabel} and all its data?`,
                      description: 'This cannot be undone.',
                      confirmLabel: 'Delete',
                      destructive: true,
                    });
                    if (!ok) return;
                    deleteCategory.mutate(category.id);
                    if (expandedId === category.id) setExpandedId(null);
                  }}
                  onEdit={() => isSingleLayout
                    ? navigate(`/projects/${projectId}/widgets/${type}/${category.id}/edit`)
                    : navigate(`/projects/${projectId}/widgets/${type}/${category.id}`)
                  }
                  isSingleLayout={isSingleLayout}
                  itemLabel={widgetType.itemLabel}
                />
              ))}
            </TableBody>
          </Table>
        )}
      </TableCard>
    </Page>
  );
}

/* === Expandable Banner Row === */

const RANGES = [
  { label: '7d', days: 7, granularity: 'day' },
  { label: '30d', days: 30, granularity: 'day' },
  { label: '90d', days: 90, granularity: 'week' },
  { label: 'All time', days: 0, granularity: 'month' },
];

function ExpandableBannerRow({
  category,
  isExpanded,
  onToggle,
  onDelete,
  onEdit,
  detailHref,
  isSingleLayout = true,
  itemLabel = 'banner',
}: {
  category: BannerCategory;
  isExpanded: boolean;
  onToggle: () => void;
  onDelete: () => void;
  onEdit: () => void;
  detailHref: string;
  isSingleLayout?: boolean;
  itemLabel?: string;
}) {
  const [rangeIdx, setRangeIdx] = useState(1);
  const range = RANGES[rangeIdx];

  const { start, end } = useMemo(() => {
    return {
      start: range.days > 0 ? new Date(Date.now() - range.days * 86400000).toISOString() : undefined,
      end: range.days > 0 ? new Date().toISOString() : undefined,
    };
  }, [range.days]);

  const { data: bannerItems } = useInAppBanners(category.id);
  const thumbnailUrl = bannerItems?.[0]?.imageUrl;

  const { data: summary, isLoading: summaryLoading, error: summaryError, refetch: refetchSummary } = useWidgetAnalyticsSummary(isExpanded ? category.id : undefined);
  const { data: timeseries } = useWidgetAnalyticsTimeseries(
    isExpanded ? category.id : undefined,
    start,
    end,
    range.granularity,
  );

  const totalImpressions = category.totalImpressions ?? summary?.totalImpressions ?? 0;
  const totalClicks = category.totalClicks ?? summary?.totalClicks ?? 0;
  // summary.ctr is already a ratio (clicks / impressions), so the whole is 1.
  const ctr = formatPercent(summary?.ctr ?? 0, 1);

  const copyWidgetId = () => {
    navigator.clipboard.writeText(category.id);
    toast({ title: 'Widget ID copied' });
  };

  return (
    <>
      <TableRow>
        <TableCell>
          <div className="flex items-center gap-3">
            <div className="h-10 w-16 rounded bg-muted flex items-center justify-center overflow-hidden shrink-0">
              {thumbnailUrl ? (
                <img src={thumbnailUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <Image className="h-4 w-4 text-muted-foreground" />
              )}
            </div>
            <div className="min-w-0">
              <Link to={detailHref} className="block truncate font-medium hover:underline">
                {category.name}
              </Link>
              {category.description && (
                <p className="max-w-[200px] truncate text-xs text-muted-foreground">{category.description}</p>
              )}
            </div>
          </div>
        </TableCell>
        <TableCell><StatusBadge kind="widget" status={category.status} /></TableCell>
        <TableCell className="text-sm text-muted-foreground">
          {isSingleLayout
            ? (category.aspectRatio || '—')
            : `${category.bannerCount ?? 0} ${itemLabel}${(category.bannerCount ?? 0) !== 1 ? 's' : ''}`
          }
        </TableCell>
        <TableCell className="text-sm text-muted-foreground">
          {formatDate(category.updatedAt)}
        </TableCell>
        <TableCell className="text-right tabular-nums">{formatNumber(totalImpressions)}</TableCell>
        <TableCell className="text-right tabular-nums">{formatNumber(totalClicks)}</TableCell>
        <TableCell>
          <Tip label={isExpanded ? 'Hide details' : 'Show details'}>
            <Button
              variant="ghost"
              size="icon"
              aria-label={isExpanded ? 'Hide details' : 'Show details'}
              aria-expanded={isExpanded}
              onClick={onToggle}
            >
              <ChevronDown className={cn('transition-transform', isExpanded && 'rotate-180')} />
            </Button>
          </Tip>
        </TableCell>
      </TableRow>

      {isExpanded && (
        <TableRow>
          <TableCell colSpan={7} className="bg-muted/30 p-0">
            <div className="space-y-6 p-6">
              {summaryLoading ? (
                <StatLoading />
              ) : !summary ? (
                <QueryError error={summaryError} onRetry={() => refetchSummary()} what="the statistics" />
              ) : (
                <StatGrid>
                  <StatCard label="Impressions" value={formatNumber(totalImpressions)} icon={Eye} />
                  <StatCard label="Clicks" value={formatNumber(totalClicks)} icon={MousePointer} />
                  <StatCard label="CTR" value={ctr} icon={TrendingUp} />
                  <StatCard label="Unique visitors" value={formatNumber(summary.uniqueVisitors)} icon={Users} />
                </StatGrid>
              )}

              {/* Interval selector + Chart */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">Performance</p>
                  <Tabs value={String(rangeIdx)} onValueChange={(v) => setRangeIdx(Number(v))}>
                    <TabsList switcher>
                      {RANGES.map((r, i) => (
                        <TabsTrigger key={r.label} value={String(i)}>
                          {r.label}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </Tabs>
                </div>
                <div className="h-52 rounded-lg border bg-background p-3">
                  {timeseries && timeseries.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={timeseries} maxBarSize={CHART_MAX_BAR_SIZE}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                        <XAxis
                          dataKey="date"
                          tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                          tickFormatter={(d) => formatDay(d)}
                        />
                        <YAxis tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} />
                        <Tooltip
                          contentStyle={chartTooltipStyle}
                          labelFormatter={(d) => formatDate(d)}
                        />
                        <Bar dataKey="impressions" fill="var(--chart-2)" fillOpacity={0.75} radius={[4, 4, 0, 0]} name="Impressions" />
                        <Bar dataKey="clicks" fill="var(--chart-3)" fillOpacity={1} radius={[4, 4, 0, 0]} name="Clicks" />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                      No data available for this period
                    </div>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between border-t pt-4">
                <p className="text-xs text-muted-foreground">
                  Widget ID: {category.id}
                </p>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={copyWidgetId}>
                    <Copy /> Copy ID
                  </Button>
                  <Button variant="outline" size="sm" onClick={onEdit}>
                    <Pencil /> Edit
                  </Button>
                  <Button variant="destructive" size="sm" onClick={onDelete}>
                    <Trash2 /> Delete
                  </Button>
                </div>
              </div>
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}
