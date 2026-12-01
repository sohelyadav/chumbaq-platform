import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function StatGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('grid grid-cols-2 gap-4 lg:grid-cols-4', className)}>{children}</div>;
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <Card size="sm" className="min-w-0" data-stat="">
      <CardContent className="min-w-0 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <p data-slot="stat-label" className="truncate text-sm text-muted-foreground">{label}</p>
          {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" />}
        </div>
        {/* Smaller and allowed to wrap on a phone, so a long amount stays readable in a half-width tile. */}
        <div data-slot="stat-value" className="text-xl leading-tight font-semibold tabular-nums wrap-break-word sm:text-2xl sm:leading-normal">
          {value}
        </div>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}
