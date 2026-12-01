import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { ArrowLeft, RefreshCw, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  useImportedCohort,
  useCohortMembers,
  useCohortPushStats,
  useSyncCohort,
  useSendPushToCohort,
} from '@/hooks/use-mixpanel-cohorts';
import { toast } from '@/components/ui/use-toast';
import { TableCard } from '@/components/table-card';
import { isNotFound } from '@/lib/api';
import { Page, PageHeader } from '@/components/page';
import { StatGrid, StatCard } from '@/components/stat-card';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { Pagination } from '@/components/pagination';
import { PageLoading, TableLoading } from '@/components/loading';
import { formatDateTime, formatNumber } from '@/lib/format';
import { humanise } from '@/lib/labels';

interface PushForm {
  title: string;
  body: string;
  deepLinkUrl?: string;
  android: boolean;
  ios: boolean;
}

type ResolvedFilter = 'all' | 'resolved' | 'unresolved';

export default function MixpanelCohortDetailPage() {
  const { projectId, cohortId } = useParams<{ projectId: string; cohortId: string }>();

  const [page, setPage] = useState(1);
  const [resolvedFilter, setResolvedFilter] = useState<ResolvedFilter>('all');

  const { data: cohort, isLoading: cohortLoading, error: cohortError, refetch: refetchCohort } = useImportedCohort(projectId, cohortId);
  const pushStatsQ = useCohortPushStats(projectId, cohortId);
  const { data: pushStats } = pushStatsQ;
  const syncCohort = useSyncCohort(projectId!, cohortId!);
  const sendPush = useSendPushToCohort(projectId!, cohortId!);

  const resolvedParam =
    resolvedFilter === 'resolved' ? true : resolvedFilter === 'unresolved' ? false : undefined;

  const membersQ = useCohortMembers(
    projectId,
    cohortId,
    { page, limit: 50, resolved: resolvedParam },
  );
  const { data: membersData, isLoading: membersLoading } = membersQ;

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PushForm>({
    defaultValues: { android: true, ios: true },
  });

  const handleSync = async () => {
    try {
      await syncCohort.mutateAsync();
      toast({ title: 'Sync started' });
    } catch {
      toast({ title: 'Error', description: 'Could not sync cohort', variant: 'destructive' });
    }
  };

  const onSendPush = async (data: PushForm) => {
    const platforms: string[] = [];
    if (data.android) platforms.push('android');
    if (data.ios) platforms.push('ios');

    try {
      const result = await sendPush.mutateAsync({
        title: data.title,
        body: data.body,
        deepLinkUrl: data.deepLinkUrl || undefined,
        platforms: platforms.length > 0 ? platforms : undefined,
      });
      toast({
        title: 'Push campaign queued',
        description: `Sending to ${result.devicesTargeted} device(s).`,
      });
      reset();
    } catch {
      toast({ title: 'Error', description: 'Could not send push', variant: 'destructive' });
    }
  };

  if (cohortLoading) return <PageLoading />;

  // A missing, foreign or malformed id is not found; anything else is a failed load.
  if (cohortError && !cohort && !isNotFound(cohortError)) {
    return (
      <Page>
        <QueryError error={cohortError} onRetry={() => refetchCohort()} what="this cohort" />
      </Page>
    );
  }

  if (!cohort) {
    return (
      <Page>
        <EmptyState
          icon={Users}
          title="Cohort not found"
          action={
            <Button variant="outline" asChild>
              <Link to={`/projects/${projectId}/mixpanel/cohorts`}>
                <ArrowLeft /> Back to cohorts
              </Link>
            </Button>
          }
        />
      </Page>
    );
  }

  const meta = membersData?.meta;

  return (
    <Page>
      <PageHeader
        title={cohort.name}
        back={{ to: `/projects/${projectId}/mixpanel/cohorts`, label: 'Mixpanel cohorts' }}
        badge={<StatusBadge kind="cohort" status={cohort.status} />}
        description={cohort.lastSyncedAt ? `Last synced: ${formatDateTime(cohort.lastSyncedAt)}` : undefined}
        actions={
          <Button
            variant="outline"
            onClick={handleSync}
            disabled={syncCohort.isPending || cohort.status === 'syncing'}
          >
            <RefreshCw />
            {syncCohort.isPending ? 'Syncing...' : 'Sync'}
          </Button>
        }
      />

      <StatGrid>
        <StatCard label="Mixpanel count" value={formatNumber(cohort.mixpanelUserCount)} />
        <StatCard label="Resolved" value={formatNumber(cohort.resolvedCount)} />
        <StatCard label="Unresolved" value={formatNumber(cohort.unresolvedCount)} />
        <StatCard
          label="Push enabled"
          value={pushStatsQ.isLoading ? <Skeleton className="h-8 w-16" /> : formatNumber(pushStats?.pushEnabled)}
        />
      </StatGrid>
      {pushStatsQ.error && !pushStats && (
        <QueryError error={pushStatsQ.error} onRetry={() => pushStatsQ.refetch()} what="push stats" />
      )}
      <p className="text-sm text-muted-foreground">
        A Mixpanel member is matched to a person when its distinct ID is the user ID your app
        identifies them with, or when its email is an address that person confirmed from the link
        we sent and nobody else in this project has. Anything else stays unresolved, so a member
        can't be claimed by someone who just reports their ID or email from an app.
      </p>

      <Card>
        <CardHeader>
          <CardTitle>Send push campaign</CardTitle>
          <CardDescription>Send a push notification to all push-enabled members.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSendPush)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="mixpanel-cohort-detail-title">Title</Label>
                <Input id="mixpanel-cohort-detail-title"
                  placeholder="Notification title"
                  {...register('title', { required: 'Title is required' })}
                />
                {errors.title && (
                  <p className="text-sm text-destructive">{errors.title.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="mixpanel-cohort-detail-body">Body</Label>
                <Input id="mixpanel-cohort-detail-body"
                  placeholder="Notification body"
                  {...register('body', { required: 'Body is required' })}
                />
                {errors.body && (
                  <p className="text-sm text-destructive">{errors.body.message}</p>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="mixpanel-cohort-detail-deep-link-url-optional">Deep link URL (optional)</Label>
              <Input id="mixpanel-cohort-detail-deep-link-url-optional" placeholder="myapp://screen/path" {...register('deepLinkUrl')} />
            </div>
            <div className="space-y-2">
              <Label>Platforms</Label>
              <div className="flex items-center gap-4">
                {(['android', 'ios'] as const).map((platform) => (
                  <Controller
                    key={platform}
                    control={control}
                    name={platform}
                    render={({ field }) => (
                      <label className="flex cursor-pointer items-center gap-2 text-sm">
                        <Checkbox checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} />
                        {humanise(platform)}
                      </label>
                    )}
                  />
                ))}
              </div>
            </div>
            <Button type="submit" disabled={isSubmitting || sendPush.isPending}>
              {isSubmitting || sendPush.isPending ? 'Sending...' : 'Send push'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <TableCard
        title="Members"
        description={meta ? `${formatNumber(meta.total)} total members` : undefined}
        actions={
          <Tabs
            value={resolvedFilter}
            onValueChange={(f) => { setResolvedFilter(f as ResolvedFilter); setPage(1); }}
          >
            <TabsList switcher>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="resolved">Resolved</TabsTrigger>
              <TabsTrigger value="unresolved">Unresolved</TabsTrigger>
            </TabsList>
          </Tabs>
        }
        footer={meta && meta.total > 50 && <Pagination page={meta.page} pageSize={50} total={meta.total} onPageChange={setPage} />}
      >
        {membersLoading ? (
          <TableLoading columns={4} />
        ) : membersQ.error && !membersData ? (
          <div className="p-6">
            <QueryError error={membersQ.error} onRetry={() => membersQ.refetch()} what="members" />
          </div>
        ) : !membersData?.data || membersData.data.length === 0 ? (
          <EmptyState icon={Users} title="No members found." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Distinct ID</TableHead>
                <TableHead>Resolved</TableHead>
                <TableHead>Resolved by</TableHead>
                <TableHead>Added at</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {membersData.data.map((member) => (
                <TableRow key={member.id}>
                  <TableCell className="font-mono text-xs">{member.mixpanelDistinctId}</TableCell>
                  <TableCell>
                    <StatusBadge kind="cohortMember" status={member.isResolved ? 'resolved' : 'unresolved'} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {member.resolvedBy ? humanise(member.resolvedBy) : '—'}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatDateTime(member.addedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableCard>
    </Page>
  );
}
