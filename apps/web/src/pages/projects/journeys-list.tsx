import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Route, Plus, Pencil, Trash2, Play, Pause, AlertTriangle, MoreVertical,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell,
} from '@/components/ui/table';
import {
  Tooltip, TooltipContent, TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  useJourneys,
  useJourneyStats,
  useSetJourneyStatus,
  useDeleteJourney,
  type Journey,
  type JourneyTrigger,
} from '@/hooks/use-journeys';
import { useSegments, type Segment } from '@/hooks/use-segments';
import { toast } from '@/components/ui/use-toast';
import { TableCard } from '@/components/table-card';
import { Page, PageHeader } from '@/components/page';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { TableLoading } from '@/components/loading';
import { errorMessage } from '@/lib/api-error';
import { formatNumber } from '@/lib/format';
import { Tip } from '@/components/tip';

const EDIT_BLOCKED = 'Pause this journey first. People are partway through its steps, so editing an active journey is not allowed.';
const DELETE_BLOCKED = 'Pause this journey first. An active journey cannot be deleted while people are moving through it.';

type StatusAction = 'activate' | 'pause';

function pluralise(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function TriggerLabel({
  trigger, segments,
}: { trigger: JourneyTrigger; segments: Segment[] | undefined }) {
  if (trigger.type === 'event') {
    return <>When someone does <span className="font-medium text-foreground">{trigger.eventName}</span></>;
  }
  const segment = segments?.find((s) => s.id === trigger.segmentId);
  // Segments load separately and can be deleted out from under a journey, so
  // "not found" is only a definite answer once the list has arrived.
  if (!segments) return <>When someone enters an audience</>;
  if (!segment) {
    return (
      <>
        When someone enters{' '}
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="text-destructive">an audience that no longer exists</span>
          </TooltipTrigger>
          <TooltipContent>This audience may have been deleted</TooltipContent>
        </Tooltip>
      </>
    );
  }
  return <>When someone enters <span className="font-medium text-foreground">{segment.name}</span></>;
}

function JourneyCounts({ projectId, journeyId }: { projectId: string; journeyId: string }) {
  const { data: stats, isLoading, isError } = useJourneyStats(projectId, journeyId);

  if (isLoading) return <Skeleton className="h-8 w-24" />;
  if (isError || !stats) return <span className="text-sm text-muted-foreground">—</span>;

  return (
    <div>
      <p className="text-sm font-medium">{formatNumber(stats.active)} inside</p>
      <p className="text-xs text-muted-foreground">
        {formatNumber(stats.completed)} completed · {formatNumber(stats.exited)} exited
        {stats.failed > 0 && <span className="text-destructive"> · {formatNumber(stats.failed)} failed</span>}
      </p>
    </div>
  );
}

export default function JourneysListPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { data: journeys, isLoading, error, refetch } = useJourneys(projectId);
  const { data: segments } = useSegments(projectId);
  const setStatus = useSetJourneyStatus(projectId!);
  const deleteJourney = useDeleteJourney(projectId!);

  const [pending, setPending] = useState<{ journey: Journey; action: StatusAction } | null>(null);
  const [deleting, setDeleting] = useState<Journey | null>(null);

  const confirmStatusChange = () => {
    if (!pending) return;
    const { journey, action } = pending;
    setStatus.mutate(
      { id: journey.id, status: action === 'activate' ? 'active' : 'paused' },
      {
        onSuccess: () => {
          toast({ title: action === 'activate' ? 'Journey activated' : 'Journey paused' });
          setPending(null);
        },
        onError: (err) => {
          toast({
            title: action === 'activate' ? 'Could not activate journey' : 'Could not pause journey',
            description: errorMessage(err),
            variant: 'destructive',
          });
        },
      },
    );
  };

  const confirmDelete = () => {
    if (!deleting) return;
    deleteJourney.mutate(deleting.id, {
      onSuccess: () => {
        toast({ title: 'Journey deleted' });
        setDeleting(null);
      },
      onError: (err) => {
        toast({
          title: 'Could not delete journey',
          description: errorMessage(err),
          variant: 'destructive',
        });
      },
    });
  };

  return (
    <Page>
      <PageHeader
        title="Journeys"
        description="Multi-step campaigns that move people through waits, messages and branches over time."
        actions={
          <Button asChild>
            <Link to={`/projects/${projectId}/journeys/new`}>
              <Plus /> New journey
            </Link>
          </Button>
        }
      />

      <TableCard
        title="Journeys"
        description="Only active journeys enrol new people. Counts update every 30 seconds."
      >
        {isLoading ? (
          <TableLoading columns={6} />
        ) : error && !journeys ? (
          <div className="p-6">
            <QueryError error={error} onRetry={() => refetch()} what="journeys" />
          </div>
        ) : !journeys || journeys.length === 0 ? (
          <EmptyState
            icon={Route}
            title="No journeys yet"
            description="A journey starts when someone does something or joins an audience, then runs them through steps over hours or days — wait, send a push, branch on audience membership, exit."
            action={
              <Button asChild>
                <Link to={`/projects/${projectId}/journeys/new`}>
                  <Plus /> Create your first journey
                </Link>
              </Button>
            }
          />
        ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Trigger</TableHead>
                    <TableHead>Steps</TableHead>
                    <TableHead>People</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {journeys.map((journey) => {
                    const isActive = journey.status === 'active';
                    return (
                      <TableRow key={journey.id}>
                        <TableCell>
                          <Link
                            to={`/projects/${projectId}/journeys/${journey.id}`}
                            className="text-sm font-medium hover:underline"
                          >
                            {journey.name}
                          </Link>
                          {journey.description && (
                            <p className="max-w-xs truncate text-xs text-muted-foreground">
                              {journey.description}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <StatusBadge kind="journey" status={journey.status} />
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          <TriggerLabel trigger={journey.trigger} segments={segments} />
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {pluralise(journey.steps.length, 'step')}
                        </TableCell>
                        <TableCell>
                          <JourneyCounts projectId={projectId!} journeyId={journey.id} />
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <Tip label={`Actions for ${journey.name}`}>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" aria-label={`Actions for ${journey.name}`}>
                                  <MoreVertical />
                                </Button>
                              </DropdownMenuTrigger>
                            </Tip>
                            <DropdownMenuContent align="end" className="w-72!">
                              {isActive ? (
                                <DropdownMenuItem onClick={() => setPending({ journey, action: 'pause' })}>
                                  <Pause className="size-4" /> Pause
                                </DropdownMenuItem>
                              ) : journey.status !== 'archived' ? (
                                <DropdownMenuItem onClick={() => setPending({ journey, action: 'activate' })}>
                                  <Play className="size-4" />
                                  {journey.status === 'paused' ? 'Resume' : 'Activate'}
                                </DropdownMenuItem>
                              ) : null}
                              {isActive ? (
                                <BlockedItem reason={EDIT_BLOCKED}>
                                  <Pencil className="size-4" /> Edit
                                </BlockedItem>
                              ) : (
                                <DropdownMenuItem asChild>
                                  <Link to={`/projects/${projectId}/journeys/${journey.id}`}>
                                    <Pencil className="size-4" /> Edit
                                  </Link>
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuSeparator />
                              {isActive ? (
                                <BlockedItem reason={DELETE_BLOCKED} destructive>
                                  <Trash2 className="size-4" /> Delete
                                </BlockedItem>
                              ) : (
                                <DropdownMenuItem className="text-destructive" onClick={() => setDeleting(journey)}>
                                  <Trash2 className="size-4" /> Delete
                                </DropdownMenuItem>
                              )}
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

      <Dialog open={!!pending} onOpenChange={(open) => !open && setPending(null)}>
        <DialogContent>
          {pending && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {pending.action === 'activate'
                    ? `Activate "${pending.journey.name}"?`
                    : `Pause "${pending.journey.name}"?`}
                </DialogTitle>
                <DialogDescription>
                  {/* Three messages, not two, because resuming is not
                     activating. A first activation only reaches forward;
                     resuming keeps the watermark where the pause left it, so
                     it picks up the backlog that built while it was off — and
                     someone reaching for Pause to stop a mistake needs to hear
                     that runs already in flight will still finish. */}
                  {pending.action !== 'activate'
                    ? 'No new people will be enrolled. People already inside will keep going and finish their remaining steps, including any messages still to be sent.'
                    : pending.journey.status === 'paused'
                      ? 'This journey will start sending real messages again. Enrolment picks up where it paused, so anyone who matched the trigger while it was paused will be enrolled now.'
                      : 'This journey will start sending real messages to real people. Enrolment begins from this moment and does not reach back over people who matched the trigger earlier.'}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setPending(null)}
                  disabled={setStatus.isPending}
                >
                  Cancel
                </Button>
                <Button onClick={confirmStatusChange} disabled={setStatus.isPending}>
                  {setStatus.isPending
                    ? 'Working…'
                    : pending.action === 'activate'
                      ? 'Activate journey'
                      : 'Pause journey'}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent>
          {deleting && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <AlertTriangle className="size-5 text-destructive" />
                  Delete "{deleting.name}"?
                </DialogTitle>
                <DialogDescription>This cannot be undone.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setDeleting(null)}
                  disabled={deleteJourney.isPending}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={confirmDelete}
                  disabled={deleteJourney.isPending}
                >
                  {deleteJourney.isPending ? 'Deleting…' : 'Delete journey'}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </Page>
  );
}

/** A menu item the API would refuse in this state: disabled, with the reason under it. */
function BlockedItem({
  reason, destructive, children,
}: { reason: string; destructive?: boolean; children: React.ReactNode }) {
  return (
    <DropdownMenuItem disabled className={destructive ? 'text-destructive' : undefined}>
      <div className="space-y-0.5">
        <div className="flex items-center gap-2">{children}</div>
        <p className="whitespace-normal text-xs text-muted-foreground">{reason}</p>
      </div>
    </DropdownMenuItem>
  );
}
