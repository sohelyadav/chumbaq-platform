import { AlertTriangle, CheckCircle2, Clock, Loader2, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { statusOf, type StatusKind, type Tone } from '@/lib/status';

const VARIANT = {
  neutral: 'secondary',
  info: 'info',
  success: 'success',
  warning: 'warning',
  danger: 'destructive',
} as const satisfies Record<Tone, string>;

const ICON = {
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: XCircle,
  info: Clock,
} as const;

export function StatusBadge({ kind, status }: { kind: StatusKind; status: string }) {
  const { label, tone } = statusOf(kind, status);
  const spinning = kind === 'campaign' && status === 'sending';
  const Icon = spinning ? Loader2 : tone === 'neutral' ? null : ICON[tone];
  return (
    <Badge variant={VARIANT[tone]}>
      {Icon && <Icon className={spinning ? 'animate-spin' : undefined} aria-hidden />}
      {label}
    </Badge>
  );
}
