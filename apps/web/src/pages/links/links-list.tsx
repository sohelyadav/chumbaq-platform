import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Plus, Search, Copy, Check, ExternalLink, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useLinks } from '@/hooks/use-links';
import { TableCard } from '@/components/table-card';
import { Page, PageHeader } from '@/components/page';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState } from '@/components/empty-state';
import { Pagination } from '@/components/pagination';
import { QueryError } from '@/components/query-error';
import { TableLoading } from '@/components/loading';
import { formatDate, formatNumber } from '@/lib/format';

const PAGE_SIZE = 20;

function linkStatus(link: { isActive: boolean; expiresAt: string | null }) {
  if (!link.isActive) return 'inactive';
  if (link.expiresAt && new Date(link.expiresAt) < new Date()) return 'expired';
  return 'active';
}

export default function LinksListPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [page, setPage] = useState(1);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const tags = tagFilter ? tagFilter.split(',').map((t) => t.trim()).filter(Boolean) : undefined;
  const { data, isLoading, error, refetch } = useLinks(projectId, search || undefined, tags, page, PAGE_SIZE);

  const copyToClipboard = async (shortCode: string, id: string) => {
    await navigator.clipboard.writeText(`${window.location.origin}/${shortCode}`);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const createLink = (
    <Button onClick={() => navigate(`/projects/${projectId}/links/new`)}>
      <Plus /> New link
    </Button>
  );

  return (
    <Page>
      <PageHeader title="Links" actions={createLink} />

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Search links"
            placeholder="Search links..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9"
          />
        </div>
        <Input aria-label="Filter by tags"
          placeholder="Filter by tags (comma-separated)"
          value={tagFilter}
          onChange={(e) => {
            setTagFilter(e.target.value);
            setPage(1);
          }}
          className="sm:w-64"
        />
      </div>

      <TableCard
        footer={
          data && (
            <Pagination page={page} pageSize={PAGE_SIZE} total={data.meta.total} onPageChange={setPage} />
          )
        }
      >
        {isLoading ? (
          <TableLoading columns={6} />
        ) : error ? (
          <div className="p-4">
            <QueryError error={error} onRetry={() => refetch()} what="links" />
          </div>
        ) : !data || data.data.length === 0 ? (
          <EmptyState
            icon={Link2}
            title="No links found."
            action={
              <Button asChild variant="outline">
                <Link to={`/projects/${projectId}/links/new`}>Create your first link</Link>
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Short code</TableHead>
                <TableHead className="text-right">Clicks</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.data.map((link) => (
                <TableRow key={link.id}>
                  <TableCell className="max-w-xs font-medium">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Link to={`/projects/${projectId}/links/${link.id}`} className="block truncate hover:underline">
                          {link.title || link.shortCode}
                        </Link>
                      </TooltipTrigger>
                      <TooltipContent>{link.title || link.shortCode}</TooltipContent>
                    </Tooltip>
                    {link.tags && link.tags.length > 0 && (
                      <div className="mt-1 flex gap-1">
                        {link.tags.slice(0, 3).map((tag) => (
                          <Badge key={tag} variant="outline" className="max-w-24 truncate">
                            {tag}
                          </Badge>
                        ))}
                        {link.tags.length > 3 && <Badge variant="outline">+{link.tags.length - 3}</Badge>}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <code className="font-mono text-sm">{link.shortCode}</code>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            aria-label="Copy short link"
                            onClick={() => copyToClipboard(link.shortCode, link.id)}
                            className="text-muted-foreground hover:text-foreground"
                          >
                            {copiedId === link.id ? (
                              <Check className="size-4 text-success" />
                            ) : (
                              <Copy className="size-4" />
                            )}
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>Copy short link</TooltipContent>
                      </Tooltip>
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(link.clickCount ?? 0)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{formatDate(link.createdAt)}</TableCell>
                  <TableCell>
                    <StatusBadge kind="link" status={linkStatus(link)} />
                  </TableCell>
                  <TableCell>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <a
                          href={link.longUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Open destination URL"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <ExternalLink className="size-4" />
                        </a>
                      </TooltipTrigger>
                      <TooltipContent>Open destination URL</TooltipContent>
                    </Tooltip>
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
