import { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  Plus, MessageSquare, Play, Pause, Copy, Trash2,
  Eye, MousePointer, MoreVertical, Search, Maximize, PanelBottom, PanelTop,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  useInAppMessages,
  useActivateMessage,
  usePauseMessage,
  useDuplicateMessage,
  useDeleteInAppMessage,
  type MessageStatus,
} from '@/hooks/use-in-app-messages';
import { humanise } from '@/lib/labels';
import { toast } from '@/components/ui/use-toast';
import { TableCard } from '@/components/table-card';
import { Page, PageHeader } from '@/components/page';
import { StatGrid, StatCard } from '@/components/stat-card';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { StatLoading, TableLoading } from '@/components/loading';
import { useConfirm } from '@/components/confirm';
import { formatNumber, formatPercent } from '@/lib/format';
import { Tip } from '@/components/tip';

const TYPE_LABELS: Record<string, { label: string; icon: LucideIcon }> = {
  modal: { label: 'Modal', icon: MessageSquare },
  bottom_sheet: { label: 'Bottom sheet', icon: PanelBottom },
  banner_top: { label: 'Top banner', icon: PanelTop },
  banner_bottom: { label: 'Bottom banner', icon: PanelBottom },
  fullscreen: { label: 'Full screen', icon: Maximize },
};

const TRIGGER_LABELS: Record<string, string> = {
  immediate: 'Immediate (Push)',
  on_event: 'On event',
  on_screen: 'On screen',
  on_app_open: 'App open',
  scheduled: 'Scheduled',
};

export default function InAppMessagesCampaignListPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<MessageStatus | undefined>(undefined);
  const [searchQuery, setSearchQuery] = useState('');

  const { data, isLoading, error, refetch } = useInAppMessages(projectId, statusFilter);
  const activateMutation = useActivateMessage(projectId!);
  const pauseMutation = usePauseMessage(projectId!);
  const duplicateMutation = useDuplicateMessage(projectId!);
  const deleteMutation = useDeleteInAppMessage(projectId!);
  const confirm = useConfirm();

  const messages = data?.data?.filter((m) =>
    !searchQuery || m.name.toLowerCase().includes(searchQuery.toLowerCase()),
  ) ?? [];

  const handleActivate = async (id: string) => {
    try {
      await activateMutation.mutateAsync(id);
      toast({ title: 'Campaign activated' });
    } catch {
      toast({ title: 'Could not activate', variant: 'destructive' });
    }
  };

  const handlePause = async (id: string) => {
    try {
      await pauseMutation.mutateAsync(id);
      toast({ title: 'Campaign paused' });
    } catch {
      toast({ title: 'Could not pause', variant: 'destructive' });
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      await duplicateMutation.mutateAsync(id);
      toast({ title: 'Campaign duplicated' });
    } catch {
      toast({ title: 'Could not duplicate', variant: 'destructive' });
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: 'Are you sure you want to delete this campaign?',
      description: 'This cannot be undone.',
      confirmLabel: 'Delete campaign',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteMutation.mutateAsync(id);
      toast({ title: 'Campaign deleted' });
    } catch (error: any) {
      toast({ title: error?.message || 'Could not delete', variant: 'destructive' });
    }
  };

  const statusFilters: Array<{ label: string; value: MessageStatus | undefined }> = [
    { label: 'All', value: undefined },
    { label: 'Active', value: 'active' },
    { label: 'Draft', value: 'draft' },
    { label: 'Paused', value: 'paused' },
    { label: 'Scheduled', value: 'scheduled' },
    { label: 'Completed', value: 'completed' },
  ];

  return (
    <Page>
      <PageHeader
        title="In-app messages"
        description="Create and manage in-app messaging campaigns"
        actions={
          <Button onClick={() => navigate(`/projects/${projectId}/in-app-messages/new`)}>
            <Plus /> New campaign
          </Button>
        }
      />

      {isLoading ? (
        <StatLoading />
      ) : error && !data ? (
        <QueryError error={error} onRetry={() => refetch()} what="campaigns" />
      ) : (
        <StatGrid>
          <StatCard label="Total campaigns" value={formatNumber(data?.total ?? 0)} icon={MessageSquare} />
          <StatCard
            label="Active"
            value={formatNumber(data?.data?.filter((m) => m.status === 'active').length ?? 0)}
            icon={Play}
          />
          <StatCard
            label="Total impressions"
            value={formatNumber(data?.data?.reduce((sum, m) => sum + m.totalImpressions, 0) ?? 0)}
            icon={Eye}
          />
          <StatCard
            label="Total clicks"
            value={formatNumber(data?.data?.reduce((sum, m) => sum + m.totalClicks, 0) ?? 0)}
            icon={MousePointer}
          />
        </StatGrid>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Search campaigns"
            placeholder="Search campaigns..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Tabs
          value={statusFilter ?? 'all'}
          onValueChange={(v) => setStatusFilter(v === 'all' ? undefined : (v as MessageStatus))}
        >
          <TabsList switcher>
            {statusFilters.map((f) => (
              <TabsTrigger key={f.label} value={f.value ?? 'all'}>
                {f.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {!(error && !data) && (
      <TableCard>
        {isLoading ? (
          <TableLoading columns={8} />
        ) : messages.length === 0 && (searchQuery || statusFilter) ? (
          <EmptyState icon={MessageSquare} title="No campaigns match this filter." />
        ) : messages.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title="No campaigns yet"
            action={
              <Button asChild>
                <Link to={`/projects/${projectId}/in-app-messages/new`}>
                  <Plus /> Create your first campaign
                </Link>
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[280px]">Campaign</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Trigger</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Impressions</TableHead>
                <TableHead className="text-right">Clicks</TableHead>
                <TableHead className="text-right">CTR</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {messages.map((msg) => {
                const type = TYPE_LABELS[msg.messageType];

                return (
                  <TableRow key={msg.id}>
                    <TableCell>
                      <div className="min-w-0">
                        <Link
                          to={`/projects/${projectId}/in-app-messages/${msg.id}`}
                          className="block truncate font-medium hover:underline"
                        >
                          {msg.name}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">{msg.title}</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">
                      {type ? (
                        <span className="flex items-center gap-2">
                          <type.icon className="size-4 text-muted-foreground" />
                          {type.label}
                        </span>
                      ) : (
                        humanise(msg.messageType)
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {TRIGGER_LABELS[msg.triggerType] || humanise(msg.triggerType)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge kind="inApp" status={msg.status} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(msg.totalImpressions)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(msg.totalClicks)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {formatPercent(msg.totalClicks, msg.totalImpressions)}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <Tip label={`Actions for ${msg.name}`}>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label={`Actions for ${msg.name}`}>
                              <MoreVertical />
                            </Button>
                          </DropdownMenuTrigger>
                        </Tip>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => navigate(`/projects/${projectId}/in-app-messages/${msg.id}/edit`)}>
                            Edit
                          </DropdownMenuItem>
                          {msg.status === 'draft' || msg.status === 'paused' ? (
                            <DropdownMenuItem onClick={() => handleActivate(msg.id)}>
                              <Play className="size-4" /> Activate
                            </DropdownMenuItem>
                          ) : msg.status === 'active' ? (
                            <DropdownMenuItem onClick={() => handlePause(msg.id)}>
                              <Pause className="size-4" /> Pause
                            </DropdownMenuItem>
                          ) : null}
                          <DropdownMenuItem onClick={() => handleDuplicate(msg.id)}>
                            <Copy className="size-4" /> Duplicate
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => handleDelete(msg.id)}
                          >
                            <Trash2 className="size-4" /> Delete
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
    </Page>
  );
}
