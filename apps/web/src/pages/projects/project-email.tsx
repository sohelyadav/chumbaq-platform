import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, Mail, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { toast } from '@/components/ui/use-toast';
import { usePushLogs, type NotificationStatus } from '@/hooks/use-push-notifications';
import {
  useAddSuppression,
  useEmailSettings,
  useRemoveSuppression,
  useSuppressions,
} from '@/hooks/use-email';
import { EmailSettingsPanel } from './email-settings-panel';
import { Page, PageHeader } from '@/components/page';
import { TableCard } from '@/components/table-card';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { TableLoading } from '@/components/loading';
import { Pagination } from '@/components/pagination';
import { useConfirm } from '@/components/confirm';
import { formatDate, formatDateTime, formatNumber } from '@/lib/format';
import { humanise } from '@/lib/labels';

/** Which statuses each filter tab admits. */
const FILTERS: Record<string, NotificationStatus[] | null> = {
  all: null,
  scheduled: ['scheduled', 'queued'],
  sent: ['sent', 'partial'],
  failed: ['failed', 'cancelled'],
};

const REASON_LABEL: Record<string, string> = {
  unsubscribed: 'Unsubscribed',
  bounced: 'Bounced',
  complained: 'Marked as spam',
  manual: 'Added by hand',
};

const SUPPRESSIONS_PAGE_SIZE = 50;
const count = (n: number | undefined) => (n ? formatNumber(n) : '—');

function CampaignList({ projectId, ready }: { projectId: string; ready: boolean }) {
  const { data, isLoading, error, refetch } = usePushLogs(projectId, 'email');
  const [filter, setFilter] = useState('all');
  const logs = data?.data ?? [];
  const visible = useMemo(() => {
    const allowed = FILTERS[filter];
    return allowed ? logs.filter((l) => allowed.includes(l.status)) : logs;
  }, [logs, filter]);

  return (
    <>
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
        description="Sent is what your provider accepted. Delivered, opened and bounced come from its delivery events."
      >
        {isLoading ? (
          <TableLoading columns={8} />
        ) : error ? (
          <div className="p-6">
            <QueryError error={error} onRetry={() => refetch()} what="campaigns" />
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={Mail}
            title={logs.length === 0 ? 'No email campaigns yet.' : 'No campaigns match this filter.'}
            action={
              logs.length === 0 && ready ? (
                <Button asChild variant="outline">
                  <Link to={`/projects/${projectId}/email/new`}>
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
                <TableHead>Subject</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Sent</TableHead>
                <TableHead className="text-right">Delivered</TableHead>
                <TableHead className="text-right">Opened</TableHead>
                <TableHead className="text-right">CTR</TableHead>
                <TableHead className="text-right">Bounced</TableHead>
                <TableHead>When</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((log) => {
                const engagement = log.engagement;
                return (
                  <TableRow key={log.id}>
                    <TableCell className="max-w-xs">
                      <Link
                        to={`/projects/${projectId}/push-notifications/${log.id}`}
                        className="block truncate font-medium hover:underline"
                      >
                        {log.title}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <StatusBadge kind="campaign" status={log.status} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {log.status === 'queued' || log.status === 'sending'
                        ? `${formatNumber(log.processedTokens)}/${formatNumber(log.totalTokens)}`
                        : `${formatNumber(log.successCount)}/${formatNumber(log.totalTokens)}`}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{count(engagement?.delivered)}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{count(engagement?.impressions)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {engagement?.clickThroughRate == null ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="text-muted-foreground">—</span>
                          </TooltipTrigger>
                          <TooltipContent>No delivery events received yet</TooltipContent>
                        </Tooltip>
                      ) : (
                        <span className="font-medium">{engagement.clickThroughRate}%</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{count(engagement?.bounced)}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {log.status === 'scheduled' && log.scheduledAt ? (
                        <span className="text-info">{formatDateTime(log.scheduledAt)}</span>
                      ) : (
                        formatDateTime(log.sentAt)
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </TableCard>
    </>
  );
}

function SuppressionList({ projectId }: { projectId: string }) {
  const [page, setPage] = useState(1);
  const [address, setAddress] = useState('');
  const { data, isLoading, error, refetch } = useSuppressions(projectId, page);
  const add = useAddSuppression(projectId);
  const remove = useRemoveSuppression(projectId);
  const confirm = useConfirm();
  const rows = data?.data ?? [];
  const total = data?.total ?? 0;

  const addOne = async () => {
    try {
      await add.mutateAsync(address.trim());
      setAddress('');
    } catch {
      toast({ title: 'That is not a valid address', variant: 'destructive' });
    }
  };

  const lift = async (value: string) => {
    const ok = await confirm({
      title: `Email ${value} again? Only do this if they asked to be resubscribed.`,
      confirmLabel: 'Resubscribe',
    });
    if (ok) remove.mutate(value);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Suppressed addresses</CardTitle>
          <CardDescription>
            Never emailed, whatever the campaign. Unsubscribes, hard bounces and spam complaints are added automatically.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input aria-label="Email address to suppress" type="email" placeholder="someone@example.com" value={address} onChange={(e) => setAddress(e.target.value)} />
            <Button variant="outline" onClick={addOne} disabled={!address.includes('@') || add.isPending}>
              Suppress
            </Button>
          </div>
        </CardContent>
      </Card>

      <TableCard
        footer={
          total > SUPPRESSIONS_PAGE_SIZE ? (
            <Pagination page={page} pageSize={SUPPRESSIONS_PAGE_SIZE} total={total} onPageChange={setPage} />
          ) : undefined
        }
      >
        {isLoading ? (
          <TableLoading columns={4} rows={3} />
        ) : error ? (
          <div className="p-4">
            <QueryError error={error} onRetry={() => refetch()} what="suppressions" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon={Mail} title="Nobody is suppressed." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Address</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Since</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const reason = REASON_LABEL[row.reason] ?? humanise(row.reason);
                return (
                  <TableRow key={row.id}>
                    <TableCell>{row.address}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.detail ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span>{reason}</span>
                          </TooltipTrigger>
                          <TooltipContent>{row.detail}</TooltipContent>
                        </Tooltip>
                      ) : (
                        reason
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(row.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button size="icon" variant="ghost" onClick={() => lift(row.address)} aria-label={`Resubscribe ${row.address}`}>
                            <Trash2 />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Resubscribe</TooltipContent>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </TableCard>
    </div>
  );
}

export default function ProjectEmailPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { data: status, isLoading, isError, error, refetch } = useEmailSettings(projectId);
  const ready = !!status?.readyToSend;
  const [tab, setTab] = useState(ready || isLoading ? 'campaigns' : 'settings');

  return (
    <Page>
      <PageHeader
        title="Email"
        description="Campaigns sent through your own Amazon SES, Resend or Brevo account, with the same audiences, schedules and experiments as push."
        actions={
          <Button asChild disabled={!ready}>
            <Link to={`/projects/${projectId}/email/new`}>
              <Plus /> New campaign
            </Link>
          </Button>
        }
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList variant="line">
          <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
          <TabsTrigger value="suppressions">Suppressions</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="campaigns" className="space-y-6 pt-4">
          {isError && !status && (
            <QueryError error={error} onRetry={() => refetch()} what="email settings" />
          )}
          {!isLoading && !isError && !ready && (
            <Alert variant="warning">
              <AlertTriangle />
              <AlertDescription>
                Email is not set up yet. Add a sender and connect a provider under Settings.
              </AlertDescription>
              <div className="col-start-2 mt-2">
                <Button variant="outline" size="sm" onClick={() => setTab('settings')}>
                  Open settings
                </Button>
              </div>
            </Alert>
          )}
          <CampaignList projectId={projectId!} ready={ready} />
        </TabsContent>

        <TabsContent value="suppressions" className="pt-4">
          <SuppressionList projectId={projectId!} />
        </TabsContent>

        <TabsContent value="settings" className="pt-4">
          <EmailSettingsPanel projectId={projectId!} />
        </TabsContent>
      </Tabs>
    </Page>
  );
}
