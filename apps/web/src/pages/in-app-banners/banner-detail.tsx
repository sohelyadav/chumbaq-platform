import { useState, useId } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, GripVertical, ChevronUp, ChevronDown, Eye, MousePointer, Image, Copy, Pencil, BarChart3, Type, MoreVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { SelectRoot as Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import {
  useBannerCategoryDetail,
  useUpdateBannerCategory,
  useUpdateBannerCategoryStatus,
  useInAppBanners,
  useCreateInAppBanner,
  useUpdateInAppBanner,
  useDeleteInAppBanner,
  useReorderBanners,
  type InAppBanner,
} from '@/hooks/use-inline-banners';
import { toast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import { isNotFound } from '@/lib/api';
import { Page, PageHeader } from '@/components/page';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { PageLoading, TableLoading } from '@/components/loading';
import { TableCard } from '@/components/table-card';
import { useConfirm } from '@/components/confirm';
import { formatDate, formatDateTime, formatNumber } from '@/lib/format';
import { humanise } from '@/lib/labels';
import { sectionFor } from '@/lib/nav';
import { Tip } from '@/components/tip';

// A live item needs no badge in a list; scheduled and expired ones do.
function ScheduleBadge({ status }: { status: string }) {
  return status === 'live' ? null : <StatusBadge kind="widgetItem" status={status} />;
}

const ASPECT_RATIOS = [
  { label: '16:9', value: '16:9' },
  { label: '4:3', value: '4:3' },
  { label: '1:1', value: '1:1' },
  { label: '3:2', value: '3:2' },
  { label: '21:9', value: '21:9' },
  { label: '9:16', value: '9:16' },
];

interface BannerFormState {
  title: string;
  imageUrl: string;
  clickUrl: string;
  ctaText: string;
  startsAt: Date | undefined;
  expiresAt: Date | undefined;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent: string;
  utmTerm: string;
  storyType: 'image' | 'text';
  storyText: string;
  storyBgColor: string;
  storyTextColor: string;
  duration: string;
}

const defaultBannerForm: BannerFormState = {
  title: '',
  imageUrl: '',
  clickUrl: '',
  ctaText: '',
  startsAt: undefined,
  expiresAt: undefined,
  utmSource: '',
  utmMedium: '',
  utmCampaign: '',
  utmContent: '',
  utmTerm: '',
  storyType: 'image',
  storyText: '',
  storyBgColor: '#6366f1',
  storyTextColor: '#ffffff',
  duration: '',
};

export default function BannerCategoryDetailPage() {
  const { projectId, type, categoryId } = useParams<{ projectId: string; type: string; categoryId: string }>();
  const confirm = useConfirm();
  const { data: category, isLoading: categoryLoading, error: categoryError, refetch: refetchCategory } = useBannerCategoryDetail(categoryId);
  const { data: banners, isLoading: bannersLoading, error: bannersError, refetch: refetchBanners } = useInAppBanners(categoryId);
  const updateCategory = useUpdateBannerCategory(categoryId!);
  const updateStatus = useUpdateBannerCategoryStatus(categoryId!);
  const createBanner = useCreateInAppBanner(categoryId!);
  const updateBanner = useUpdateInAppBanner(categoryId!);
  const deleteBanner = useDeleteInAppBanner(categoryId!);
  const reorderBanners = useReorderBanners(categoryId!);

  const [showAddBanner, setShowAddBanner] = useState(false);
  const [showEditBanner, setShowEditBanner] = useState(false);
  const [editingBanner, setEditingBanner] = useState<InAppBanner | null>(null);
  const [bannerForm, setBannerForm] = useState(defaultBannerForm);
  const [showEditSettings, setShowEditSettings] = useState(false);
  const [settingsForm, setSettingsForm] = useState<Record<string, any>>({});
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);

  const isStoriesLayout = category?.layout === 'stories';

  const validateDates = (form: BannerFormState): boolean => {
    if (form.startsAt && form.expiresAt && form.startsAt >= form.expiresAt) {
      toast({ title: 'End date must be after start date', variant: 'destructive' });
      return false;
    }
    return true;
  };

  const handleAddBanner = async () => {
    if (isStoriesLayout) {
      if (bannerForm.storyType === 'image' && !bannerForm.imageUrl) return;
      if (bannerForm.storyType === 'text' && (!bannerForm.storyText || !bannerForm.storyBgColor)) return;
      if (bannerForm.ctaText && !bannerForm.clickUrl) return;
    } else {
      if (!bannerForm.title || !bannerForm.clickUrl || !bannerForm.imageUrl) return;
    }
    if (!validateDates(bannerForm)) return;
    try {
      const meta: Record<string, any> = {};
      if (bannerForm.utmSource) meta.utm_source = bannerForm.utmSource;
      if (bannerForm.utmMedium) meta.utm_medium = bannerForm.utmMedium;
      if (bannerForm.utmCampaign) meta.utm_campaign = bannerForm.utmCampaign;
      if (bannerForm.utmContent) meta.utm_content = bannerForm.utmContent;
      if (bannerForm.utmTerm) meta.utm_term = bannerForm.utmTerm;
      if (isStoriesLayout) {
        meta.storyType = bannerForm.storyType;
        if (bannerForm.storyType === 'text') {
          meta.storyText = bannerForm.storyText;
          meta.backgroundColor = bannerForm.storyBgColor;
          meta.textColor = bannerForm.storyTextColor;
        }
        if (bannerForm.duration) meta.duration = parseInt(bannerForm.duration, 10);
      }
      const storyTitle = isStoriesLayout
        ? bannerForm.storyType === 'text'
          ? bannerForm.storyText.slice(0, 50)
          : bannerForm.title || 'Image Story'
        : bannerForm.title;
      await createBanner.mutateAsync({
        title: storyTitle,
        imageUrl: isStoriesLayout && bannerForm.storyType === 'text' ? undefined : bannerForm.imageUrl,
        clickUrl: bannerForm.clickUrl || undefined,
        ctaText: bannerForm.ctaText || undefined,
        startsAt: bannerForm.startsAt?.toISOString() || undefined,
        expiresAt: bannerForm.expiresAt?.toISOString() || undefined,
        sortOrder: (banners?.length ?? 0),
        metadata: Object.keys(meta).length > 0 ? meta : undefined,
      } as any);
      setShowAddBanner(false);
      setBannerForm(defaultBannerForm);
      toast({ title: isStoriesLayout ? 'Story added' : 'Banner added' });
    } catch {
      toast({ title: 'Could not add banner', variant: 'destructive' });
    }
  };

  const handleEditBanner = async () => {
    if (!editingBanner) return;
    if (isStoriesLayout) {
      if (bannerForm.storyType === 'image' && !bannerForm.imageUrl) return;
      if (bannerForm.storyType === 'text' && (!bannerForm.storyText || !bannerForm.storyBgColor)) return;
      if (bannerForm.ctaText && !bannerForm.clickUrl) return;
    } else {
      if (!bannerForm.title || !bannerForm.imageUrl || !bannerForm.clickUrl) return;
    }
    if (!validateDates(bannerForm)) return;
    try {
      const meta: Record<string, any> = {};
      if (bannerForm.utmSource) meta.utm_source = bannerForm.utmSource;
      if (bannerForm.utmMedium) meta.utm_medium = bannerForm.utmMedium;
      if (bannerForm.utmCampaign) meta.utm_campaign = bannerForm.utmCampaign;
      if (bannerForm.utmContent) meta.utm_content = bannerForm.utmContent;
      if (bannerForm.utmTerm) meta.utm_term = bannerForm.utmTerm;
      if (isStoriesLayout) {
        meta.storyType = bannerForm.storyType;
        if (bannerForm.storyType === 'text') {
          meta.storyText = bannerForm.storyText;
          meta.backgroundColor = bannerForm.storyBgColor;
          meta.textColor = bannerForm.storyTextColor;
        }
        if (bannerForm.duration) meta.duration = parseInt(bannerForm.duration, 10);
      }
      const storyTitle = isStoriesLayout
        ? bannerForm.storyType === 'text'
          ? bannerForm.storyText.slice(0, 50)
          : bannerForm.title || 'Image Story'
        : bannerForm.title;
      await updateBanner.mutateAsync({
        id: editingBanner.id,
        title: storyTitle,
        imageUrl: isStoriesLayout && bannerForm.storyType === 'text' ? undefined : bannerForm.imageUrl,
        clickUrl: bannerForm.clickUrl || undefined,
        ctaText: bannerForm.ctaText || undefined,
        startsAt: bannerForm.startsAt?.toISOString() || undefined,
        expiresAt: bannerForm.expiresAt?.toISOString() || undefined,
        metadata: Object.keys(meta).length > 0 ? meta : undefined,
      } as any);
      setShowEditBanner(false);
      setEditingBanner(null);
      setBannerForm(defaultBannerForm);
      toast({ title: isStoriesLayout ? 'Story updated' : 'Banner updated' });
    } catch {
      toast({ title: 'Could not update banner', variant: 'destructive' });
    }
  };

  const openEditBanner = (banner: InAppBanner) => {
    setEditingBanner(banner);
    const bannerMeta = (banner as any).metadata;
    setBannerForm({
      title: banner.title,
      imageUrl: banner.imageUrl || '',
      clickUrl: banner.clickUrl || '',
      ctaText: banner.ctaText || '',
      startsAt: banner.startsAt ? new Date(banner.startsAt) : undefined,
      expiresAt: banner.expiresAt ? new Date(banner.expiresAt) : undefined,
      utmSource: bannerMeta?.utm_source || '',
      utmMedium: bannerMeta?.utm_medium || '',
      utmCampaign: bannerMeta?.utm_campaign || '',
      utmContent: bannerMeta?.utm_content || '',
      utmTerm: bannerMeta?.utm_term || '',
      storyType: bannerMeta?.storyType || 'image',
      storyText: bannerMeta?.storyText || '',
      storyBgColor: bannerMeta?.backgroundColor || '#6366f1',
      storyTextColor: bannerMeta?.textColor || '#ffffff',
      duration: bannerMeta?.duration ? String(bannerMeta.duration) : '',
    });
    setShowEditBanner(true);
  };

  const handleMove = (index: number, direction: 'up' | 'down') => {
    if (!banners) return;
    const sorted = [...banners].sort((a, b) => a.sortOrder - b.sortOrder);
    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= sorted.length) return;
    const items = sorted.map((b, i) => ({
      id: b.id,
      sortOrder: i === index ? sorted[swapIndex].sortOrder : i === swapIndex ? sorted[index].sortOrder : b.sortOrder,
    }));
    reorderBanners.mutate(items);
  };

  const handleDragReorder = (fromIndex: number, toIndex: number) => {
    const sorted = [...(banners || [])].sort((a, b) => a.sortOrder - b.sortOrder);
    const items = sorted.map((b, i) => {
      let newIndex = i;
      if (i === fromIndex) newIndex = toIndex;
      else if (fromIndex < toIndex && i > fromIndex && i <= toIndex) newIndex = i - 1;
      else if (fromIndex > toIndex && i >= toIndex && i < fromIndex) newIndex = i + 1;
      return { id: b.id, sortOrder: newIndex };
    });
    reorderBanners.mutate(items);
  };

  const handleSaveSettings = async () => {
    try {
      await updateCategory.mutateAsync(settingsForm as any);
      setShowEditSettings(false);
      toast({ title: 'Settings updated' });
    } catch {
      toast({ title: 'Could not update settings', variant: 'destructive' });
    }
  };

  const copyWidgetId = () => {
    if (categoryId) {
      navigator.clipboard.writeText(categoryId);
      toast({ title: 'Widget ID copied' });
    }
  };

  const listUrl = `/projects/${projectId}/widgets/${type}`;
  const listLabel = sectionFor(listUrl)?.title ?? 'Widgets';

  if (categoryLoading) return <PageLoading />;

  // A missing, foreign or malformed id is not found; anything else is a failed load.
  if (categoryError && !category && !isNotFound(categoryError)) {
    return (
      <Page>
        <QueryError error={categoryError} onRetry={() => refetchCategory()} what="this widget" />
      </Page>
    );
  }

  if (!category) {
    return (
      <Page>
        <EmptyState
          icon={Image}
          title="Category not found."
          action={
            <Button variant="outline" asChild>
              <Link to={listUrl}>
                <ArrowLeft /> Back to {listLabel.toLowerCase()}
              </Link>
            </Button>
          }
        />
      </Page>
    );
  }

  const sortedBanners = [...(banners || [])].sort((a, b) => a.sortOrder - b.sortOrder);
  const isSingleLayout = category.layout === 'single';
  const singleBanner = isSingleLayout ? sortedBanners[0] : null;

  const getScheduleStatus = (banner: InAppBanner) => {
    const now = new Date();
    if (banner.expiresAt && new Date(banner.expiresAt) < now) return 'expired';
    if (banner.startsAt && new Date(banner.startsAt) > now) return 'scheduled';
    return 'live';
  };

  const openSettings = () => {
    setSettingsForm({
      name: category.name,
      description: category.description || '',
      aspectRatio: category.aspectRatio || '16:9',
      autoRotate: category.autoRotate,
      rotationInterval: category.rotationInterval,
      heading: category.heading || '',
      backgroundColor: category.backgroundColor,
      padding: category.padding,
      config: category.config || {},
    });
    setShowEditSettings(true);
  };

  const addItem = () => { setBannerForm(defaultBannerForm); setShowAddBanner(true); };
  const deleteItem = async (banner: InAppBanner) => {
    const ok = await confirm({
      title: 'Delete this item?',
      description: 'This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (ok) deleteBanner.mutate(banner.id);
  };

  return (
    <Page>
      <PageHeader
        title={category.name}
        description={category.description || undefined}
        back={{ to: listUrl, label: listLabel }}
        badge={<StatusBadge kind="widget" status={category.status} />}
        actions={
          <>
            <Select value={category.status} onValueChange={(v: string) => updateStatus.mutate(v, { onError: () => toast({ title: 'Could not update status', variant: 'destructive' }) })}>
              <SelectTrigger className="w-32" aria-label="Status" disabled={updateStatus.isPending}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="paused">Paused</SelectItem>
              </SelectContent>
            </Select>
            <DropdownMenu>
              <Tip label={`Actions for ${category.name}`}>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={`Actions for ${category.name}`}>
                    <MoreVertical />
                  </Button>
                </DropdownMenuTrigger>
              </Tip>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={copyWidgetId}>
                  <Copy /> Copy ID
                </DropdownMenuItem>
                <DropdownMenuItem onClick={openSettings}>
                  <Pencil /> Settings
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      {isSingleLayout ? (
        /* === Single Banner Layout (no tabs, no multi-item) === */
        bannersLoading ? (
          <TableLoading rows={1} columns={4} />
        ) : bannersError && !banners ? (
          <QueryError error={bannersError} onRetry={() => refetchBanners()} what="the banner" />
        ) : singleBanner ? (
          <SingleBannerView
            banner={singleBanner}
            onEdit={() => openEditBanner(singleBanner)}
            onDelete={() => deleteItem(singleBanner)}
            onToggleActive={(checked) => updateBanner.mutate({ id: singleBanner.id, isActive: checked })}
            getScheduleStatus={getScheduleStatus}
          />
        ) : (
          <Card>
            <EmptyState
              icon={Image}
              title="No banner set yet."
              action={
                <Button onClick={addItem}>
                  <Plus /> Set banner
                </Button>
              }
            />
          </Card>
        )
      ) : (
        /* === Multi-item Layout (carousel, grid, stories, swipe_strip) === */
        <Tabs defaultValue="items" className="gap-6">
          <TabsList variant="line">
            <TabsTrigger value="items">Items ({sortedBanners.length})</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>

          <TabsContent value="items">
            {bannersError && !banners ? (
              <QueryError error={bannersError} onRetry={() => refetchBanners()} what="the items" />
            ) : (
              <TableCard
                actions={
                  <Button onClick={addItem}>
                    <Plus /> Add item
                  </Button>
                }
              >
                {bannersLoading ? (
                  <TableLoading columns={6} />
                ) : sortedBanners.length === 0 ? (
                  <EmptyState icon={Image} title="No items yet." description="Add one to get started." />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12"><span className="sr-only">Order</span></TableHead>
                        <TableHead className="w-28"><span className="sr-only">Image</span></TableHead>
                        <TableHead>Item</TableHead>
                        <TableHead className="text-right">Impressions</TableHead>
                        <TableHead className="text-right">Clicks</TableHead>
                        <TableHead>On</TableHead>
                        <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortedBanners.map((banner, index) => {
                        const scheduleStatus = getScheduleStatus(banner);
                        return (
                          <TableRow
                            key={banner.id}
                            draggable
                            onDragStart={() => setDragIndex(index)}
                            onDragOver={(e) => { e.preventDefault(); }}
                            onDrop={() => { if (dragIndex !== null && dragIndex !== index) handleDragReorder(dragIndex, index); setDragIndex(null); }}
                            onDragEnd={() => setDragIndex(null)}
                            className={cn('transition-opacity', dragIndex === index && 'opacity-50')}
                          >
                            <TableCell>
                              <div className="flex flex-col items-center gap-0.5">
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon-xs" disabled={index === 0} onClick={() => handleMove(index, 'up')} aria-label={`Move ${banner.title} up`}>
                                      <ChevronUp />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Move up</TooltipContent>
                                </Tooltip>
                                <div className="cursor-grab active:cursor-grabbing">
                                  <GripVertical className="size-4 text-muted-foreground" />
                                </div>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon-xs" disabled={index === sortedBanners.length - 1} onClick={() => handleMove(index, 'down')} aria-label={`Move ${banner.title} down`}>
                                      <ChevronDown />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Move down</TooltipContent>
                                </Tooltip>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="h-16 w-24 rounded bg-muted flex items-center justify-center overflow-hidden shrink-0">
                                {isStoriesLayout && banner.metadata?.storyType === 'text' ? (
                                  <div
                                    className="h-full w-full flex items-center justify-center p-1"
                                    style={{ backgroundColor: banner.metadata?.backgroundColor || '#6366f1' }}
                                  >
                                    <Type className="size-5" style={{ color: banner.metadata?.textColor || '#ffffff' }} />
                                  </div>
                                ) : banner.imageUrl ? (
                                  <img src={banner.imageUrl} alt="" className="h-full w-full object-cover" />
                                ) : (
                                  <Image className="size-6 text-muted-foreground" />
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="max-w-sm">
                              <div className="flex items-center gap-2">
                                <p className="truncate font-medium">{banner.title}</p>
                                {isStoriesLayout && (
                                  <Badge variant="outline">{banner.metadata?.storyType === 'text' ? 'Text' : 'Image'}</Badge>
                                )}
                                <ScheduleBadge status={scheduleStatus} />
                              </div>
                              <p className="truncate text-sm text-muted-foreground">{banner.clickUrl}</p>
                              {(banner.startsAt || banner.expiresAt) && (
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {banner.startsAt && `From: ${formatDate(banner.startsAt)}`}
                                  {banner.startsAt && banner.expiresAt && ' · '}
                                  {banner.expiresAt && `Until: ${formatDate(banner.expiresAt)}`}
                                </p>
                              )}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">{formatNumber(banner.impressions)}</TableCell>
                            <TableCell className="text-right tabular-nums">{formatNumber(banner.clicks)}</TableCell>
                            <TableCell>
                              <Switch aria-label={`Show ${banner.title}`} checked={banner.isActive} onCheckedChange={(checked) => updateBanner.mutate({ id: banner.id, isActive: checked })} />
                            </TableCell>
                            <TableCell>
                              <DropdownMenu>
                                <Tip label={`Actions for ${banner.title}`}>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${banner.title}`}>
                                      <MoreVertical />
                                    </Button>
                                  </DropdownMenuTrigger>
                                </Tip>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem asChild>
                                    <Link to={`/projects/${projectId}/widgets/${type}/${categoryId}/items/${banner.id}/report`}>
                                      <BarChart3 /> Report
                                    </Link>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => openEditBanner(banner)}>
                                    <Pencil /> Edit
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => deleteItem(banner)}>
                                    <Trash2 /> Delete
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </TableCard>
            )}
          </TabsContent>

          <TabsContent value="settings">
            <SettingsDisplay category={category} onEdit={openSettings} />
          </TabsContent>
        </Tabs>
      )}

      {/* Add Banner Dialog */}
      <BannerFormDialog open={showAddBanner} onOpenChange={setShowAddBanner} title={isSingleLayout ? 'Set banner' : 'Add item'} form={bannerForm} setForm={setBannerForm} onSubmit={handleAddBanner} isPending={createBanner.isPending} submitLabel={isSingleLayout ? 'Save changes' : 'Add'} isStories={isStoriesLayout} />

      {/* Edit banner dialog */}
      <BannerFormDialog open={showEditBanner} onOpenChange={(open) => { setShowEditBanner(open); if (!open) setEditingBanner(null); }} title="Edit banner" form={bannerForm} setForm={setBannerForm} onSubmit={handleEditBanner} isPending={updateBanner.isPending} submitLabel="Save changes" isStories={isStoriesLayout} />

      {/* Edit Settings Dialog */}
      <Dialog open={showEditSettings} onOpenChange={setShowEditSettings}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Edit widget settings</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="banner-detail-name">Name</Label>
              <Input id="banner-detail-name" value={settingsForm.name || ''} onChange={(e) => setSettingsForm({ ...settingsForm, name: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="banner-detail-description">Description</Label>
              <Input id="banner-detail-description" value={settingsForm.description || ''} onChange={(e) => setSettingsForm({ ...settingsForm, description: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="banner-detail-aspect-ratio">Aspect ratio</Label>
              <Select value={settingsForm.aspectRatio || '16:9'} onValueChange={(v: string) => setSettingsForm({ ...settingsForm, aspectRatio: v })}>
                <SelectTrigger id="banner-detail-aspect-ratio"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ASPECT_RATIOS.map((r) => (
                    <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="banner-detail-heading">Heading</Label>
              <Input id="banner-detail-heading" value={settingsForm.heading || ''} onChange={(e) => setSettingsForm({ ...settingsForm, heading: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="banner-detail-background-color">Background color</Label>
                <div className="flex gap-2">
                  <Input id="banner-detail-background-color" type="color" value={settingsForm.backgroundColor || '#ffffff'} onChange={(e) => setSettingsForm({ ...settingsForm, backgroundColor: e.target.value })} className="w-12 h-9 p-1" />
                  <Input aria-label="Background hex code" value={settingsForm.backgroundColor || '#ffffff'} onChange={(e) => setSettingsForm({ ...settingsForm, backgroundColor: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="banner-detail-padding-px">Padding (px)</Label>
                <Input id="banner-detail-padding-px" type="number" value={settingsForm.padding ?? 0} onChange={(e) => setSettingsForm({ ...settingsForm, padding: parseInt(e.target.value, 10) || 0 })} />
              </div>
            </div>
            {!isSingleLayout && (
              <>
                <div className="flex items-center justify-between">
                  <Label htmlFor="banner-detail-auto-rotate">Auto rotate</Label>
                  <Switch id="banner-detail-auto-rotate" checked={settingsForm.autoRotate ?? true} onCheckedChange={(checked) => setSettingsForm({ ...settingsForm, autoRotate: checked })} />
                </div>
                {settingsForm.autoRotate && (
                  <div className="space-y-2">
                    <Label htmlFor="banner-detail-rotation-interval-seconds">Rotation interval (seconds)</Label>
                    <Input id="banner-detail-rotation-interval-seconds" type="number" value={settingsForm.rotationInterval ?? 5} onChange={(e) => setSettingsForm({ ...settingsForm, rotationInterval: parseInt(e.target.value, 10) || 5 })} />
                  </div>
                )}
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditSettings(false)}>Cancel</Button>
            <Button onClick={handleSaveSettings} disabled={updateCategory.isPending}>
              {updateCategory.isPending ? 'Saving...' : 'Save changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Page>
  );
}

/* === Single Banner View === */
function SingleBannerView({
  banner,
  onEdit,
  onDelete,
  onToggleActive,
  getScheduleStatus,
}: {
  banner: InAppBanner;
  onEdit: () => void;
  onDelete: () => void;
  onToggleActive: (checked: boolean) => void;
  getScheduleStatus: (b: InAppBanner) => string;
}) {
  const scheduleStatus = getScheduleStatus(banner);

  return (
    <Card>
      <CardContent>
        <div className="flex gap-6">
          {/* Image preview */}
          <div className="h-32 w-48 rounded-lg bg-muted flex items-center justify-center overflow-hidden shrink-0">
            {banner.imageUrl ? (
              <img src={banner.imageUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <Image className="h-8 w-8 text-muted-foreground" />
            )}
          </div>

          {/* Details */}
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-semibold">{banner.title}</h3>
              <ScheduleBadge status={scheduleStatus} />
              {scheduleStatus === 'live' && banner.isActive && <StatusBadge kind="widgetItem" status="live" />}
            </div>
            <p className="text-sm text-muted-foreground truncate">{banner.clickUrl}</p>
            {banner.ctaText && <p className="text-sm">CTA: {banner.ctaText}</p>}
            {(banner.startsAt || banner.expiresAt) && (
              <p className="text-xs text-muted-foreground">
                {banner.startsAt && `From: ${formatDateTime(banner.startsAt)}`}
                {banner.startsAt && banner.expiresAt && ' · '}
                {banner.expiresAt && `Until: ${formatDateTime(banner.expiresAt)}`}
              </p>
            )}
            <div className="flex items-center gap-4 text-sm text-muted-foreground pt-1">
              <div className="flex items-center gap-1"><Eye className="h-4 w-4" /><span>{formatNumber(banner.impressions)} impressions</span></div>
              <div className="flex items-center gap-1"><MousePointer className="h-4 w-4" /><span>{formatNumber(banner.clicks)} clicks</span></div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex shrink-0 items-start gap-2">
            <Switch aria-label={`Show ${banner.title}`} checked={banner.isActive} onCheckedChange={onToggleActive} />
            <DropdownMenu>
              <Tip label={`Actions for ${banner.title}`}>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${banner.title}`}>
                    <MoreVertical />
                  </Button>
                </DropdownMenuTrigger>
              </Tip>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={onEdit}>
                  <Pencil /> Edit
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={onDelete}>
                  <Trash2 /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/* === Settings Display === */
function SettingsDisplay({ category, onEdit }: { category: any; onEdit: () => void }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Widget configuration</CardTitle>
        <CardAction>
          <Button variant="outline" size="sm" onClick={onEdit}><Pencil /> Edit</Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div><span className="text-muted-foreground">Layout</span><p className="font-medium">{humanise(category.layout)}</p></div>
          <div><span className="text-muted-foreground">Aspect ratio</span><p className="font-medium">{category.aspectRatio || 'Auto'}</p></div>
          <div><span className="text-muted-foreground">Auto rotate</span><p className="font-medium">{category.autoRotate ? `Yes (${category.rotationInterval}s)` : 'No'}</p></div>
          <div>
            <span className="text-muted-foreground">Background</span>
            <div className="flex items-center gap-2">
              <div className="h-4 w-4 rounded border" style={{ backgroundColor: category.backgroundColor }} />
              <span className="font-medium">{category.backgroundColor}</span>
            </div>
          </div>
          {category.heading && <div className="col-span-2"><span className="text-muted-foreground">Heading</span><p className="font-medium">{category.heading}</p></div>}
          <div><span className="text-muted-foreground">Padding</span><p className="font-medium">{category.padding}px</p></div>
        </div>
      </CardContent>
    </Card>
  );
}

/* === Reusable Banner Form Dialog === */
function BannerFormDialog({
  open, onOpenChange, title, form, setForm, onSubmit, isPending, submitLabel, isStories = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  form: BannerFormState;
  setForm: (form: BannerFormState) => void;
  onSubmit: () => void;
  isPending: boolean;
  submitLabel: string;
  isStories?: boolean;
}) {
  const uid = useId();
  const [imgError, setImgError] = useState(false);

  const isValid = isStories
    ? form.storyType === 'image'
      ? !!form.imageUrl && (!form.ctaText || !!form.clickUrl)
      : !!form.storyText && !!form.storyBgColor && (!form.ctaText || !!form.clickUrl)
    : !!(form.title && form.imageUrl && form.clickUrl);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn('max-h-[90vh] overflow-y-auto', isStories ? 'max-w-4xl' : 'max-w-2xl')}>
        <DialogHeader>
          <DialogTitle>{isStories ? (form.storyType === 'text' ? 'Text story' : 'Image story') : title}</DialogTitle>
        </DialogHeader>

        <div className={cn(isStories ? 'flex gap-6' : '')}>
          {/* Form side */}
          <div className={cn('space-y-5 py-2', isStories ? 'flex-1 min-w-0' : '')}>

            {/* Story type toggle */}
            {isStories && (
              <div className="flex rounded-lg bg-muted p-1 w-fit">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, storyType: 'image' })}
                  className={cn(
                    'flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-medium transition-all',
                    form.storyType === 'image' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Image className="h-3.5 w-3.5" /> Image
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, storyType: 'text' })}
                  className={cn(
                    'flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-medium transition-all',
                    form.storyType === 'text' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Type className="h-3.5 w-3.5" /> Text
                </button>
              </div>
            )}

            {isStories ? (
              /* === Story-specific fields === */
              <div className="space-y-4">
                {form.storyType === 'image' ? (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor={`${uid}-image-url`} className="text-sm font-medium">Image URL <span className="text-destructive">*</span></Label>
                      <Input id={`${uid}-image-url`}
                        value={form.imageUrl}
                        onChange={(e) => { setForm({ ...form, imageUrl: e.target.value }); setImgError(false); }}
                        placeholder="https://example.com/story.jpg"
                      />
                      {imgError && <p className="text-xs text-destructive">Could not load the image</p>}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor={`${uid}-story-text`} className="text-sm font-medium">Story text <span className="text-destructive">*</span></Label>
                      <Textarea id={`${uid}-story-text`}
                        value={form.storyText}
                        onChange={(e) => setForm({ ...form, storyText: e.target.value })}
                        placeholder="What's your story?"
                        rows={3}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label htmlFor={`${uid}-background-color`} className="text-xs text-muted-foreground">Background color</Label>
                        <div className="flex gap-2">
                          <Input id={`${uid}-background-color`} type="color" value={form.storyBgColor} onChange={(e) => setForm({ ...form, storyBgColor: e.target.value })} className="w-10 h-9 p-1 cursor-pointer" />
                          <Input aria-label="Background hex code" value={form.storyBgColor} onChange={(e) => setForm({ ...form, storyBgColor: e.target.value })} className="flex-1" />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={`${uid}-text-color`} className="text-xs text-muted-foreground">Text color</Label>
                        <div className="flex gap-2">
                          <Input id={`${uid}-text-color`} type="color" value={form.storyTextColor} onChange={(e) => setForm({ ...form, storyTextColor: e.target.value })} className="w-10 h-9 p-1 cursor-pointer" />
                          <Input aria-label="Text hex code" value={form.storyTextColor} onChange={(e) => setForm({ ...form, storyTextColor: e.target.value })} className="flex-1" />
                        </div>
                      </div>
                    </div>
                  </>
                )}

                <div className="space-y-2">
                  <Label htmlFor={`${uid}-cta-text`} className="text-sm font-medium">CTA text <span className="font-normal text-muted-foreground">(optional)</span></Label>
                  <Input id={`${uid}-cta-text`}
                    value={form.ctaText}
                    onChange={(e) => setForm({ ...form, ctaText: e.target.value })}
                    placeholder="e.g. Shop Now"
                  />
                </div>
                {form.ctaText && (
                  <div className="space-y-2">
                    <Label htmlFor={`${uid}-click-url`} className="text-sm font-medium">Click URL <span className="text-destructive">*</span></Label>
                    <Input id={`${uid}-click-url`}
                      value={form.clickUrl}
                      onChange={(e) => setForm({ ...form, clickUrl: e.target.value })}
                      placeholder="https://example.com/offer"
                    />
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor={`${uid}-duration`} className="text-sm font-medium">Duration <span className="font-normal text-muted-foreground">(seconds, optional)</span></Label>
                  <Input id={`${uid}-duration`}
                    type="number"
                    min="1"
                    value={form.duration}
                    onChange={(e) => setForm({ ...form, duration: e.target.value })}
                    placeholder="Default"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor={`${uid}-start-date`} className="text-sm font-medium">Start date</Label>
                    <DateTimePicker id={`${uid}-start-date`} value={form.startsAt} onChange={(date) => setForm({ ...form, startsAt: date })} placeholder="Select start" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`${uid}-end-date`} className="text-sm font-medium">End date</Label>
                    <DateTimePicker id={`${uid}-end-date`} value={form.expiresAt} onChange={(date) => setForm({ ...form, expiresAt: date })} placeholder="Select end" />
                  </div>
                </div>
              </div>
            ) : (
              /* === Standard banner fields === */
              <>
                <div className="rounded-xl border-2 border-dashed border-muted-foreground/20 bg-muted/30 overflow-hidden">
                  {form.imageUrl && !imgError ? (
                    <img src={form.imageUrl} alt="Preview" className="h-40 w-full object-contain bg-muted/50" onError={() => setImgError(true)} />
                  ) : (
                    <div className="h-32 flex flex-col items-center justify-center gap-2">
                      <Image className="h-8 w-8 text-muted-foreground/40" />
                      <p className="text-sm text-muted-foreground/60">{form.imageUrl ? 'Could not load the image' : 'Image preview will appear here'}</p>
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor={`${uid}-title`} className="text-sm font-medium">Title <span className="text-destructive">*</span></Label>
                    <Input id={`${uid}-title`} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Summer Sale Banner" />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor={`${uid}-image-url-2`} className="text-sm font-medium">Image URL <span className="text-destructive">*</span></Label>
                    <Input id={`${uid}-image-url-2`} value={form.imageUrl} onChange={(e) => { setForm({ ...form, imageUrl: e.target.value }); setImgError(false); }} placeholder="https://example.com/banner.jpg" />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor={`${uid}-click-url-2`} className="text-sm font-medium">Click URL <span className="text-destructive">*</span></Label>
                    <Input id={`${uid}-click-url-2`} value={form.clickUrl} onChange={(e) => setForm({ ...form, clickUrl: e.target.value })} placeholder="https://example.com/offer" />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor={`${uid}-cta-text-2`} className="text-sm font-medium">CTA text</Label>
                    <Input id={`${uid}-cta-text-2`} value={form.ctaText} onChange={(e) => setForm({ ...form, ctaText: e.target.value })} placeholder="e.g. Shop Now (optional)" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`${uid}-start-date-2`} className="text-sm font-medium">Start date</Label>
                    <DateTimePicker id={`${uid}-start-date-2`} value={form.startsAt} onChange={(date) => setForm({ ...form, startsAt: date })} placeholder="Select start" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`${uid}-end-date-2`} className="text-sm font-medium">End date</Label>
                    <DateTimePicker id={`${uid}-end-date-2`} value={form.expiresAt} onChange={(date) => setForm({ ...form, expiresAt: date })} placeholder="Select end" />
                  </div>
                </div>
              </>
            )}

            {/* UTM Tracking — shared by both */}
            <div className="border-t pt-4">
              <p className="text-sm font-medium text-muted-foreground mb-3">UTM tracking (optional)</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor={`${uid}-source`} className="text-xs text-muted-foreground">Source</Label>
                  <Input id={`${uid}-source`} value={form.utmSource} onChange={(e) => setForm({ ...form, utmSource: e.target.value })} placeholder="e.g. google" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`${uid}-medium`} className="text-xs text-muted-foreground">Medium</Label>
                  <Input id={`${uid}-medium`} value={form.utmMedium} onChange={(e) => setForm({ ...form, utmMedium: e.target.value })} placeholder="e.g. cpc" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`${uid}-campaign`} className="text-xs text-muted-foreground">Campaign</Label>
                  <Input id={`${uid}-campaign`} value={form.utmCampaign} onChange={(e) => setForm({ ...form, utmCampaign: e.target.value })} placeholder="e.g. summer_sale" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`${uid}-content`} className="text-xs text-muted-foreground">Content</Label>
                  <Input id={`${uid}-content`} value={form.utmContent} onChange={(e) => setForm({ ...form, utmContent: e.target.value })} placeholder="e.g. banner_v2" />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <Label htmlFor={`${uid}-term`} className="text-xs text-muted-foreground">Term</Label>
                  <Input id={`${uid}-term`} value={form.utmTerm} onChange={(e) => setForm({ ...form, utmTerm: e.target.value })} placeholder="e.g. running+shoes" />
                </div>
              </div>
            </div>
          </div>

          {/* Story live preview */}
          {isStories && (
            <div className="hidden md:flex flex-col items-center gap-2 pt-2">
              <p className="text-xs text-muted-foreground">Preview</p>
              <div className="w-[220px] h-[390px] rounded-[1.8rem] border-[4px] border-foreground/20 bg-black overflow-hidden shadow-lg relative">
                {/* Status bar */}
                <div className="relative flex h-5 items-center justify-center">
                  <div className="absolute left-3 text-[8px] font-medium text-white/70">9:41</div>
                  <div className="h-[12px] w-12 rounded-full bg-white/10" />
                </div>
                {/* Progress bar */}
                <div className="px-2 pt-1 flex gap-1">
                  <div className="h-0.5 flex-1 rounded-full bg-white/60" />
                  <div className="h-0.5 flex-1 rounded-full bg-white/20" />
                  <div className="h-0.5 flex-1 rounded-full bg-white/20" />
                </div>
                {/* Story content */}
                <div
                  className="absolute inset-0 top-8 bottom-8 flex items-center justify-center"
                  style={form.storyType === 'text' ? { backgroundColor: form.storyBgColor || '#6366f1' } : undefined}
                >
                  {form.storyType === 'image' ? (
                    form.imageUrl && !imgError ? (
                      <img src={form.imageUrl} alt="" className="w-full h-full object-cover" onError={() => setImgError(true)} />
                    ) : (
                      <div className="text-center">
                        <Image className="mx-auto h-8 w-8 text-white/30" />
                        <p className="text-[10px] text-white/40 mt-1">Add image URL</p>
                      </div>
                    )
                  ) : (
                    <p
                      className="px-4 text-center text-sm font-medium leading-snug"
                      style={{ color: form.storyTextColor || '#ffffff' }}
                    >
                      {form.storyText || 'Your story text'}
                    </p>
                  )}
                </div>
                {/* CTA button */}
                {form.ctaText && (
                  <div className="absolute bottom-10 left-0 right-0 flex justify-center">
                    <div className="rounded-full bg-white/20 backdrop-blur-sm px-5 py-1.5 text-white text-xs font-medium">
                      {form.ctaText}
                    </div>
                  </div>
                )}
                {/* Home indicator */}
                <div className="absolute bottom-1 left-0 right-0 flex justify-center">
                  <div className="h-1 w-16 rounded-full bg-white/20" />
                </div>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={onSubmit} disabled={isPending || !isValid}>
            {isPending ? (
              <>
                <span className="h-4 w-4 mr-2 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Saving...
              </>
            ) : submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
