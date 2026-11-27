import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Users2, Plus, Pencil, Trash2, AlertTriangle, Zap, Clock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import {
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell,
} from '@/components/ui/table';
import {
  Tooltip, TooltipContent, TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  useSegments, useDeleteSegment, type Segment,
} from '@/hooks/use-segments';
import { toast } from '@/components/ui/use-toast';
import { TableCard } from '@/components/table-card';
import { Page, PageHeader } from '@/components/page';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { TableLoading } from '@/components/loading';
import { errorMessage } from '@/lib/api-error';
import { formatNumber } from '@/lib/format';

/** Summarises a definition in one line, without pretending to be the editor. */
function ruleSummary(segment: Segment): string {
  const definition = segment.definition;
  if (!definition) return '—';
  if (definition.type !== 'group') return '1 rule';

  let events = 0;
  let attributes = 0;
  const walk = (node: typeof definition): void => {
    if (node.type === 'group') {
      node.children.forEach((child) => walk(child as typeof definition));
      return;
    }
    if (node.type === 'behaviour') events += 1;
    else attributes += 1;
  };
  walk(definition);

  const parts: string[] = [];
  if (events > 0) parts.push(`${events} event${events === 1 ? '' : 's'}`);
  if (attributes > 0) parts.push(`${attributes} profile${attributes === 1 ? '' : 's'}`);
  const joiner = definition.operator === 'and' ? 'all' : 'any';
  return parts.length > 0 ? `${parts.join(' + ')} · ${joiner}` : 'empty';
}

function MemberCount({ segment }: { segment: Segment }) {
  if (segment.evaluationMode === 'live') {
    // A live segment holds no stored count — reporting the last materialised
    // figure, or a zero, would both be inventions.
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="text-muted-foreground">counted live</span>
        </TooltipTrigger>
        <TooltipContent>Counted on demand</TooltipContent>
      </Tooltip>
    );
  }
  if (segment.lastMemberCount === null) {
    return <span className="text-muted-foreground">not yet refreshed</span>;
  }
  return (
    <span className="font-medium tabular-nums">
      {formatNumber(segment.lastMemberCount)}
    </span>
  );
}

export default function SegmentsListPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { data: segments, isLoading, error, refetch } = useSegments(projectId);
  const deleteSegment = useDeleteSegment(projectId!);
  const [pendingDelete, setPendingDelete] = useState<Segment | null>(null);

  const handleDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteSegment.mutateAsync(pendingDelete.id);
      toast({ title: 'Audience deleted', description: pendingDelete.name });
      setPendingDelete(null);
    } catch (err) {
      toast({
        title: 'Could not delete',
        description: errorMessage(err),
        variant: 'destructive',
      });
    }
  };

  return (
    <Page>
      <PageHeader
        title="Audiences"
        description="Saved groups of people, built from what they have done and who they are. Target a campaign, a message or a journey with one."
        actions={
          <Button asChild>
            <Link to={`/projects/${projectId}/segments/new`}>
              <Plus /> New audience
            </Link>
          </Button>
        }
      />

      <TableCard
        title="All audiences"
        description={segments ? `${segments.length} defined` : undefined}
      >
        {isLoading ? (
          <TableLoading columns={6} />
        ) : error ? (
          <div className="p-4">
            <QueryError error={error} onRetry={() => refetch()} what="audiences" />
          </div>
        ) : !segments || segments.length === 0 ? (
          <EmptyState
            icon={Users2}
            title="No audiences yet"
            description={'An audience answers \u201cwho should get this?\u201d once, and every campaign after it can reuse the answer. Start with something like \u201cbought in the last 30 days\u201d.'}
            action={
              <Button asChild>
                <Link to={`/projects/${projectId}/segments/new`}>
                  <Plus /> Create one
                </Link>
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Rules</TableHead>
                <TableHead>Evaluation</TableHead>
                <TableHead>Members</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {segments.map((segment) => (
                <TableRow key={segment.id}>
                  <TableCell>
                    <Link
                      to={`/projects/${projectId}/segments/${segment.id}`}
                      className="font-medium hover:underline"
                    >
                      {segment.name}
                    </Link>
                    {segment.description && (
                      <p className="text-xs text-muted-foreground">{segment.description}</p>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{ruleSummary(segment)}</TableCell>
                  <TableCell>
                    <span className="flex items-center gap-1.5 text-sm">
                      {segment.evaluationMode === 'live' ? (
                        <>
                          <Zap className="size-4 text-muted-foreground" /> Live
                        </>
                      ) : (
                        <>
                          <Clock className="size-4 text-muted-foreground" />
                          Every {segment.refreshIntervalMinutes}m
                        </>
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm">
                    <MemberCount segment={segment} />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge kind="audience" status={segment.status} />
                      {segment.errorMessage && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <AlertTriangle className="size-4 text-destructive" aria-label="Error details" />
                          </TooltipTrigger>
                          <TooltipContent className="max-w-xs">{segment.errorMessage}</TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" asChild>
                            <Link
                              to={`/projects/${projectId}/segments/${segment.id}`}
                              aria-label={`Edit ${segment.name}`}
                            >
                              <Pencil />
                            </Link>
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Edit</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete ${segment.name}`}
                            onClick={() => setPendingDelete(segment)}
                          >
                            <Trash2 />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Delete</TooltipContent>
                      </Tooltip>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableCard>

      <Dialog
        open={!!pendingDelete}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete &ldquo;{pendingDelete?.name}&rdquo;?</DialogTitle>
            <DialogDescription>
              Anything still targeting this audience — a campaign, an in-app
              message, a journey trigger or a journey branch — will stop
              resolving once it is gone. Check those first; this cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteSegment.isPending}
            >
              Delete audience
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Page>
  );
}
