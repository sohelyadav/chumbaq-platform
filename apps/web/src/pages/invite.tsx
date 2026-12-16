import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { InvitationPreview } from '@chumbaq/shared';
import { AccountPageShell } from '@/components/account-page-shell';
import { QueryError } from '@/components/query-error';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { serverMessage, useAcceptInvitation, usePreviewInvitation } from '@/hooks/use-project-members';
import { isNotFound } from '@/lib/api';
import { useTokenFromUrl } from '@/hooks/use-token-from-url';
import { pendingInvite } from '@/lib/pending-invite';
import { roleLabel } from '@/lib/project-role';

/** The start of the API's wrong-account refusal (`wrongAccountMessage`). */
const WRONG_ACCOUNT = 'This invite was sent to ';

const article = (role: string) => (role === 'owner' || role === 'admin' ? 'an' : 'a');

/**
 * `/invite#token=...`, the link in an invite email or shared by the inviter. Under
 * neither route guard: signed out, it keeps the token in this tab (`pendingInvite`) and
 * sends the person to sign in or create an account, which bring them back here; signed
 * in, it shows what they were invited to and accepts only on a click. The token is
 * taken out of the address bar at once and only ever sent in a request body.
 */
export default function InvitePage() {
  const navigate = useNavigate();
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const fromUrl = useTokenFromUrl();
  const [token] = useState(() => fromUrl ?? pendingInvite.read(window.sessionStorage));
  const preview = usePreviewInvitation();
  const accept = useAcceptInvitation();
  const [details, setDetails] = useState<InvitationPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A failed preview that is not the API's "this invitation is gone" answer (a 400).
  const [loadError, setLoadError] = useState<unknown>(null);
  const asked = useRef(false);

  const load = () => {
    if (!token) return;
    setError(null);
    setLoadError(null);
    preview.mutate(token, {
      onSuccess: setDetails,
      onError: (err) => {
        if (isNotFound(err)) setError(serverMessage(err) ?? 'Could not open this invite. Try again in a minute.');
        else setLoadError(err);
      },
    });
  };

  useEffect(() => {
    if (!token || isLoading) return;
    if (!isAuthenticated) {
      pendingInvite.keep(window.sessionStorage, token);
      return;
    }
    pendingInvite.clear(window.sessionStorage);
    // Once per mount. StrictMode's rehearsal unmount (development only) detaches the
    // mutation from this component, which would then never hear the answer and stay on
    // "Opening your invite..."; so the cleanup lets the remount ask again. A preview
    // changes nothing, so asking twice is harmless.
    if (asked.current) return;
    asked.current = true;
    load();
    return () => {
      asked.current = false;
    };
  }, [token, isLoading, isAuthenticated]);

  const handleAccept = () => {
    if (!token) return;
    setError(null);
    accept.mutate(token, {
      onSuccess: ({ projectId }) => navigate(`/projects/${projectId}`, { replace: true }),
      onError: (err) => {
        const status = (err as { response?: { status?: number } }).response?.status;
        setError(
          status === 409
            ? 'You are already a member of this project.'
            : (serverMessage(err) ?? 'The invite was not accepted. Try again.'),
        );
      },
    });
  };

  /** Back here after signing in as someone else, with the token kept for that. */
  const switchAccount = () => {
    if (token) pendingInvite.keep(window.sessionStorage, token);
    void logout('/login');
  };

  const toProjects = (
    <p className="text-center text-sm">
      <Link to="/projects" className="underline underline-offset-4">
        Go to your projects
      </Link>
    </p>
  );

  if (!token) {
    return (
      <AccountPageShell title="This invite link is incomplete">
        {/* Present from the start, not the result of anything the person did: announced politely. */}
        <Alert variant="destructive" role="status">
          Open the link from the invite email again, or ask whoever invited you for a new one.
        </Alert>
        {isAuthenticated && toProjects}
      </AccountPageShell>
    );
  }

  if (isLoading) return null;

  if (!isAuthenticated) {
    return (
      <AccountPageShell
        title="Sign in to accept your invite"
        description="Use the email address the invite was sent to. You will come back here afterwards."
      >
        <Button asChild className="w-full">
          <Link to="/login">Sign in</Link>
        </Button>
        <Button asChild variant="outline" className="w-full">
          <Link to="/register">Create account</Link>
        </Button>
      </AccountPageShell>
    );
  }

  const wrongAccount =
    details?.matchesAccount === false || (error !== null && error.startsWith(WRONG_ACCOUNT));

  if (wrongAccount) {
    return (
      <AccountPageShell title="This invite is for another account">
        <Alert variant="warning">
          {error?.startsWith(WRONG_ACCOUNT)
            ? error
            : `${WRONG_ACCOUNT}${details?.invitedEmailMasked}. Sign in with that address to accept it.`}
        </Alert>
        <p className="text-center text-sm text-muted-foreground">You are signed in as {user?.email}.</p>
        <Button className="w-full" onClick={switchAccount}>
          Sign out and use another account
        </Button>
        {toProjects}
      </AccountPageShell>
    );
  }

  if (!details) {
    return (
      <AccountPageShell title={error ? 'Could not open this invite' : loadError ? 'Your invite' : 'Opening your invite...'}>
        {loadError && !details ? (
          <>
            <QueryError error={loadError} what="this invite" onRetry={load} />
            {toProjects}
          </>
        ) : (
          error && (
            <>
              <Alert variant="destructive">{error}</Alert>
              {toProjects}
            </>
          )
        )}
      </AccountPageShell>
    );
  }

  const role = roleLabel(details.role).toLowerCase();

  return (
    <AccountPageShell
      title={`Join ${details.projectName}`}
      description={
        details.inviterName
          ? `${details.inviterName} invited you to join as ${article(role)} ${role}.`
          : `You were invited to join as ${article(role)} ${role}.`
      }
    >
      {details.emailVerificationRequired ? (
        <>
          <Alert role="status">
            Verify your email address first, then open the invite again. The link to confirm it is in the
            email we sent when you signed up, and you can send a new one from the banner in your dashboard.
          </Alert>
          <Button type="button" variant="outline" className="w-full" onClick={load} disabled={preview.isPending}>
            {preview.isPending ? 'Checking...' : 'I have confirmed my email'}
          </Button>
        </>
      ) : (
        <Button type="button" className="w-full" onClick={handleAccept} disabled={accept.isPending}>
          {accept.isPending ? 'Joining...' : 'Accept invite'}
        </Button>
      )}
      {error && <Alert variant="destructive">{error}</Alert>}
      {toProjects}
    </AccountPageShell>
  );
}
