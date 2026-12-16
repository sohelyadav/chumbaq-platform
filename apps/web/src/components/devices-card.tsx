import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { QueryError } from '@/components/query-error';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/components/ui/use-toast';
import { getImpersonation } from '@/lib/auth';
import { factorErrorMessage } from '@/lib/totp';
import {
  ACTIVITY_QUERY_KEY,
  formatWhen,
  listSessions,
  SESSIONS_QUERY_KEY,
  signOutOtherSessions,
  signOutSession,
} from '@/lib/sessions';

/** Where this account is signed in, with a way to end any session but this one. */
export function DevicesCard() {
  const queryClient = useQueryClient();
  const { data: sessions, error, refetch } = useQuery({
    queryKey: SESSIONS_QUERY_KEY,
    queryFn: listSessions,
    enabled: !getImpersonation(),
  });

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: SESSIONS_QUERY_KEY }),
      queryClient.invalidateQueries({ queryKey: ACTIVITY_QUERY_KEY }),
    ]);
  const fail = (error: unknown) => {
    void refresh();
    toast({ title: 'Not signed out', description: factorErrorMessage(error), variant: 'destructive' });
  };

  const signOutOne = useMutation({
    mutationFn: signOutSession,
    onSuccess: () => {
      void refresh();
      toast({ title: 'Device signed out' });
    },
    onError: fail,
  });
  const signOutOthers = useMutation({
    mutationFn: signOutOtherSessions,
    onSuccess: () => {
      void refresh();
      toast({ title: 'Other devices signed out' });
    },
    onError: fail,
  });

  if (getImpersonation()) return null;

  const others = sessions?.filter((session) => !session.current) ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Where you're signed in</CardTitle>
        <CardDescription>
          If you see a device you don't recognise, sign it out and change your password.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && !sessions ? (
          <QueryError error={error} onRetry={() => refetch()} what="your devices" />
        ) : !sessions ? (
          <Skeleton className="h-24" aria-busy="true" />
        ) : (
          <ul className="divide-y rounded-md border">
            {sessions.map((session) => (
              <li key={session.id} className="flex items-center justify-between gap-4 p-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-x-2 font-medium wrap-break-word">
                    {session.device ?? 'Unknown device'}
                    {session.current && <Badge variant="secondary">This device</Badge>}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {session.ipAddress ?? 'Unknown address'}
                    {' · '}Signed in {formatWhen(session.signedInAt)}
                    {' · '}Last active {formatWhen(session.lastActiveAt)}
                  </p>
                </div>
                {!session.current && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    disabled={signOutOne.isPending}
                    aria-label={`Sign out ${session.device ?? 'unknown device'}`}
                    onClick={() => signOutOne.mutate(session.id)}
                  >
                    Sign out
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {others.length > 1 && (
          <Button
            variant="outline"
            disabled={signOutOthers.isPending}
            onClick={() => signOutOthers.mutate()}
          >
            {signOutOthers.isPending ? 'Signing out...' : 'Sign out all other devices'}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
