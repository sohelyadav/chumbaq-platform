import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useDocumentTitle } from '@/hooks/use-document-title';
import { useBreadcrumb } from '@/hooks/use-breadcrumb';
import { cn } from '@/lib/utils';

const WIDTHS = { wide: 'max-w-7xl', narrow: 'max-w-3xl', full: '' } as const;

export function Page({ width = 'wide', children }: { width?: keyof typeof WIDTHS; children: ReactNode }) {
  return <div className={cn('mx-auto w-full min-w-0 space-y-6', WIDTHS[width])}>{children}</div>;
}

/** The bar that ends a long editor: status text on the left, Cancel then the primary action on the right. */
export function PageActionBar({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="page-action-bar"
      // The negative bottom offsets the layout's scroll padding (p-4 lg:p-6), so nothing shows under the bar;
      // the background ring covers the cards' 1px outline at the bar's left and right edges.
      className={cn('sticky -bottom-4 z-10 flex flex-col gap-2 border-t sm:flex-row sm:items-center sm:justify-between sm:gap-4 [&>:last-child]:self-end sm:[&>:last-child]:self-auto bg-background py-3 ring-1 ring-background lg:-bottom-6', className)}
      {...props}
    />
  );
}

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  back?: { to: string; label: string };
  badge?: ReactNode;
  actions?: ReactNode;
  /** The breadcrumb's second level; defaults to the title when `back` is set. */
  crumb?: string;
  /** The browser tab's title, when the visible title should not go there (a person's email, say); defaults to the title. */
  documentTitle?: string;
}

export function PageHeader({ title, description, back, badge, actions, crumb, documentTitle }: PageHeaderProps) {
  useDocumentTitle(documentTitle ?? title);
  const { setOverride } = useBreadcrumb();
  const label = back ? (crumb ?? title) : undefined;
  useEffect(() => {
    if (!label) return;
    setOverride({ label });
    return () => setOverride(null);
  }, [label, setOverride]);

  return (
    <div className="space-y-2">
      {back && (
        <Link
          to={back.to}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="w-full min-w-0 space-y-1 sm:w-auto sm:flex-1">
          <div className="flex min-w-0 items-center gap-3">
            <h1 className="truncate text-2xl font-semibold tracking-tight" title={title}>
              {title}
            </h1>
            {badge && <div className="shrink-0">{badge}</div>}
          </div>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}
