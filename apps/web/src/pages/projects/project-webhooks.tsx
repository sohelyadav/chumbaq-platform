import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Plus, Trash2, Webhook, Copy, Check, RotateCw, MoreVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '@/components/ui/table';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/status-badge';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import {
  useWebhooks,
  useCreateWebhook,
  useUpdateWebhook,
  useDeleteWebhook,
  useRotateWebhookSecret,
  type Webhook as WebhookRecord,
} from '@/hooks/use-webhooks';
import { toast } from '@/components/ui/use-toast';
import { copyText } from '@/lib/clipboard';
import { useCurrentProject } from '@/contexts/project-context';
import { can, shownValue } from '@/lib/project-role';
import { Page, PageHeader } from '@/components/page';
import { TableCard } from '@/components/table-card';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { TableLoading } from '@/components/loading';
import { formatDate } from '@/lib/format';
import { Tip } from '@/components/tip';

const EVENT_TYPES = ['click', 'conversion', 'install'];

/** The API's reason when it gave one, such as the cap on active webhooks. */
function reasonFrom(err: unknown): string | undefined {
  const message = (err as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  return typeof message === 'string' ? message : undefined;
}

export default function ProjectWebhooksPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { project } = useCurrentProject();
  // Everyone sees the list; only `channels.manage` changes it or sees the URLs.
  const manages = can(project, 'channels.manage');
  const { data: webhooks, isLoading, error, refetch } = useWebhooks(projectId);
  const createWebhook = useCreateWebhook(projectId!);
  const updateWebhook = useUpdateWebhook(projectId!);
  const deleteWebhook = useDeleteWebhook(projectId!);
  const rotateSecret = useRotateWebhookSecret(projectId!);
  const [showCreate, setShowCreate] = useState(false);
  const [newUrl, setNewUrl] = useState('');
  const [selectedEvents, setSelectedEvents] = useState<string[]>([]);
  // Held only in this component's state: the API returns a secret once, and
  // never again, so closing the dialog is the last chance to copy it.
  const [revealed, setRevealed] = useState<{ secret: string; rotated: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const [rotating, setRotating] = useState<WebhookRecord | null>(null);

  const handleCreate = async () => {
    if (!newUrl || selectedEvents.length === 0) return;
    try {
      const created = await createWebhook.mutateAsync({ url: newUrl, events: selectedEvents });
      setShowCreate(false);
      setNewUrl('');
      setSelectedEvents([]);
      setRevealed({ secret: created.secret, rotated: false });
    } catch (err) {
      toast({ title: 'Could not create webhook', description: reasonFrom(err), variant: 'destructive' });
    }
  };

  const handleRotate = async () => {
    if (!rotating) return;
    try {
      const rotated = await rotateSecret.mutateAsync(rotating.id);
      setRotating(null);
      setRevealed({ secret: rotated.secret, rotated: true });
    } catch {
      toast({ title: 'Could not rotate the secret', variant: 'destructive' });
    }
  };

  const handleCopy = async (text: string) => {
    if (!(await copyText(text))) {
      toast({
        title: 'Copy failed',
        description: 'Select the secret and copy it manually.',
        variant: 'destructive',
      });
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const closeRevealed = () => {
    setRevealed(null);
    setCopied(false);
  };

  const toggleEvent = (event: string) => {
    setSelectedEvents((prev) =>
      prev.includes(event) ? prev.filter((e) => e !== event) : [...prev, event]
    );
  };

  return (
    <Page>
      <PageHeader
        title="Webhooks"
        actions={
          manages && (
            <Button onClick={() => setShowCreate(true)}>
              <Plus /> New webhook
            </Button>
          )
        }
      />

      <TableCard>
        {isLoading ? (
          <TableLoading columns={5} rows={3} />
        ) : error && !webhooks ? (
          <div className="p-6">
            <QueryError error={error} onRetry={() => refetch()} what="webhooks" />
          </div>
        ) : !webhooks || webhooks.length === 0 ? (
          <EmptyState
            icon={Webhook}
            title="No webhooks configured."
            description="Add one to receive event notifications."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>URL</TableHead>
                <TableHead>Events</TableHead>
                <TableHead>Secret</TableHead>
                <TableHead>On</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {webhooks.map((wh) => (
                <TableRow key={wh.id}>
                  <TableCell className="max-w-xs truncate font-mono text-xs">{shownValue(wh.url, project)}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {wh.events.map((e) => (
                        <Badge key={e} variant="secondary">{e}</Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {wh.secretHint
                      ? <>Signing secret ending <span className="font-mono">{wh.secretHint}</span></>
                      : 'No readable signing secret. Rotate to issue one.'}
                    {' · '}
                    {wh.secretRotatedAt
                      ? `rotated ${formatDate(wh.secretRotatedAt)}`
                      : `since ${formatDate(wh.createdAt)}`}
                  </TableCell>
                  <TableCell>
                    {!manages ? (
                      <StatusBadge kind="webhook" status={wh.isActive ? 'on' : 'off'} />
                    ) : (
                      <Switch
                        checked={wh.isActive}
                        aria-label={`Turn ${shownValue(wh.url, project)} on or off`}
                        onCheckedChange={(checked) =>
                          updateWebhook.mutate(
                            { id: wh.id, isActive: checked },
                            {
                              onError: (err) =>
                                toast({
                                  title: checked ? 'Could not turn the webhook on' : 'Could not turn the webhook off',
                                  description: reasonFrom(err),
                                  variant: 'destructive',
                                }),
                            },
                          )
                        }
                      />
                    )}
                  </TableCell>
                  <TableCell>
                    {manages && (
                      <DropdownMenu>
                        <Tip label={`Actions for ${shownValue(wh.url, project)}`}>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label={`Actions for ${shownValue(wh.url, project)}`}>
                              <MoreVertical />
                            </Button>
                          </DropdownMenuTrigger>
                        </Tip>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setRotating(wh)}>
                            <RotateCw className="size-4" /> Rotate secret
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-destructive" onClick={() => deleteWebhook.mutate(wh.id)}>
                            <Trash2 className="size-4" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableCard>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader><DialogTitle>New webhook</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="project-webhooks-endpoint-url">Endpoint URL</Label>
              <Input id="project-webhooks-endpoint-url" value={newUrl} onChange={(e) => setNewUrl(e.target.value)} placeholder="https://example.com/webhook" />
            </div>
            <div className="space-y-2">
              <Label>Events</Label>
              <div className="flex gap-2">
                {EVENT_TYPES.map((event) => (
                  <Badge
                    key={event}
                    variant={selectedEvents.includes(event) ? 'default' : 'outline'}
                    className="cursor-pointer"
                    onClick={() => toggleEvent(event)}
                  >
                    {event}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={createWebhook.isPending}>
              {createWebhook.isPending ? 'Creating...' : 'Create webhook'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!rotating} onOpenChange={(open) => !open && setRotating(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rotate signing secret?</DialogTitle>
            <DialogDescription>
              The current secret stops working immediately. Deliveries to{' '}
              <span className="font-mono">{rotating?.url}</span> will fail verification until
              the receiver is updated with the new one.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRotating(null)}>Cancel</Button>
            <Button onClick={handleRotate} disabled={rotateSecret.isPending}>
              {rotateSecret.isPending ? 'Rotating...' : 'Rotate'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!revealed} onOpenChange={(open) => !open && closeRevealed()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{revealed?.rotated ? 'New signing secret' : 'Webhook created'}</DialogTitle>
            <DialogDescription>
              Copy this signing secret now. You will not see it again: only its last four
              characters are shown after you close this. Use it to verify the
              X-Chumbaq-Signature header on each delivery.
            </DialogDescription>
          </DialogHeader>
          {revealed && (
            <div className="flex items-center gap-2">
              <code className="flex-1 p-3 bg-muted rounded text-sm font-mono break-all select-all">{revealed.secret}</code>
              <Tip label="Copy signing secret">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Copy signing secret"
                  onClick={() => handleCopy(revealed.secret)}
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
              </Tip>
            </div>
          )}
          <DialogFooter>
            <Button onClick={closeRevealed} className="w-full">Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Page>
  );
}
