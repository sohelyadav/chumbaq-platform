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
    <Card className="gap-0 overflow-hidden py-0">
      {(title || description || actions) && (
        <CardHeader className="border-b py-4">
          {title && <CardTitle>{title}</CardTitle>}
          {description && <CardDescription>{description}</CardDescription>}
          {actions && <CardAction>{actions}</CardAction>}
        </CardHeader>
      )}
      {children}
      {footer && <div className="border-t px-4 py-3">{footer}</div>}
    </Card>
  );
}
