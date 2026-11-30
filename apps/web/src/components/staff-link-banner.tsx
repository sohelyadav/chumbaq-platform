import { useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';
import { useCancelStaffLink, useStaffLinkPending } from '@/hooks/use-staff-link';
import { CANCEL_SUPPORT_LINK_PATH } from '@/lib/staff-link';

/**
 * Support issued a password reset link for this account. If the person reading this did
 * not ask for it, someone else may be about to take the account, so it sits on every
 * page with its Cancel button until the link is gone.
 */
export function StaffLinkBanner() {
  const { pathname } = useLocation();
  const { pending } = useStaffLinkPending();
  const cancel = useCancelStaffLink();

  // The cancel page says the same thing with its own button.
  if (!pending || pathname === CANCEL_SUPPORT_LINK_PATH) return null;

  const onCancel = () =>
    cancel.mutate(undefined, {
      onSuccess: () => toast({ title: 'Link cancelled', description: 'Your password was not changed.' }),
      onError: () =>
        toast({ title: 'Could not cancel', description: 'Try again, or contact support.', variant: 'destructive' }),
    });

  return (
    <div role="alert" className="flex min-h-10 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-1 text-sm bg-warning/10">
      <ShieldAlert className="size-4 shrink-0 text-warning" />
      <p className="min-w-0 flex-1">
        <span className="font-medium">Support issued a link to reset your password.</span>{' '}
        <span className="text-muted-foreground">If you did not ask for it, cancel it now and contact support.</span>
      </p>
      <Button variant="destructive" size="sm" disabled={cancel.isPending} onClick={onCancel}>
        {cancel.isPending ? 'Cancelling...' : 'Cancel'}
      </Button>
    </div>
  );
}
