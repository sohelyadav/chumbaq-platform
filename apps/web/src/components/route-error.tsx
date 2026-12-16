import { Link, isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';

export function NotFound() {
  return (
    <div className="container mx-auto max-w-3xl px-4 py-16 text-center">
      <h1 className="text-2xl font-semibold">Not found</h1>
      <p className="mt-2 text-muted-foreground">There is no page here.</p>
      <Link to="/projects" className="mt-4 inline-block text-sm underline underline-offset-4">
        Go to your projects
      </Link>
    </div>
  );
}

/** A top-level `errorElement`: nothing wraps it, so it centres itself. */
export function RouteError() {
  const error = useRouteError();
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 p-6">
      <Logo />
      {isRouteErrorResponse(error) && error.status === 404 ? (
        <NotFound />
      ) : (
        <div className="text-center">
          <h1 className="text-2xl font-semibold">Something went wrong</h1>
          <p className="mt-2 text-muted-foreground">Reload the page. If it keeps happening, contact support.</p>
          <Button className="mt-4" onClick={() => window.location.reload()}>
            Reload
          </Button>
        </div>
      )}
    </main>
  );
}
