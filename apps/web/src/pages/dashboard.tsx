import { Link, useParams } from 'react-router-dom';
import { BarChart3, Link2, MousePointerClick, FolderOpen, ArrowRight, Plus } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { useProjectDashboardStats } from '@/hooks/use-analytics';
import { GetStartedCard } from '@/components/get-started-card';
import { Page, PageHeader } from '@/components/page';
import { StatGrid, StatCard } from '@/components/stat-card';
import { TableCard } from '@/components/table-card';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { StatLoading } from '@/components/loading';
import { formatNumber } from '@/lib/format';

export default function DashboardPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { data: stats, isLoading, error, refetch } = useProjectDashboardStats(projectId!);

  return (
    <Page>
      <PageHeader
        title="Dashboard"
        actions={
          <Button asChild>
            <Link to={`/projects/${projectId}/links/new`}>
              <Plus />
              New link
            </Link>
          </Button>
        }
      />

      {/* Shown whatever the link stats do: they mean nothing to someone setting up push.
          Keyed by project, so switching projects starts from that project's own state. */}
      <GetStartedCard key={projectId} projectId={projectId!} />

      {isLoading ? (
        <StatLoading />
      ) : error && !stats ? (
        <QueryError error={error} onRetry={() => refetch()} what="dashboard stats" />
      ) : stats ? (
        <>
          <StatGrid>
            <StatCard label="Total links" value={formatNumber(stats.totalLinks)} icon={Link2} hint="This project" />
            <StatCard label="Clicks (24h)" value={formatNumber(stats.clicks24h)} icon={MousePointerClick} hint="Last 24 hours" />
            <StatCard label="Clicks (7d)" value={formatNumber(stats.clicks7d)} icon={BarChart3} hint="Last 7 days" />
            <StatCard label="Conversions" value={formatNumber(stats.totalConversions)} icon={FolderOpen} hint="All time" />
          </StatGrid>

          <div className="grid gap-6 lg:grid-cols-2">
            <TableCard
              title="Top links"
              actions={
                <Button variant="ghost" size="sm" asChild>
                  <Link to={`/projects/${projectId}/links`}>
                    View all <ArrowRight />
                  </Link>
                </Button>
              }
            >
              {stats.topLinks && stats.topLinks.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Title</TableHead>
                      <TableHead>Short code</TableHead>
                      <TableHead className="text-right">Clicks</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stats.topLinks.map((link) => (
                      <TableRow key={link.id}>
                        <TableCell>
                          <Link to={`/projects/${projectId}/links/${link.id}`} className="font-medium hover:underline">
                            {link.title || link.shortCode}
                          </Link>
                        </TableCell>
                        <TableCell className="font-mono text-sm">{link.shortCode}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatNumber(link.clicks)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState
                  icon={Link2}
                  title="No links yet."
                  action={
                    <Button variant="link" asChild>
                      <Link to={`/projects/${projectId}/links/new`}>Create your first link</Link>
                    </Button>
                  }
                />
              )}
            </TableCard>

            <Card>
              <CardHeader>
                <CardTitle>Overview</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[
                    { label: 'Clicks (30d)', value: stats.clicks30d },
                    { label: 'Clicks (7d)', value: stats.clicks7d },
                    { label: 'Clicks (24h)', value: stats.clicks24h },
                    { label: 'Total conversions', value: stats.totalConversions },
                  ].map((step) => (
                    <div key={step.label} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span>{step.label}</span>
                        <span className="font-medium tabular-nums">{formatNumber(step.value)}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${stats.clicks30d ? Math.max((step.value / stats.clicks30d) * 100, 1) : 1}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </Page>
  );
}
