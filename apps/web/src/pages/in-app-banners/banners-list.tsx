import { useState, useMemo } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { Plus, Trash2, Image, Grid3X3, Play, Layers, GalleryHorizontal, Copy, ChevronDown, Pencil, Eye, MousePointer, TrendingUp, Users } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tooltip as UiTooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Switch } from '@/components/ui/switch';
import { SelectRoot as Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  useBannerCategories,
  useCreateBannerCategory,
  useDeleteBannerCategory,
  useInAppBanners,
  useWidgetAnalyticsSummary,
  useWidgetAnalyticsTimeseries,
  type BannerCategory,
} from '@/hooks/use-inline-banners';
import { apiPost } from '@/lib/api';
import { toast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import { TableCard } from '@/components/table-card';
import { Page, PageHeader } from '@/components/page';
import { StatGrid, StatCard } from '@/components/stat-card';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { StatLoading, TableLoading } from '@/components/loading';
import { useConfirm } from '@/components/confirm';
import { formatDate, formatDay, formatNumber, formatPercent } from '@/lib/format';
import { useQueryClient } from '@tanstack/react-query';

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

const ASPECT_RATIOS = [
  { label: '16:9', value: '16:9' },
  { label: '4:3', value: '4:3' },
  { label: '1:1', value: '1:1' },
  { label: '3:2', value: '3:2' },
  { label: '21:9', value: '21:9' },
  { label: '9:16', value: '9:16' },
];

interface CreateForm {
  name: string;
  description: string;
  aspectRatio: string;
  autoRotate: boolean;
  rotationInterval: string;
  heading: string;
  backgroundColor: string;
  padding: string;
  config: Record<string, any>;
  // Banner-level fields (single layout only)
  imageUrl: string;
  clickUrl: string;
  ctaText: string;
  startsAt: Date | undefined;
  expiresAt: Date | undefined;
}

const defaultForm: CreateForm = {
  name: '',
  description: '',
  aspectRatio: '16:9',
  autoRotate: true,
  rotationInterval: '5',
  heading: '',
  backgroundColor: '#ffffff',
  padding: '0',
  config: {},
  imageUrl: '',
  clickUrl: '',
  ctaText: '',
  startsAt: undefined,
  expiresAt: undefined,
};

export default function BannerCategoriesListPage() {
  const { projectId, type } = useParams<{ projectId: string; type: string }>();
  const navigate = useNavigate();
  const widgetType = WIDGET_TYPES[type || ''];
  const { data: allCategories, isLoading, error, refetch } = useBannerCategories(projectId);
  const createCategory = useCreateBannerCategory(projectId!);
  const deleteCategory = useDeleteBannerCategory(projectId!);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<CreateForm>(defaultForm);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const confirm = useConfirm();

  if (!widgetType) {
    return <div className="p-8 text-center text-muted-foreground">Unknown widget type.</div>;
  }

  const categories = allCategories?.filter((c) => c.layout === widgetType.backendLayout) ?? [];
  const isSingleLayout = widgetType.layout === 'single';

  const queryClient = useQueryClient();

  const handleCreate = async () => {
    if (!form.name) return;
    if (isSingleLayout && (!form.imageUrl || !form.clickUrl)) {
      toast({ title: 'Image URL and Click URL are required', variant: 'destructive' });
      return;
    }
    if (isSingleLayout && form.startsAt && form.expiresAt && form.startsAt >= form.expiresAt) {
      toast({ title: 'End date must be after start date', variant: 'destructive' });
      return;
    }
    try {
      const category = await createCategory.mutateAsync({
        name: form.name,
        description: form.description || undefined,
        layout: widgetType.backendLayout,
        aspectRatio: form.aspectRatio,
        autoRotate: form.autoRotate,
        rotationInterval: parseInt(form.rotationInterval, 10) || 5,
        heading: form.heading || undefined,
        backgroundColor: form.backgroundColor,
        padding: parseInt(form.padding, 10) || 0,
        config: Object.keys(form.config).length > 0 ? form.config : undefined,
      } as any);
      if (isSingleLayout && category?.id) {
        await apiPost(`/api/banner-categories/${category.id}/banners`, {
          title: form.name,
          imageUrl: form.imageUrl,
          clickUrl: form.clickUrl,
          ctaText: form.ctaText || undefined,
          startsAt: form.startsAt?.toISOString() || undefined,
          expiresAt: form.expiresAt?.toISOString() || undefined,
          sortOrder: 0,
        });
        queryClient.invalidateQueries({ queryKey: ['in-app-banners', category.id] });
      }
      setShowCreate(false);
      setForm(defaultForm);
      toast({ title: `${widgetType.label.slice(0, -1)} created` });
    } catch {
      toast({ title: 'Could not create', variant: 'destructive' });
    }
  };

  const updateConfig = (key: string, value: any) => {
    setForm({ ...form, config: { ...form.config, [key]: value } });
  };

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
        ) : error ? (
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

      {/* Create Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{isSingleLayout ? 'New banner' : `New ${widgetType.label.slice(0, -1).toLowerCase()} widget`}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="banners-list-name">Name *</Label>
              <Input id="banners-list-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={isSingleLayout ? 'e.g. Summer Sale Banner' : `e.g. Homepage ${widgetType.label.slice(0, -1).toLowerCase()}`}
              />
            </div>

            <>
                <div className="space-y-2">
                  <Label htmlFor="banners-list-description">Description</Label>
                  <Input id="banners-list-description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional description" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="banners-list-aspect-ratio">Aspect ratio</Label>
                  <Select value={form.aspectRatio} onValueChange={(v: string) => setForm({ ...form, aspectRatio: v })}>
                    <SelectTrigger id="banners-list-aspect-ratio"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {ASPECT_RATIOS.map((r) => (
                        <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="banners-list-heading">Heading</Label>
                  <Input id="banners-list-heading" value={form.heading} onChange={(e) => setForm({ ...form, heading: e.target.value })} placeholder="Optional heading above widget" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="banners-list-background-color">Background color</Label>
                    <div className="flex gap-2">
                      <Input id="banners-list-background-color" type="color" value={form.backgroundColor} onChange={(e) => setForm({ ...form, backgroundColor: e.target.value })} className="w-12 h-9 p-1" />
                      <Input aria-label="Background hex code" value={form.backgroundColor} onChange={(e) => setForm({ ...form, backgroundColor: e.target.value })} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="banners-list-padding-px">Padding (px)</Label>
                    <Input id="banners-list-padding-px" type="number" value={form.padding} onChange={(e) => setForm({ ...form, padding: e.target.value })} />
                  </div>
                </div>

                {widgetType.layout === 'carousel' && (
                  <div className="space-y-3 rounded-lg border p-3">
                    <p className="text-sm font-medium">Carousel settings</p>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="banners-list-auto-rotate">Auto rotate</Label>
                      <Switch id="banners-list-auto-rotate" checked={form.autoRotate} onCheckedChange={(checked) => setForm({ ...form, autoRotate: checked })} />
                    </div>
                    {form.autoRotate && (
                      <div className="space-y-2">
                        <Label htmlFor="banners-list-rotation-interval-seconds">Rotation interval (seconds)</Label>
                        <Input id="banners-list-rotation-interval-seconds" type="number" value={form.rotationInterval} onChange={(e) => setForm({ ...form, rotationInterval: e.target.value })} />
                      </div>
                    )}
                    <div className="flex items-center justify-between"><Label htmlFor="banners-list-show-dots">Show dots</Label><Switch id="banners-list-show-dots" checked={form.config.showDots ?? true} onCheckedChange={(checked) => updateConfig('showDots', checked)} /></div>
                    <div className="flex items-center justify-between"><Label htmlFor="banners-list-show-arrows">Show arrows</Label><Switch id="banners-list-show-arrows" checked={form.config.showArrows ?? true} onCheckedChange={(checked) => updateConfig('showArrows', checked)} /></div>
                    <div className="flex items-center justify-between"><Label htmlFor="banners-list-infinite-loop">Infinite loop</Label><Switch id="banners-list-infinite-loop" checked={form.config.infinite ?? true} onCheckedChange={(checked) => updateConfig('infinite', checked)} /></div>
                  </div>
                )}

                {widgetType.layout === 'grid' && (
                  <div className="space-y-3 rounded-lg border p-3">
                    <p className="text-sm font-medium">Grid settings</p>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2"><Label htmlFor="banners-list-columns">Columns</Label><Input id="banners-list-columns" type="number" value={form.config.columns ?? 2} onChange={(e) => updateConfig('columns', parseInt(e.target.value, 10) || 2)} /></div>
                      <div className="space-y-2"><Label htmlFor="banners-list-gap-px">Gap (px)</Label><Input id="banners-list-gap-px" type="number" value={form.config.gap ?? 8} onChange={(e) => updateConfig('gap', parseInt(e.target.value, 10) || 8)} /></div>
                    </div>
                  </div>
                )}

                {widgetType.layout === 'stories' && (
                  <div className="space-y-3 rounded-lg border p-3">
                    <p className="text-sm font-medium">Stories settings</p>
                    <div className="flex items-center justify-between"><Label htmlFor="banners-list-auto-advance">Auto advance</Label><Switch id="banners-list-auto-advance" checked={form.config.autoAdvance ?? true} onCheckedChange={(checked) => updateConfig('autoAdvance', checked)} /></div>
                    <div className="space-y-2"><Label htmlFor="banners-list-advance-interval-seconds">Advance interval (seconds)</Label><Input id="banners-list-advance-interval-seconds" type="number" value={form.config.advanceInterval ?? 5} onChange={(e) => updateConfig('advanceInterval', parseInt(e.target.value, 10) || 5)} /></div>
                    <div className="flex items-center justify-between"><Label htmlFor="banners-list-show-progress-bar">Show progress bar</Label><Switch id="banners-list-show-progress-bar" checked={form.config.showProgressBar ?? true} onCheckedChange={(checked) => updateConfig('showProgressBar', checked)} /></div>
                  </div>
                )}

                {widgetType.layout === 'swipe_strip' && (
                  <div className="space-y-3 rounded-lg border p-3">
                    <p className="text-sm font-medium">Swipe strip settings</p>
                    <div className="flex items-center justify-between"><Label htmlFor="banners-list-auto-rotate-2">Auto rotate</Label><Switch id="banners-list-auto-rotate-2" checked={form.autoRotate} onCheckedChange={(checked) => setForm({ ...form, autoRotate: checked })} /></div>
                    {form.autoRotate && (
                      <div className="space-y-2"><Label htmlFor="banners-list-rotation-interval-seconds-2">Rotation interval (seconds)</Label><Input id="banners-list-rotation-interval-seconds-2" type="number" value={form.rotationInterval} onChange={(e) => setForm({ ...form, rotationInterval: e.target.value })} /></div>
                    )}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2"><Label htmlFor="banners-list-item-width-px">Item width (px)</Label><Input id="banners-list-item-width-px" type="number" value={form.config.itemWidth ?? 120} onChange={(e) => updateConfig('itemWidth', parseInt(e.target.value, 10) || 120)} /></div>
                      <div className="space-y-2"><Label htmlFor="banners-list-gap-px-2">Gap (px)</Label><Input id="banners-list-gap-px-2" type="number" value={form.config.gap ?? 8} onChange={(e) => updateConfig('gap', parseInt(e.target.value, 10) || 8)} /></div>
                    </div>
                    <div className="flex items-center justify-between"><Label htmlFor="banners-list-snap-to-item">Snap to item</Label><Switch id="banners-list-snap-to-item" checked={form.config.snapToItem ?? true} onCheckedChange={(checked) => updateConfig('snapToItem', checked)} /></div>
                  </div>
                )}
              </>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={createCategory.isPending}>
              {createCategory.isPending ? 'Creating...' : isSingleLayout ? 'Create banner' : 'Create widget'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
          <UiTooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={isExpanded ? 'Hide details' : 'Show details'}
                aria-expanded={isExpanded}
                onClick={onToggle}
                className="text-muted-foreground hover:text-foreground"
              >
                <ChevronDown className={cn('size-4 transition-transform', isExpanded && 'rotate-180')} />
              </button>
            </TooltipTrigger>
            <TooltipContent>{isExpanded ? 'Hide details' : 'Show details'}</TooltipContent>
          </UiTooltip>
        </TableCell>
      </TableRow>

      {isExpanded && (
        <TableRow>
          <TableCell colSpan={7} className="bg-muted/30 p-0">
            <div className="space-y-6 p-6">
              {summaryLoading ? (
                <StatLoading />
              ) : summaryError || !summary ? (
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
                      <BarChart data={timeseries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                        <XAxis
                          dataKey="date"
                          tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                          tickFormatter={(d) => formatDay(d)}
                        />
                        <YAxis tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'var(--card)',
                            border: '1px solid var(--border)',
                            borderRadius: 8,
                            fontSize: 12,
                          }}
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
