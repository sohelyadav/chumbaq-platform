import { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { MoreVertical, Settings, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  SelectRoot as Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  useImportedCohorts,
  useAvailableCohorts,
  useImportCohort,
  useSyncCohort,
  useDeleteCohort,
  MixpanelCohort,
} from '@/hooks/use-mixpanel-cohorts';
import { toast } from '@/components/ui/use-toast';
import { TableCard } from '@/components/table-card';
import { Page, PageHeader } from '@/components/page';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { TableLoading } from '@/components/loading';
import { useConfirm } from '@/components/confirm';
import { formatDateTime, formatNumber } from '@/lib/format';
import { Tip } from '@/components/tip';

function CohortRow({
  cohort,
  projectId,
  onView,
}: {
  cohort: MixpanelCohort;
  projectId: string;
  onView: (id: string) => void;
}) {
  const confirm = useConfirm();
  const syncCohort = useSyncCohort(projectId, cohort.id);
  const deleteCohort = useDeleteCohort(projectId);

  const handleSync = async () => {
    try {
      await syncCohort.mutateAsync();
      toast({ title: 'Sync started' });
    } catch {
      toast({ title: 'Error', description: 'Could not sync cohort', variant: 'destructive' });
    }
  };

  const handleDelete = async () => {
    const ok = await confirm({
      title: `Delete cohort "${cohort.name}"?`,
      description: 'This cannot be undone.',
      confirmLabel: 'Delete cohort',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteCohort.mutateAsync(cohort.id);
      toast({ title: 'Cohort deleted' });
    } catch {
      toast({ title: 'Error', description: 'Could not delete cohort', variant: 'destructive' });
    }
  };

  return (
    <TableRow>
      <TableCell className="font-medium">
        <Link to={`/projects/${projectId}/mixpanel/cohorts/${cohort.id}`} className="hover:underline">
          {cohort.name}
        </Link>
      </TableCell>
      <TableCell>
        <StatusBadge kind="cohort" status={cohort.status} />
      </TableCell>
      <TableCell className="text-right tabular-nums text-muted-foreground">{formatNumber(cohort.mixpanelUserCount)}</TableCell>
      <TableCell className="text-right tabular-nums text-muted-foreground">{formatNumber(cohort.resolvedCount)}</TableCell>
      <TableCell className="text-right tabular-nums text-muted-foreground">{formatNumber(cohort.unresolvedCount)}</TableCell>
      <TableCell className="text-sm text-muted-foreground">{formatDateTime(cohort.lastSyncedAt)}</TableCell>
      <TableCell>
        <DropdownMenu>
          <Tip label={`Actions for ${cohort.name}`}>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={`Actions for ${cohort.name}`}>
                <MoreVertical />
              </Button>
            </DropdownMenuTrigger>
          </Tip>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={handleSync}
              disabled={syncCohort.isPending || cohort.status === 'syncing'}
            >
              Sync
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onView(cohort.id)}>View</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive"
              onClick={handleDelete}
              disabled={deleteCohort.isPending}
            >
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}

export default function MixpanelCohortsListPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const [selectedCohortId, setSelectedCohortId] = useState<string>('');

  const { data: importedCohorts, isLoading: importedLoading, error: importedError, refetch: refetchImported } = useImportedCohorts(projectId);
  const { data: availableCohorts, isLoading: availableLoading, error: availableError, refetch: refetchAvailable } = useAvailableCohorts(projectId);
  const importCohort = useImportCohort(projectId!);

  const handleImport = async () => {
    if (!selectedCohortId) return;
    try {
      await importCohort.mutateAsync({ mixpanelCohortId: parseInt(selectedCohortId, 10) });
      toast({ title: 'Cohort imported successfully' });
      setSelectedCohortId('');
    } catch {
      toast({ title: 'Error', description: 'Could not import cohort', variant: 'destructive' });
    }
  };

  const importedIds = new Set((importedCohorts ?? []).map((c) => String(c.mixpanelCohortId)));
  const filteredAvailable = (availableCohorts ?? []).filter((c) => !importedIds.has(String(c.id)));

  return (
    <Page>
      <PageHeader
        title="Mixpanel cohorts"
        actions={
          <Button variant="outline" onClick={() => navigate(`/projects/${projectId}/mixpanel`)}>
            <Settings /> Configure
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Import cohort</CardTitle>
          <CardDescription>Select a cohort from Mixpanel to import.</CardDescription>
        </CardHeader>
        <CardContent>
          {availableError && !availableCohorts ? (
            <QueryError error={availableError} onRetry={() => refetchAvailable()} what="Mixpanel cohorts" />
          ) : (
          <div className="flex items-center gap-3">
            <Select
              value={selectedCohortId}
              onValueChange={setSelectedCohortId}
              disabled={availableLoading}
            >
              <SelectTrigger aria-label="Mixpanel cohort" className="w-72">
                <SelectValue placeholder={availableLoading ? 'Loading...' : 'Select a cohort'} />
              </SelectTrigger>
              <SelectContent>
                {filteredAvailable.length === 0 && (
                  <SelectItem value="__empty" disabled>
                    No new cohorts available
                  </SelectItem>
                )}
                {filteredAvailable.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.name} ({formatNumber(c.count)} people)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              onClick={handleImport}
              disabled={!selectedCohortId || importCohort.isPending}
            >
              {importCohort.isPending ? 'Importing...' : 'Import'}
            </Button>
          </div>
          )}
        </CardContent>
      </Card>

      <TableCard title="Imported cohorts" description="Cohorts synced from your Mixpanel project.">
        {importedLoading ? (
          <TableLoading columns={7} />
        ) : importedError && !importedCohorts ? (
          <div className="p-6">
            <QueryError error={importedError} onRetry={() => refetchImported()} what="imported cohorts" />
          </div>
        ) : !importedCohorts || importedCohorts.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No cohorts imported yet."
            description="Use the import panel above to get started."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Mixpanel count</TableHead>
                <TableHead className="text-right">Resolved</TableHead>
                <TableHead className="text-right">Unresolved</TableHead>
                <TableHead>Last synced</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {importedCohorts.map((cohort) => (
                <CohortRow
                  key={cohort.id}
                  cohort={cohort}
                  projectId={projectId!}
                  onView={(id) => navigate(`/projects/${projectId}/mixpanel/cohorts/${id}`)}
                />
              ))}
            </TableBody>
          </Table>
        )}
      </TableCard>
    </Page>
  );
}
