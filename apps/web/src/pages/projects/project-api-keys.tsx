import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Plus, Copy, Check, Key, Trash2, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useApiKeys, useCreateApiKey, useRevokeApiKey, useIdentitySecret, useRotateIdentitySecret } from '@/hooks/use-api-keys';
import { toast } from '@/components/ui/use-toast';
import { useCurrentProject } from '@/contexts/project-context';
import { can } from '@/lib/project-role';
import { Page, PageHeader } from '@/components/page';
import { TableCard } from '@/components/table-card';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { TableLoading } from '@/components/loading';
import { useConfirm } from '@/components/confirm';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { formatDate } from '@/lib/format';

export default function ProjectApiKeysPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { project } = useCurrentProject();
  // Keys are read and made with `keys.manage`; a privacy key also needs `privacy` (owners).
  const managesKeys = can(project, 'keys.manage');
  const mayMakePrivacyKey = can(project, 'privacy');
  const { data: keys, isLoading, error, refetch } = useApiKeys(projectId, managesKeys);
  const createKey = useCreateApiKey(projectId!);
  const revokeKey = useRevokeApiKey(projectId!);
  const [showCreate, setShowCreate] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  /** A server-only key for the privacy API (erase / export a person). Never the default. */
  const [privacyKey, setPrivacyKey] = useState(false);
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCreate = async () => {
    if (!newKeyName.trim()) return;
    try {
      const result = await createKey.mutateAsync({
        name: newKeyName,
        ...(privacyKey && mayMakePrivacyKey ? { permissions: ['privacy'] } : {}),
      });
      setCreatedKey(result.fullKey);
      setNewKeyName('');
      setPrivacyKey(false);
      toast({ title: 'API key created' });
    } catch {
      toast({ title: 'Could not create key', variant: 'destructive' });
    }
  };

  const handleCopy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRevoke = async (id: string) => {
    try {
      await revokeKey.mutateAsync(id);
      toast({ title: 'API key revoked' });
    } catch {
      toast({ title: 'Could not revoke key', variant: 'destructive' });
    }
  };

  return (
    <Page>
      <PageHeader
        title="API keys"
        actions={
          managesKeys && (
            <Button onClick={() => { setShowCreate(true); setCreatedKey(null); setPrivacyKey(false); }}>
              <Plus /> New key
            </Button>
          )
        }
      />

      {!managesKeys ? (
        <Card>
          <CardContent className="text-center text-muted-foreground">
            Only owners and admins can see and manage API keys. Ask one of them for the key your app needs.
          </CardContent>
        </Card>
      ) : (
        <TableCard>
          {isLoading ? (
            <TableLoading columns={5} rows={3} />
          ) : error ? (
            <div className="p-6">
              <QueryError error={error} onRetry={() => refetch()} what="API keys" />
            </div>
          ) : !keys || keys.length === 0 ? (
            <EmptyState icon={Key} title="No API keys yet." description="Create one to get started." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Key</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {keys.map((key) => (
                  <TableRow key={key.id}>
                    <TableCell className="font-medium">{key.name}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{key.prefix}...</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge kind="apiKey" status={key.isActive ? 'active' : 'revoked'} />
                        {key.permissions?.includes('privacy') && (
                          <Badge variant="warning">Server only: privacy</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(key.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      {key.isActive && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Revoke ${key.name}`}
                              onClick={() => handleRevoke(key.id)}
                            >
                              <Trash2 className="text-destructive" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Revoke</TooltipContent>
                        </Tooltip>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableCard>
      )}

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{createdKey ? 'API key created' : 'New API key'}</DialogTitle>
          </DialogHeader>
          {createdKey ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Copy this key now. You won't be able to see it again.
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 p-3 bg-muted rounded text-sm font-mono break-all">{createdKey}</code>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="icon" aria-label="Copy API key" onClick={() => handleCopy(createdKey)}>
                      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Copy</TooltipContent>
                </Tooltip>
              </div>
              <Button onClick={() => setShowCreate(false)} className="w-full">Done</Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="project-api-keys-key-name">Key name</Label>
                <Input id="project-api-keys-key-name"
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  placeholder="e.g., Production API Key"
                />
              </div>
              {mayMakePrivacyKey && (
              <div className="space-y-2 rounded-md border p-3">
                <label className="flex items-start gap-2.5 text-sm">
                  <Checkbox
                    className="mt-0.5"
                    checked={privacyKey}
                    onCheckedChange={(checked) => setPrivacyKey(checked === true)}
                  />
                  <span>
                    <span className="font-medium">Server-only privacy key</span>
                    <span className="block text-muted-foreground">
                      For your backend to erase or export a person's data (<span className="font-mono">/api/privacy</span>).
                    </span>
                  </span>
                </label>
                {privacyKey && (
                  <Alert variant="warning">
                    <ShieldAlert />
                    <AlertDescription>
                      This key can delete or export any person in this project. Keep it on your servers only and
                      never put it in an app, website or SDK, where anyone could extract it. Apps and SDKs refuse
                      it, and it cannot be used for anything else: use an ordinary key for those.
                    </AlertDescription>
                  </Alert>
                )}
              </div>
              )}
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
                <Button onClick={handleCreate} disabled={createKey.isPending || !newKeyName.trim()}>
                  {createKey.isPending ? 'Creating...' : 'Create key'}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <IdentitySecretCard />
    </Page>
  );
}

/**
 * The identity secret. Every identify (and link-device) that names an external user id
 * needs a userHash, HMAC-SHA256 of that id under this secret, made on the app's own
 * server: the SDK key ships in every app, so without it anyone could claim to be any
 * user. Like an API key, it belongs on a server and never in an app.
 */
function IdentitySecretCard() {
  const { projectId } = useParams<{ projectId: string }>();
  const { project } = useCurrentProject();
  const allowed = can(project, 'keys.manage');
  const { data } = useIdentitySecret(projectId, allowed);
  const rotate = useRotateIdentitySecret(projectId);
  const confirm = useConfirm();
  const [shown, setShown] = useState(false);
  if (!allowed) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldAlert className="size-4" /> Identity verification
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-muted-foreground">
          When your app identifies a signed-in user, pass a <code>userHash</code> with their external user id: an
          HMAC-SHA256 of the id, as hex, made with this secret on your server. Calls with an external id and no valid
          hash are refused. Keep this secret on your server, never in your app.
        </p>
        <div className="flex items-center gap-2">
          <Input aria-label="Identity secret" readOnly value={shown && data ? data.secret : '•'.repeat(32)} className="font-mono" />
          <Button type="button" variant="outline" size="sm" onClick={() => setShown(!shown)}>
            {shown ? 'Hide' : 'Show'}
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label="Copy identity secret"
                disabled={!data}
                onClick={() => {
                  if (data) void navigator.clipboard.writeText(data.secret);
                  toast({ title: 'Copied' });
                }}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Copy</TooltipContent>
          </Tooltip>
        </div>
        <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">{`// Node, on your server
const userHash = crypto.createHmac('sha256', IDENTITY_SECRET).update(userId).digest('hex');`}</pre>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={rotate.isPending}
          onClick={async () => {
            const ok = await confirm({
              title: 'Rotate the secret?',
              description: 'Every userHash made with the current one stops working at once.',
              confirmLabel: 'Rotate secret',
              destructive: true,
            });
            if (!ok) return;
            rotate.mutate(undefined, {
              onSuccess: () => toast({ title: 'Identity secret rotated' }),
              onError: () => toast({ title: 'Could not rotate the secret', variant: 'destructive' }),
            });
          }}
        >
          Rotate secret
        </Button>
      </CardContent>
    </Card>
  );
}
