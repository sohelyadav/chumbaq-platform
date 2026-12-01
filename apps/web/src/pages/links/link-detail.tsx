import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Copy, Check, ExternalLink, Pencil, Trash2, ArrowLeft, Download,
  FlaskConical, Plus, MousePointerClick, Users, Store, Smartphone, TrendingUp,
  MoreVertical, Globe, BarChart3, TestTube, QrCode,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardAction, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { useLink, useDeleteLink, useLinkQrCode } from '@/hooks/use-links';
import { useLinkAnalytics } from '@/hooks/use-analytics';
import { useLinkVariants, useCreateLinkVariant, useDeleteLinkVariant } from '@/hooks/use-link-variants';
import api, { isNotFound } from '@/lib/api';
import { ClicksChart, ranges as clickRanges } from '@/components/analytics/clicks-chart';
import { DeviceBreakdown } from '@/components/analytics/device-breakdown';
import { ReferrerTable } from '@/components/analytics/referrer-table';
import { GeoTable } from '@/components/analytics/geo-table';
import { ConversionFunnel } from '@/components/analytics/conversion-funnel';
import { toast } from '@/components/ui/use-toast';
import { Page, PageHeader } from '@/components/page';
import { StatGrid, StatCard } from '@/components/stat-card';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { PageLoading, StatLoading } from '@/components/loading';
import { formatDate, formatNumber, formatPercent } from '@/lib/format';
import { Tip } from '@/components/tip';

function linkStatus(link: { isActive: boolean; expiresAt: string | null }) {
  if (!link.isActive) return 'inactive';
  if (link.expiresAt && new Date(link.expiresAt) < new Date()) return 'expired';
  return 'active';
}

export default function LinkDetailPage() {
  const { projectId, linkId } = useParams<{ projectId: string; linkId: string }>();
  const navigate = useNavigate();
  const { data: link, isLoading, error, refetch } = useLink(linkId);
  const analyticsQ = useLinkAnalytics(linkId);
  const { data: analytics } = analyticsQ;
  const { data: qrData } = useLinkQrCode(linkId);
  const variantsQ = useLinkVariants(linkId);
  const { data: variants } = variantsQ;
  const createVariant = useCreateLinkVariant(linkId!);
  const deleteVariant = useDeleteLinkVariant(linkId!);
  const deleteLink = useDeleteLink();
  const [copied, setCopied] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [showAddVariant, setShowAddVariant] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [clickRangeIdx, setClickRangeIdx] = useState(0);
  const [variantForm, setVariantForm] = useState({ name: '', longUrl: '', weight: 50 });

  const shortUrl = link ? `${window.location.origin}/${link.shortCode}` : '';

  const copyToClipboard = async () => {
    await navigator.clipboard.writeText(shortUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDelete = async () => {
    if (!linkId) return;
    try {
      await deleteLink.mutateAsync(linkId);
      toast({ title: 'Link deleted' });
      navigate(`/projects/${projectId}/links`);
    } catch {
      toast({ title: 'Error', description: 'Could not delete link', variant: 'destructive' });
    }
    setShowDelete(false);
  };

  const handleExportCsv = async () => {
    try {
      const response = await api.get(`/api/links/${linkId}/analytics/export`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `analytics-${linkId}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      toast({ title: 'Export failed', variant: 'destructive' });
    }
  };

  const handleDownloadSvg = async () => {
    try {
      const response = await api.get(`/api/links/${linkId}/qr`, { params: { format: 'svg' } });
      const svgData = response.data?.data?.qrCode || response.data?.qrCode || response.data;
      const blob = new Blob([svgData], { type: 'image/svg+xml' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `qr-${link?.shortCode}.svg`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      toast({ title: 'Download failed', variant: 'destructive' });
    }
  };

  if (isLoading) return <PageLoading />;

  // A missing, foreign or malformed id is not found; anything else is a failed load.
  if (error && !link && !isNotFound(error)) {
    return (
      <Page>
        <QueryError error={error} onRetry={() => refetch()} what="this link" />
      </Page>
    );
  }

  if (!link) {
    return (
      <Page>
        <EmptyState
          icon={Globe}
          title="Link not found"
          action={
            <Button variant="outline" asChild>
              <Link to={`/projects/${projectId}/links`}>
                <ArrowLeft /> Back to links
              </Link>
            </Button>
          }
        />
      </Page>
    );
  }

  const name = link.title || link.shortCode;
  const hasDeepLink = !!(link.iosUrl || link.androidUrl);
  const stats = analytics
    ? [
        { label: 'Total clicks', raw: analytics.totalClicks, shown: formatNumber(analytics.totalClicks), icon: MousePointerClick, configured: true },
        { label: 'Unique visitors', raw: analytics.uniqueVisitors, shown: formatNumber(analytics.uniqueVisitors), icon: Users, configured: true },
        { label: 'Store redirects', raw: analytics.storeRedirects, shown: formatNumber(analytics.storeRedirects), icon: Store, configured: hasDeepLink },
        { label: 'Installs', raw: analytics.matchedInstalls, shown: formatNumber(analytics.matchedInstalls), icon: Smartphone, configured: hasDeepLink },
        { label: 'Conversion', raw: analytics.conversionRate, shown: formatPercent(analytics.conversionRate, 1), icon: TrendingUp, configured: hasDeepLink },
      ]
    : [];

  return (
    <Page>
      <PageHeader
        title={name}
        back={{ to: `/projects/${projectId}/links`, label: 'Links' }}
        badge={<StatusBadge kind="link" status={linkStatus(link)} />}
        actions={
          <DropdownMenu>
            <Tip label={`Actions for ${name}`}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={`Actions for ${name}`}>
                  <MoreVertical />
                </Button>
              </DropdownMenuTrigger>
            </Tip>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <Link to={`/projects/${projectId}/links/${linkId}/edit`}>
                  <Pencil /> Edit link
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleExportCsv}>
                <Download /> Export CSV
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setShowDelete(true)}>
                <Trash2 /> Delete link
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />

      <Tabs defaultValue="overview" className="gap-6">
        <TabsList variant="line">
          <TabsTrigger value="overview" className="gap-1.5">
            <BarChart3 /> Overview
          </TabsTrigger>
          <TabsTrigger value="geography" className="gap-1.5">
            <Globe /> Geography
          </TabsTrigger>
          <TabsTrigger value="attribution" className="gap-1.5">
            <TrendingUp /> Referrers & conversions
          </TabsTrigger>
          <TabsTrigger value="ab" className="gap-1.5">
            <TestTube /> A/B testing
          </TabsTrigger>
        </TabsList>

        {/* ===== TAB 1: Overview ===== */}
        <TabsContent value="overview" className="space-y-6">
          {analyticsQ.isLoading ? (
            <StatLoading count={5} />
          ) : analyticsQ.error ? (
            <QueryError error={analyticsQ.error} onRetry={() => analyticsQ.refetch()} what="link analytics" />
          ) : (
            stats.length > 0 && (
              <StatGrid className="lg:grid-cols-5">
                {stats.map((stat) => {
                  const notConfigured = !stat.configured && stat.raw === 0;
                  return (
                    <StatCard
                      key={stat.label}
                      label={stat.label}
                      icon={stat.icon}
                      value={
                        notConfigured ? (
                          <span className="text-sm font-normal text-muted-foreground">Not configured</span>
                        ) : (
                          stat.shown
                        )
                      }
                    />
                  );
                })}
              </StatGrid>
            )
          )}

          <div className="grid items-stretch gap-4 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle>Click trends</CardTitle>
                <CardAction>
                  <Tabs value={String(clickRangeIdx)} onValueChange={(v) => setClickRangeIdx(Number(v))}>
                    <TabsList switcher>
                      {clickRanges.map((r, i) => (
                        <TabsTrigger key={r.label} value={String(i)}>
                          {r.label}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </Tabs>
                </CardAction>
              </CardHeader>
              <CardContent>
                <div className="h-[240px]">
                  <ClicksChart linkId={linkId!} hideFilters rangeIdx={clickRangeIdx} onRangeChange={setClickRangeIdx} />
                </div>
              </CardContent>
            </Card>

            <div className="lg:col-span-2">
              <Card>
                <CardContent className="space-y-3">
                  {/* Short URL */}
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <p className="text-xs font-medium text-muted-foreground">Short URL</p>
                      <div className="flex items-center gap-1.5">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button variant="outline" size="icon-sm" onClick={copyToClipboard} aria-label="Copy short link">
                              {copied ? <Check className="text-success" /> : <Copy />}
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Copy short link</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button variant="outline" size="icon-sm" onClick={() => setShowQr(true)} aria-label="Show QR code">
                              <QrCode />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Show QR code</TooltipContent>
                        </Tooltip>
                      </div>
                    </div>
                    <code className="block truncate font-mono text-xs font-medium tracking-tight">{shortUrl}</code>
                  </div>
                  <Separator />
                  <div>
                    <p className="mb-0.5 text-xs text-muted-foreground">Destination</p>
                    <a href={link.longUrl} target="_blank" rel="noopener noreferrer" className="block truncate text-xs hover:underline">
                      {link.longUrl}
                      <ExternalLink className="ml-1 inline size-3 text-muted-foreground" />
                    </a>
                  </div>
                  <Separator />
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted-foreground">Created</p>
                      <p className="text-xs">{formatDate(link.createdAt)}</p>
                    </div>
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted-foreground">Expires</p>
                      <p className="text-xs">{link.expiresAt ? formatDate(link.expiresAt) : 'Never'}</p>
                    </div>
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted-foreground">Platforms</p>
                      <div className="flex gap-1.5">
                        <Badge variant={link.iosUrl ? 'default' : 'outline'}>iOS</Badge>
                        <Badge variant={link.androidUrl ? 'default' : 'outline'}>Android</Badge>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted-foreground">Project</p>
                      <p className="text-xs">{link.project?.name || link.projectId}</p>
                    </div>
                  </div>
                  {link.tags && link.tags.length > 0 && (
                    <>
                      <Separator />
                      <div className="flex flex-wrap gap-1">
                        {link.tags.map((tag) => (
                          <Badge key={tag} variant="secondary">{tag}</Badge>
                        ))}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Devices & browsers</CardTitle>
            </CardHeader>
            <CardContent>
              <DeviceBreakdown linkId={linkId!} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ===== TAB 2: Geography ===== */}
        <TabsContent value="geography" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Geographic distribution</CardTitle>
              <CardDescription>Where your clicks are coming from</CardDescription>
            </CardHeader>
            <CardContent>
              <GeoTable linkId={linkId!} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ===== TAB 3: Referrers & conversions ===== */}
        <TabsContent value="attribution" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Referrers</CardTitle>
              <CardDescription>Where people are finding your link</CardDescription>
            </CardHeader>
            <CardContent>
              <ReferrerTable linkId={linkId!} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Conversion funnel</CardTitle>
              <CardDescription>From click to install to conversion</CardDescription>
            </CardHeader>
            <CardContent>
              <ConversionFunnel linkId={linkId!} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ===== TAB 4: A/B testing ===== */}
        <TabsContent value="ab" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>A/B testing</CardTitle>
              <CardDescription>Split traffic between multiple destinations</CardDescription>
              <CardAction>
                <Button size="sm" onClick={() => setShowAddVariant(true)}>
                  <Plus /> Add variant
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent>
              {variantsQ.isLoading ? (
                <Skeleton className="h-24 rounded-lg" />
              ) : variantsQ.error ? (
                <QueryError error={variantsQ.error} onRetry={() => variantsQ.refetch()} what="variants" />
              ) : variants && variants.length > 0 ? (
                <div className="space-y-2">
                  {variants.map((v) => (
                    <div key={v.id} className="flex items-center justify-between rounded-lg border p-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{v.name}</p>
                        <p className="max-w-md truncate text-xs text-muted-foreground">{v.longUrl}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <div className="text-right text-xs tabular-nums">
                          <p className="font-medium">{v.weight}% traffic</p>
                          <p className="text-muted-foreground">{formatNumber(v.clicks)} clicks</p>
                        </div>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Delete variant ${v.name}`}
                              onClick={() => deleteVariant.mutate(v.id)}
                            >
                              <Trash2 className="text-destructive" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Delete variant</TooltipContent>
                        </Tooltip>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={FlaskConical}
                  title="No variants configured"
                  description="Add variants to split traffic between multiple destinations"
                  action={
                    <Button size="sm" onClick={() => setShowAddVariant(true)}>
                      <Plus /> Add first variant
                    </Button>
                  }
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add variant dialog */}
      <Dialog open={showAddVariant} onOpenChange={setShowAddVariant}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add A/B test variant</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="link-detail-variant-name">Variant name</Label>
              <Input id="link-detail-variant-name"
                value={variantForm.name}
                onChange={(e) => setVariantForm({ ...variantForm, name: e.target.value })}
                placeholder="e.g., Variant B"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="link-detail-destination-url">Destination URL</Label>
              <Input id="link-detail-destination-url"
                value={variantForm.longUrl}
                onChange={(e) => setVariantForm({ ...variantForm, longUrl: e.target.value })}
                placeholder="https://example.com/page-b"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="link-detail-traffic-weight">Traffic weight (%)</Label>
              <Input id="link-detail-traffic-weight"
                type="number"
                min={0}
                max={100}
                value={variantForm.weight}
                onChange={(e) => setVariantForm({ ...variantForm, weight: parseInt(e.target.value) || 0 })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddVariant(false)}>Cancel</Button>
            <Button
              onClick={async () => {
                await createVariant.mutateAsync(variantForm);
                setShowAddVariant(false);
                setVariantForm({ name: '', longUrl: '', weight: 50 });
              }}
              disabled={createVariant.isPending || !variantForm.name || !variantForm.longUrl}
            >
              {createVariant.isPending ? 'Adding...' : 'Add variant'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* QR code dialog */}
      <Dialog open={showQr} onOpenChange={setShowQr}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle>QR code</DialogTitle>
            <DialogDescription className="truncate">{shortUrl}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4 py-2">
            {qrData ? (
              <>
                <img src={qrData.qrCode} alt="QR code" className="w-52 h-52 rounded-lg" />
                <div className="flex gap-2">
                  <a href={qrData.qrCode} download={`qr-${link?.shortCode}.png`}>
                    <Button variant="outline" size="sm">
                      <Download className="mr-1.5 h-3.5 w-3.5" /> PNG
                    </Button>
                  </a>
                  <Button variant="outline" size="sm" onClick={handleDownloadSvg}>
                    <Download className="mr-1.5 h-3.5 w-3.5" /> SVG
                  </Button>
                </div>
              </>
            ) : (
              <Skeleton className="size-52 rounded-lg" />
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete dialog */}
      <Dialog open={showDelete} onOpenChange={setShowDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete link</DialogTitle>
            <DialogDescription>
              This will permanently delete this link and all its analytics data.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDelete(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleteLink.isPending}>
              {deleteLink.isPending ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Page>
  );
}
