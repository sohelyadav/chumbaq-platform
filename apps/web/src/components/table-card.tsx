import type { ReactNode } from 'react';
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface TableCardProps {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

// The Table inside already scrolls sideways, so no second overflow wrapper here.
export function TableCard({ title, description, actions, footer, children }: TableCardProps) {
  return (
    <Card className="min-w-0 max-w-full gap-0 overflow-hidden py-0 [&_td:first-child]:pl-6 [&_td:last-child]:pr-6 [&_th:first-child]:pl-6 [&_th:last-child]:pr-6">
      {(title || description || actions) && (
        <CardHeader className="border-b pt-6">
          {title && <CardTitle>{title}</CardTitle>}
          {description && <CardDescription>{description}</CardDescription>}
          {actions && <CardAction>{actions}</CardAction>}
        </CardHeader>
      )}
      {children}
      {/* empty:hidden: a Pagination with one page renders nothing, and leaves no bordered strip. */}
      {footer && <div className="border-t px-6 py-3 empty:hidden">{footer}</div>}
    </Card>
  );
}
