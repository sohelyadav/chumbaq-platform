import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Spinner } from '@/components/loading';
import { Button } from '@/components/ui/button';
import { ADMIN_APP_URL } from '@/lib/admin-app';
import { openHandoff } from '@/lib/impersonation-handoff';

/**
 * Where the admin app's "View as" lands, in a new tab: `/impersonate#code=...`. The code
 * is in the fragment so no server or log ever sees it in a URL; the page posts it to the
 * API and, on success, reloads into the tenant's dashboard read-only.
 */
export default function ImpersonatePage() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void openHandoff().then((message) => {
      if (live && message) setError(message);
    });
    return () => {
      live = false;
    };
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      {error ? (
        <div className="flex max-w-sm flex-col items-center gap-3">
          <Alert variant="destructive">{error}</Alert>
          <Button variant="outline" asChild>
            <a href={ADMIN_APP_URL}>Back to the admin app</a>
          </Button>
        </div>
      ) : (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
          <Spinner />
          Opening view-as...
        </p>
      )}
    </main>
  );
}
