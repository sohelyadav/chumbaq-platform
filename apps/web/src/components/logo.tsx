import { cn } from '@/lib/utils';

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2 font-medium', className)}>
      <img src="/logo.svg" alt="" className="size-6" />
      Chumbaq
    </span>
  );
}
