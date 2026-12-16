import { useState, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { Target } from 'lucide-react';
import {
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell,
} from '@/components/ui/table';
import {
  SelectRoot as Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  useChannelAttribution,
  useCampaignAttribution,
  useModelComparison,
  type AttributionModel,
} from '@/hooks/use-attribution';
import { Page, PageHeader } from '@/components/page';
import { TableCard } from '@/components/table-card';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { formatNumber } from '@/lib/format';
import { humanise } from '@/lib/labels';

const MODELS: { value: AttributionModel; label: string }[] = [
  { value: 'last_touch', label: 'Last touch' },
  { value: 'first_touch', label: 'First touch' },
  { value: 'linear', label: 'Linear' },
  { value: 'time_decay', label: 'Time decay' },
];

const DATE_RANGES = [
  { label: '7d', days: 7 },
  { label: '30d', days: 30 },
  { label: '90d', days: 90 },
];

// The API's credit is a sum of per-conversion shares (each conversion hands out 1 in total),
// so it counts credited conversions; it is not a percentage and can exceed 100.
const credit = (value: number) => formatNumber(value, 2);

function Loading() {
  return <Skeleton className="m-6 h-48 rounded-lg" />;
}

export default function AttributionDashboardPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [model, setModel] = useState<AttributionModel>('last_touch');
  const [rangeIdx, setRangeIdx] = useState(1);
  const range = DATE_RANGES[rangeIdx];

  const { start, end } = useMemo(() => {
    const now = new Date();
    return { start: new Date(now.getTime() - range.days * 24 * 60 * 60 * 1000).toISOString(), end: now.toISOString() };
  }, [range.days]);

  const channelsQ = useChannelAttribution(projectId, model, start, end);
  const campaignsQ = useCampaignAttribution(projectId, model, start, end);
  const comparisonQ = useModelComparison(projectId, start, end);
  const { data: channels } = channelsQ;
  const { data: campaigns } = campaignsQ;
  const { data: comparison } = comparisonQ;

  return (
    <Page>
      <PageHeader title="Attribution" description="Understand which channels and campaigns drive conversions." />

      <div className="flex flex-wrap items-center gap-3">
        <Select value={model} onValueChange={(v) => setModel(v as AttributionModel)}>
          <SelectTrigger aria-label="Attribution model" className="w-[180px]">
            <SelectValue placeholder="Attribution model" />
          </SelectTrigger>
          <SelectContent>
            {MODELS.map((m) => (
              <SelectItem key={m.value} value={m.value}>
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Tabs value={String(rangeIdx)} onValueChange={(v) => setRangeIdx(Number(v))}>
          <TabsList switcher>
            {DATE_RANGES.map((r, i) => (
              <TabsTrigger key={r.label} value={String(i)}>
                {r.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <TableCard
        title="Channel attribution"
        description={`Credit distribution across channels using ${MODELS.find((m) => m.value === model)?.label} model`}
      >
        {channelsQ.isLoading ? (
          <Loading />
        ) : channelsQ.error && !channelsQ.data ? (
          <div className="p-6">
            <QueryError error={channelsQ.error} onRetry={() => channelsQ.refetch()} what="channel attribution" />
          </div>
        ) : !channels || channels.length === 0 ? (
          <EmptyState icon={Target} title="No channel attribution data" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Channel</TableHead>
                <TableHead className="text-right">Credit</TableHead>
                <TableHead className="text-right">Conversions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {channels.map((entry) => (
                <TableRow key={entry.channel}>
                  <TableCell className="font-medium">
                    <Badge variant="outline">{humanise(entry.channel)}</Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{credit(entry.credit)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(entry.conversions)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableCard>

      <TableCard title="Campaign attribution" description="Per-campaign credit and conversion breakdown">
        {campaignsQ.isLoading ? (
          <Loading />
        ) : campaignsQ.error && !campaignsQ.data ? (
          <div className="p-6">
            <QueryError error={campaignsQ.error} onRetry={() => campaignsQ.refetch()} what="campaign attribution" />
          </div>
        ) : !campaigns || campaigns.length === 0 ? (
          <EmptyState icon={Target} title="No campaign attribution data" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Campaign</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead className="text-right">Credit</TableHead>
                <TableHead className="text-right">Conversions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {campaigns.map((entry) => (
                <TableRow key={`${entry.campaign}-${entry.channel}`}>
                  <TableCell className="font-medium">{entry.campaign}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{humanise(entry.channel)}</Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{credit(entry.credit)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(entry.conversions)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableCard>

      <TableCard title="Model comparison" description="Side-by-side credit per channel across all attribution models">
        {comparisonQ.isLoading ? (
          <Loading />
        ) : comparisonQ.error && !comparisonQ.data ? (
          <div className="p-6">
            <QueryError error={comparisonQ.error} onRetry={() => comparisonQ.refetch()} what="the model comparison" />
          </div>
        ) : !comparison || comparison.length === 0 ? (
          <EmptyState icon={Target} title="No comparison data available" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Channel</TableHead>
                <TableHead className="text-right">Last touch</TableHead>
                <TableHead className="text-right">First touch</TableHead>
                <TableHead className="text-right">Linear</TableHead>
                <TableHead className="text-right">Time decay</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {comparison.map((entry) => (
                <TableRow key={entry.channel}>
                  <TableCell className="font-medium">
                    <Badge variant="outline">{humanise(entry.channel)}</Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{credit(entry.last_touch)}</TableCell>
                  <TableCell className="text-right tabular-nums">{credit(entry.first_touch)}</TableCell>
                  <TableCell className="text-right tabular-nums">{credit(entry.linear)}</TableCell>
                  <TableCell className="text-right tabular-nums">{credit(entry.time_decay)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableCard>
    </Page>
  );
}
