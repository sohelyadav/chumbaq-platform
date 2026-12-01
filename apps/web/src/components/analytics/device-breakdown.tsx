import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { Monitor, Smartphone, Apple, Globe, Laptop } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { useLinkDevices } from '@/hooks/use-analytics';
import { formatNumber, formatPercent } from '@/lib/format';
import { humanise } from '@/lib/labels';
import { cn } from '@/lib/utils';
import type { DeviceBreakdown as DeviceData } from '@/hooks/use-analytics';

interface DeviceBreakdownProps {
  linkId: string;
}

function getOsIcon(name: string) {
  const n = name.toLowerCase();
  if (n.includes('ios') || n.includes('mac')) return Apple;
  if (n.includes('android')) return Smartphone;
  if (n.includes('windows')) return Monitor;
  if (n.includes('linux')) return Laptop;
  if (n.includes('chrome')) return Globe;
  return Globe;
}

function getBrowserIcon(name: string) {
  const n = name.toLowerCase();
  if (n.includes('chrome')) return Globe;
  if (n.includes('safari')) return Globe;
  if (n.includes('firefox')) return Globe;
  if (n.includes('edge')) return Globe;
  return Globe;
}

function BarList({ items, getIcon, label }: {
  items: { name: string; count: number }[];
  getIcon: (name: string) => typeof Monitor;
  label: string;
}) {
  const total = items.reduce((sum, i) => sum + i.count, 0);
  const max = Math.max(...items.map((i) => i.count));

  return (
    <div>
      <h4 className="mb-3 text-xs font-medium text-muted-foreground">{label}</h4>
      <div className="space-y-3">
        {items.map((entry, i) => {
          const Icon = getIcon(entry.name);
          const barWidth = max > 0 ? (entry.count / max) * 100 : 0;
          return (
            <div key={entry.name || i}>
              <div className="flex items-center gap-2 mb-1">
                <Icon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="text-xs font-medium flex-1 truncate">{entry.name || 'Unknown'}</span>
                <span className="text-xs tabular-nums text-muted-foreground shrink-0">
                  {formatNumber(entry.count)}
                </span>
                <span className="text-xs tabular-nums text-muted-foreground w-10 text-right shrink-0">
                  {formatPercent(entry.count, total, 0)}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${barWidth}%`, backgroundColor: 'var(--chart-1)' }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** The donut and the operating-system and browser lists for one set of device counts. */
export function DeviceBreakdownView({ data, className }: { data: DeviceData; className?: string }) {
  const pieData = data.deviceTypes.map((d) => ({ name: humanise(d.name || 'Unknown'), value: d.count }));

  return (
    <div className={cn('grid gap-6 lg:grid-cols-2', className)}>
      <div>
        <h4 className="mb-3 text-xs font-medium text-muted-foreground">Device type</h4>
        <ResponsiveContainer width="100%" height={200}>
          <PieChart>
            <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={3} dataKey="value">
              {pieData.map((_, index) => (
                <Cell key={index} fill={`var(--chart-${(index % 5) + 1})`} stroke="var(--card)" strokeWidth={1} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--card)',
                border: '1px solid var(--border)',
                borderRadius: '0.5rem',
                fontSize: '0.75rem',
              }}
            />
            <Legend
              iconSize={8}
              wrapperStyle={{ fontSize: '12px' }}
              formatter={(value) => <span className="text-muted-foreground">{value}</span>}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className="space-y-6">
        <BarList label="Operating system" items={data.operatingSystems} getIcon={getOsIcon} />
        <BarList label="Browser" items={data.browsers} getIcon={getBrowserIcon} />
      </div>
    </div>
  );
}

export function DeviceBreakdown({ linkId }: DeviceBreakdownProps) {
  const { data, isLoading, error, refetch } = useLinkDevices(linkId);

  if (isLoading) {
    return <Skeleton className="h-64 rounded-lg" />;
  }

  if (error) {
    return <QueryError error={error} onRetry={() => refetch()} what="device data" />;
  }

  if (!data || data.deviceTypes.length === 0) {
    return <EmptyState icon={Smartphone} title="No device data available" />;
  }

  return <DeviceBreakdownView data={data} />;
}
