import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Bell, Plus, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell,
} from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  usePushConfigStatus,
  usePushLogs,
  NotificationStatus,
} from '@/hooks/use-push-notifications';
import { PushSettingsPanel } from './push-settings-panel';
import { PushTemplatesPanel } from './push-templates-panel';
import { Page, PageHeader } from '@/components/page';
import { TableCard } from '@/components/table-card';
import { QueryError } from '@/components/query-error';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState } from '@/components/empty-state';
import { TableLoading } from '@/components/loading';
import { formatDateTime, formatNumber } from '@/lib/format';

/** Which statuses each filter tab admits. */
const FILTERS: Record<string, NotificationStatus[] | null> = {
  all: null,
  scheduled: ['scheduled', 'queued'],
  sent: ['sent', 'partial'],
  failed: ['failed', 'cancelled'],
};

const audienceLabel = (targetType?: string) => {
  if (targetType === 'segment') return 'Audience';
  if (targetType === 'devices') return 'Device list';
  return 'Everyone';
};

export default function ProjectPushNotificationsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [searchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const [tab, setTab] = useState(
    requestedTab === 'settings' || requestedTab === 'templates' ? requestedTab : 'campaigns',
  );
  const { data: configStatus, isLoading: configLoading, isError: configFailed, error: configError, refetch: refetchConfig } = usePushConfigStatus(projectId);
  const { data: logsResponse, isLoading: logsLoading, error: logsError, refetch } = usePushLogs(projectId);
  const [filter, setFilter] = useState('all');

  const logs = logsResponse?.data ?? [];
  const visible = useMemo(() => {
    const allowed = FILTERS[filter];
    return allowed ? logs.filter((l) => allowed.includes(l.status)) : logs;
  }, [logs, filter]);

  const isConfigured = configStatus?.configured && configStatus?.isActive;
  const newCampaign = (
    <Button asChild disabled={!isConfigured}>
      <Link to={`/projects/${projectId}/push-notifications/new`}>
        <Plus /> New campaign
      </Link>
    </Button>
  );

  return (
    <Page>
      <PageHeader
        title="Push notifications"
        description="Send campaigns to the people who use your app and track how they perform."
        actions={newCampaign}
      />

      {/* `?tab=settings` is how the get-started steps link straight to credentials and test send. */}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList variant="line">
          <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="campaigns" className="space-y-6 pt-4">
          {configFailed && !configStatus && (
            <QueryError error={configError} onRetry={() => refetchConfig()} what="push status" />
          )}
          {!configLoading && !configFailed && !isConfigured && (
            <Alert variant="warning">
              <AlertTriangle />
              <AlertDescription>
                Push is not set up, so nothing can be sent. Add your Firebase
                or Apple credentials under Settings.
              </AlertDescription>
              <div className="col-start-2 mt-2">
                <Button variant="outline" size="sm" onClick={() => setTab('settings')}>
                  Open settings
                </Button>
              </div>
            </Alert>
          )}

          <Tabs value={filter} onValueChange={setFilter}>
            <TabsList switcher>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="scheduled">Scheduled</TabsTrigger>
              <TabsTrigger value="sent">Sent</TabsTrigger>
              <TabsTrigger value="failed">Failed</TabsTrigger>
            </TabsList>
          </Tabs>

          <TableCard
            title="Campaigns"
            // ui-rules-ok: title-case "Delivered" names the column
            description="Accepted is what Firebase took from us; Delivered is what a handset confirmed. They are different numbers."
          >
            {logsLoading ? (
              <TableLoading columns={7} />
            ) : logsError && !logsResponse ? (
              <div className="p-6">
                <QueryError error={logsError} onRetry={() => refetch()} what="campaigns" />
              </div>
            ) : visible.length === 0 ? (
              <EmptyState
                icon={Bell}
                title={logs.length === 0 ? 'No campaigns yet.' : 'No campaigns match this filter.'}
                action={
                  logs.length === 0 && isConfigured ? (
                    <Button asChild variant="outline">
                      <Link to={`/projects/${projectId}/push-notifications/new`}>
                        <Plus /> Create your first campaign
                      </Link>
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Audience</TableHead>
                    <TableHead className="text-right">Accepted</TableHead>
                    <TableHead className="text-right">Delivered</TableHead>
                    <TableHead className="text-right">CTR</TableHead>
                    <TableHead>When</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="max-w-xs">
                        <Link
                          to={`/projects/${projectId}/push-notifications/${log.id}`}
                          className="block truncate font-medium hover:underline"
                        >
                          {log.title}
                        </Link>
                        {log.body && <p className="truncate text-xs text-muted-foreground">{log.body}</p>}
                      </TableCell>
                      <TableCell>
                        <StatusBadge kind="campaign" status={log.status} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">{audienceLabel(log.targetType)}</TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {log.status === 'queued' || log.status === 'sending'
                          ? `${formatNumber(log.processedTokens)}/${formatNumber(log.totalTokens)}`
                          : `${formatNumber(log.successCount)}/${formatNumber(log.totalTokens)}`}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {log.engagement.delivered ? formatNumber(log.engagement.delivered) : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {log.engagement.clickThroughRate === null ? (
                          // Not 0%: nothing has reported yet, and 0% would read as a campaign that flopped.
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="text-muted-foreground">—</span>
                            </TooltipTrigger>
                            <TooltipContent>No delivery reported yet — the app SDK reports these</TooltipContent>
                          </Tooltip>
                        ) : (
                          <span className="font-medium">{formatNumber(log.engagement.clickThroughRate, 1)}%</span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {log.status === 'scheduled' && log.scheduledAt ? (
                          <span className="text-info">{formatDateTime(log.scheduledAt)}</span>
                        ) : (
                          formatDateTime(log.sentAt)
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </TableCard>
        </TabsContent>

        <TabsContent value="templates" className="pt-4">
          <PushTemplatesPanel projectId={projectId!} />
        </TabsContent>

        <TabsContent value="settings" className="pt-4">
          <PushSettingsPanel projectId={projectId!} />
        </TabsContent>
      </Tabs>
    </Page>
  );
}
