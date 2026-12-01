import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Contact, Users, Bell, UserPlus, Search, DollarSign } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell,
} from '@/components/ui/table';
import {
  SelectRoot as Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { useUsers, useUserStats } from '@/hooks/use-users';
import { TableCard } from '@/components/table-card';
import { Page, PageHeader } from '@/components/page';
import { StatGrid, StatCard } from '@/components/stat-card';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState } from '@/components/empty-state';
import { Pagination } from '@/components/pagination';
import { QueryError } from '@/components/query-error';
import { StatLoading, TableLoading } from '@/components/loading';
import { formatDate, formatMoney, formatNumber } from '@/lib/format';
import { humanise } from '@/lib/labels';

const PAGE_SIZE = 20;
// The list carries no currency per person; the profile falls back to the dollar sign, so this does too.
const CURRENCY = 'USD';

export default function UsersListPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string>('');
  const [pushFilter, setPushFilter] = useState<string>('');
  const [platformFilter, setPlatformFilter] = useState<string>('');

  const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useUserStats(projectId);
  const { data: response, isLoading, error, refetch } = useUsers(projectId, {
    search: search || undefined,
    page,
    limit: PAGE_SIZE,
    status: status || undefined,
    pushEnabled: pushFilter || undefined,
    platform: platformFilter || undefined,
  });

  const members = response?.data;
  const meta = response?.meta;

  return (
    <Page>
      <PageHeader title="People" description="People your app has identified through the SDK." />

      {statsLoading ? (
        <StatLoading count={6} />
      ) : statsError && !stats ? (
        <QueryError error={statsError} onRetry={() => refetchStats()} what="people stats" />
      ) : stats ? (
        <StatGrid className="lg:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Total people" value={formatNumber(stats.total)} icon={Users} />
          <StatCard label="Active (30d)" value={formatNumber(stats.active30d)} icon={Contact} />
          <StatCard label="Identified" value={formatNumber(stats.identified)} icon={UserPlus} />
          <StatCard label="Push enabled" value={formatNumber(stats.pushEnabled)} icon={Bell} />
          <StatCard label="With revenue" value={formatNumber(stats.withRevenue)} icon={DollarSign} />
          <StatCard label="Total revenue" value={formatMoney(Number(stats.totalRevenue || 0), CURRENCY)} icon={DollarSign} />
        </StatGrid>
      ) : null}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Search people"
            placeholder="Search by name, email, or ID..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="pl-9"
          />
        </div>
        <Select value={status} onValueChange={(v) => { setStatus(v === 'all' ? '' : v); setPage(1); }}>
          <SelectTrigger aria-label="Status" className="w-[140px]">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
        <Select value={pushFilter} onValueChange={(v) => { setPushFilter(v === 'all' ? '' : v); setPage(1); }}>
          <SelectTrigger aria-label="Push" className="w-[160px]">
            <SelectValue placeholder="Push status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All push status</SelectItem>
            <SelectItem value="true">Push enabled</SelectItem>
            <SelectItem value="false">Push disabled</SelectItem>
          </SelectContent>
        </Select>
        <Select value={platformFilter} onValueChange={(v) => { setPlatformFilter(v === 'all' ? '' : v); setPage(1); }}>
          <SelectTrigger aria-label="Platform" className="w-[140px]">
            <SelectValue placeholder="Platform" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All platforms</SelectItem>
            <SelectItem value="web">Web</SelectItem>
            <SelectItem value="ios">iOS</SelectItem>
            <SelectItem value="android">Android</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <TableCard
        footer={
          meta && <Pagination page={page} pageSize={PAGE_SIZE} total={meta.total} onPageChange={setPage} />
        }
      >
        {isLoading ? (
          <TableLoading columns={9} />
        ) : error && !response ? (
          <div className="p-6">
            <QueryError error={error} onRetry={() => refetch()} what="people" />
          </div>
        ) : !members || members.length === 0 ? (
          <EmptyState
            icon={Contact}
            title="No people found."
            description="People appear here once they interact with your app through the SDK."
          />
        ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Person</TableHead>
                  <TableHead>Platform</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Sessions</TableHead>
                  <TableHead className="text-right">Events</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Last seen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell>
                      <Link to={`/projects/${projectId}/users/${member.id}`} className="block">
                        <div className="flex items-center gap-3">
                          {/* Initials, never the SDK-set avatar URL: anyone with the app's key
                              can set it, and loading it tells its host each viewer's IP. */}
                          <div className="flex aspect-square size-8 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-medium">
                            {(member.displayName || '?').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-medium text-sm hover:underline">{member.displayName}</p>
                            {member.email && <p className="text-xs text-muted-foreground">{member.email}</p>}
                            {member.phone && !member.email && <p className="text-xs text-muted-foreground">{member.phone}</p>}
                            {!member.email && !member.phone && member.distinctId !== member.displayName && (
                              <p className="text-xs text-muted-foreground font-mono">{member.distinctId.slice(0, 16)}...</p>
                            )}
                          </div>
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-0.5">
                        <Badge variant="outline">{humanise(member.platform)}</Badge>
                        {member.os && <p className="text-xs text-muted-foreground">{member.os}</p>}
                      </div>
                    </TableCell>
                    <TableCell>
                      {member.country ? (
                        <div className="text-xs">
                          <p>{member.country}</p>
                          {member.city && <p className="text-muted-foreground">{member.city}</p>}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <StatusBadge kind="person" status={member.status} />
                        {member.pushEnabled && <Bell className="size-3 text-success" />}
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(member.totalSessions)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(member.totalEvents)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {member.totalRevenue > 0 ? (
                        <span className="font-medium">{formatMoney(Number(member.totalRevenue), CURRENCY)}</span>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {member.initialUtmSource ? (
                        <Badge variant="outline">{humanise(member.initialUtmSource)}</Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">{humanise('organic')}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {member.lastSeenAt ? formatDate(member.lastSeenAt) : 'Never'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
        )}
      </TableCard>
    </Page>
  );
}
