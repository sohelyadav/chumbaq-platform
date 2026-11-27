import { Fragment, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, Download, History } from 'lucide-react';
import type { ProjectActivityEntry } from '@chumbaq/shared';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Label } from '@/components/ui/label';
import { SelectContent, SelectItem, SelectRoot as Select, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useCurrentProject } from '@/contexts/project-context';
import { downloadActivityCsv, useProjectActivity } from '@/hooks/use-project-activity';
import { activitySentence, kindOptions, readActivityFilters, type ActivityFilters } from '@/lib/activity-sentence';
import { can } from '@/lib/project-role';
import { TableCard } from '@/components/table-card';
import { Page, PageHeader } from '@/components/page';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { TableLoading } from '@/components/loading';
import { formatDateTime } from '@/lib/format';

const EMPTY_STATE =
  'Changes to the team, keys, channels and privacy, and every campaign sent, are recorded here and kept for at least 180 days.';

/** Radix Select has no empty value, so "no filter" is this. */
const ANY = 'any';

/** The filters hold UTC days as "YYYY-MM-DD"; the picker wants a Date, so build one for that calendar day. */
function dayToDate(day: string | undefined): Date | undefined {
  const match = day ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(day) : null;
  if (!match) return undefined;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function dateToDay(date: Date | undefined): string | undefined {
  if (!date) return undefined;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The person part of an actor label: "Priya" from "Priya (priya@acme.com)". */
function whoOf(entry: ProjectActivityEntry): { name: string; sub: string | null } {
  if (entry.actorKind === 'staff') return { name: 'Chumbaq support', sub: null };
  const match = /^(.*) \(([^()]+)\)$/.exec(entry.actorLabel);
  if (match && entry.actorKind === 'user') return { name: match[1], sub: match[2] };
  return { name: entry.actorLabel, sub: null };
}

function detailValue(value: unknown): string {
  if (Array.isArray(value)) return value.map(detailValue).join(', ');
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => `${k}: ${detailValue(v)}`)
      .join(', ');
  }
  return String(value);
}

function EntryDetails({ entry }: { entry: ProjectActivityEntry }) {
  const rows: [string, string][] = [['Time (UTC)', entry.occurredAt]];
  if (entry.targetType) rows.push(['Target', [entry.targetType, entry.targetLabel].filter(Boolean).join(': ')]);
  if (entry.targetId) rows.push(['Target id', entry.targetId]);
  for (const [key, value] of Object.entries(entry.details ?? {})) {
    if (value === null || value === undefined || value === '') continue;
    rows.push([key, detailValue(value)]);
  }
  if (entry.userAgent) rows.push(['Browser', entry.userAgent]);
  rows.push(['Action', entry.action]);
  return (
    <dl className="grid grid-cols-[10rem_1fr] gap-x-4 gap-y-1 text-xs">
      {rows.map(([key, value]) => (
        <Fragment key={key}>
          <dt className="text-muted-foreground">{key}</dt>
          <dd className="font-mono break-all">{value}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

/**
 * Who did what in the project, when and from where (`activity.view`: owners and admins).
 * Filters live in the URL, so a filtered view can be linked to (the Members page links
 * to `?group=team`). Privacy entries and the Privacy filter are for owners only; the
 * server leaves them out for everyone else as well.
 */
export default function ProjectActivityPage() {
  const { projectId, project } = useCurrentProject();
  const mayView = can(project, 'activity.view');
  const mayPrivacy = can(project, 'privacy');
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => readActivityFilters(searchParams, mayPrivacy), [searchParams, mayPrivacy]);
  const rangeBackwards = !!filters.from && !!filters.to && filters.from > filters.to;

  const { data, isLoading, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useProjectActivity(
    projectId,
    filters,
    mayView && !rangeBackwards,
  );
  const [expanded, setExpanded] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const entries = data?.pages.flatMap((page) => page.entries) ?? [];
  const actors = data?.pages[0]?.actors ?? [];
  const filtered = Object.keys(filters).length > 0;

  const setFilter = (key: 'person' | 'group' | 'from' | 'to', value: string | undefined) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
    setDownloadError(null);
  };

  const handleDownload = async (current: ActivityFilters) => {
    setDownloading(true);
    setDownloadError(null);
    const refusal = await downloadActivityCsv(projectId, current);
    setDownloading(false);
    setDownloadError(refusal);
  };

  if (!mayView) {
    return (
      <Page>
        <PageHeader title="Activity" />
        <TableCard>
          <EmptyState icon={History} title="Only owners and admins can see the activity log." />
        </TableCard>
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader
        title="Activity"
        description="Who changed what in this project, when, and from where."
        actions={
          <Button variant="outline" disabled={downloading || rangeBackwards} onClick={() => void handleDownload(filters)}>
            <Download />
            {downloading ? 'Preparing…' : 'Download CSV'}
          </Button>
        }
      />

      {downloadError && (
        <Alert variant="destructive">
          <AlertDescription>{downloadError}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor="activity-person">Person</Label>
          <Select value={filters.actor ?? ANY} onValueChange={(v) => setFilter('person', v === ANY ? undefined : v)}>
            <SelectTrigger id="activity-person" className="w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>Everyone</SelectItem>
              {actors.map((actor) => (
                <SelectItem key={actor.userId} value={actor.userId}>
                  {actor.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="activity-kind">Kind</Label>
          <Select value={filters.group ?? ANY} onValueChange={(v) => setFilter('group', v === ANY ? undefined : v)}>
            <SelectTrigger id="activity-kind" className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>All kinds</SelectItem>
              {kindOptions(mayPrivacy).map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="activity-from">From</Label>
          <DateTimePicker
            dateOnly
            id="activity-from"
            className="w-40"
            placeholder="Any date"
            value={dayToDate(filters.from)}
            onChange={(date) => setFilter('from', dateToDay(date))}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="activity-to">To</Label>
          <DateTimePicker
            dateOnly
            id="activity-to"
            className="w-40"
            placeholder="Any date"
            value={dayToDate(filters.to)}
            onChange={(date) => setFilter('to', dateToDay(date))}
          />
        </div>
        {filtered && (
          <Button variant="ghost" onClick={() => setSearchParams(new URLSearchParams(), { replace: true })}>
            Clear filters
          </Button>
        )}
      </div>

      <TableCard
        title="Activity log"
        description="Newest first. Dates in the filters are UTC days."
        footer={
          hasNextPage && (
            <div className="flex justify-center">
              <Button variant="outline" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
                {isFetchingNextPage ? 'Loading…' : 'Load more'}
              </Button>
            </div>
          )
        }
      >
        {rangeBackwards ? (
          <p className="p-4 text-sm text-destructive">The start date is after the end date.</p>
        ) : error ? (
          <div className="p-4">
            <QueryError error={error} onRetry={() => refetch()} what="the activity log" />
          </div>
        ) : isLoading ? (
          <TableLoading columns={5} rows={4} />
        ) : entries.length === 0 ? (
          <EmptyState
            icon={History}
            title={filtered ? 'No activity matches these filters.' : 'Nothing here yet.'}
            description={filtered ? undefined : EMPTY_STATE}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8" />
                <TableHead className="w-44">When</TableHead>
                <TableHead className="w-56">Who</TableHead>
                <TableHead>What</TableHead>
                <TableHead className="w-40">Where</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((entry) => {
                const open = expanded === entry.id;
                const who = whoOf(entry);
                return (
                  <Fragment key={entry.id}>
                    <TableRow aria-expanded={open}>
                      <TableCell className="text-muted-foreground">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              aria-label={open ? 'Hide details' : 'Show details'}
                              onClick={() => setExpanded(open ? null : entry.id)}
                              className="hover:text-foreground"
                            >
                              {open ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                            </button>
                          </TooltipTrigger>
                          <TooltipContent>{open ? 'Hide details' : 'Show details'}</TooltipContent>
                        </Tooltip>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm">
                        <time dateTime={entry.occurredAt} title={`${entry.occurredAt.replace('T', ' ').replace(/\.\d+Z$/, '')} UTC`}>
                          {formatDateTime(entry.occurredAt)}
                        </time>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm font-medium">{who.name}</p>
                        {who.sub && <p className="text-xs text-muted-foreground">{who.sub}</p>}
                      </TableCell>
                      {/* The Who column has the email, so the sentence names them as the spec does: "Priya sent ...". */}
                      <TableCell className="whitespace-normal text-sm">
                        {activitySentence({ ...entry, actorLabel: who.name })}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {entry.ipAddress || entry.country ? (
                          <>
                            <p className="font-mono">{entry.ipAddress ?? ''}</p>
                            {entry.country && <p>{entry.country}</p>}
                          </>
                        ) : (
                          '—'
                        )}
                      </TableCell>
                    </TableRow>
                    {open && (
                      <TableRow className="bg-muted/40 hover:bg-muted/40">
                        <TableCell />
                        <TableCell colSpan={4} className="whitespace-normal">
                          <EntryDetails entry={entry} />
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        )}
      </TableCard>
    </Page>
  );
}
