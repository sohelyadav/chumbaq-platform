import { useEffect, useId, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Copy, FolderOpen, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { SelectContent, SelectItem, SelectRoot as Select, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useProject, useUpdateProject, useDeleteProject, useVerifyDomain } from '@/hooks/use-projects';
import {
  reauthCancelled,
  serverMessage,
  useAcceptBilling,
  useCancelBillingOffer,
  useDeclineBilling,
  useLeaveProject,
  useOfferBilling,
  useProjectMembers,
} from '@/hooks/use-project-members';
import { useAuth } from '@/hooks/use-auth';
import { can } from '@/lib/project-role';
import { toast } from '@/components/ui/use-toast';
import { Page, PageHeader } from '@/components/page';
import { PageLoading } from '@/components/loading';
import { QueryError } from '@/components/query-error';
import { EmptyState } from '@/components/empty-state';
import { isNotFound } from '@/lib/api';
import { copyText } from '@/lib/clipboard';
import { formatDate } from '@/lib/format';

const projectSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  domain: z.string().trim().max(255).optional(),
  webFallbackUrl: z.string().url().optional().or(z.literal('')),
  iosBundleId: z.string().optional(),
  iosAppStoreUrl: z.string().url().optional().or(z.literal('')),
  iosTeamId: z.string().optional(),
  iosAppStoreId: z.string().optional(),
  androidPackageName: z.string().optional(),
  androidPlayStoreUrl: z.string().url().optional().or(z.literal('')),
  androidSha256Fingerprints: z.string().optional(),
});

type ProjectForm = z.infer<typeof projectSchema>;

export default function ProjectSettingsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { data: project, isLoading, error, refetch } = useProject(projectId);
  const updateProject = useUpdateProject(projectId!);
  const deleteProject = useDeleteProject(projectId!);
  const [showDelete, setShowDelete] = useState(false);
  const [showLeave, setShowLeave] = useState(false);
  const [billingTarget, setBillingTarget] = useState<string>('');
  const { user } = useAuth();
  const { data: membersResponse, error: membersError, refetch: refetchMembers } = useProjectMembers(projectId);
  const offerBilling = useOfferBilling(projectId!);
  const cancelBillingOffer = useCancelBillingOffer(projectId!);
  const acceptBilling = useAcceptBilling(projectId!);
  const declineBilling = useDeclineBilling(projectId!);
  const leaveProject = useLeaveProject(projectId!);
  // Settings and the danger zone are the owners' (`project.admin`); everyone else reads.
  const administers = can(project, 'project.admin');
  const billingOffer = membersResponse?.billingOffer ?? null;
  const members = membersResponse?.members ?? [];
  const otherOwners = members.filter((m) => m.role === 'owner' && m.userId !== user?.id);
  const offeredTo = billingOffer ? members.find((m) => m.userId === billingOffer.toUserId) : undefined;
  const offerIsMine = !!billingOffer && billingOffer.toUserId === user?.id;

  /** The API's words, unless the person cancelled the sign-in prompt and knows why. */
  const failed = (title: string, err: unknown) => {
    if (reauthCancelled(err)) return;
    toast({ title, description: serverMessage(err) ?? undefined, variant: 'destructive' });
  };

  const handleOfferBilling = async () => {
    if (!billingTarget) return;
    try {
      await offerBilling.mutateAsync(billingTarget);
      setBillingTarget('');
      toast({ title: 'Billing offered', description: 'They have 7 days to accept.' });
    } catch (err) {
      failed('Billing not offered', err);
    }
  };

  const handleCancelOffer = async () => {
    try {
      await cancelBillingOffer.mutateAsync();
      toast({ title: 'Billing offer cancelled' });
    } catch (err) {
      failed('Offer not cancelled', err);
    }
  };

  const handleAcceptBilling = async () => {
    try {
      await acceptBilling.mutateAsync();
      toast({ title: 'This project is now billed to you' });
    } catch (err) {
      failed('Billing not moved', err);
    }
  };

  const handleDeclineBilling = async () => {
    try {
      await declineBilling.mutateAsync();
      toast({ title: 'Billing offer declined' });
    } catch (err) {
      failed('Offer not declined', err);
    }
  };

  const handleLeave = async () => {
    try {
      await leaveProject.mutateAsync();
      toast({ title: 'You left the project' });
      navigate('/projects', { replace: true });
    } catch (err) {
      failed('You are still in this project', err);
    }
    setShowLeave(false);
  };

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProjectForm>({
    resolver: zodResolver(projectSchema),
  });

  useEffect(() => {
    if (project) {
      reset({
        name: project.name,
        domain: project.domain ?? '',
        webFallbackUrl: project.webFallbackUrl || '',
        iosBundleId: project.iosBundleId || '',
        iosAppStoreUrl: project.iosAppStoreUrl || '',
        iosTeamId: project.iosTeamId || '',
        iosAppStoreId: project.iosAppStoreId || '',
        androidPackageName: project.androidPackageName || '',
        androidPlayStoreUrl: project.androidPlayStoreUrl || '',
        androidSha256Fingerprints: project.androidSha256Fingerprints || '',
      });
    }
  }, [project, reset]);

  const onSubmit = async (data: ProjectForm) => {
    try {
      await updateProject.mutateAsync({
        name: data.name,
        domain: data.domain || null,
        webFallbackUrl: data.webFallbackUrl || null,
        iosBundleId: data.iosBundleId || null,
        iosAppStoreUrl: data.iosAppStoreUrl || null,
        iosTeamId: data.iosTeamId || null,
        iosAppStoreId: data.iosAppStoreId || null,
        androidPackageName: data.androidPackageName || null,
        androidPlayStoreUrl: data.androidPlayStoreUrl || null,
        androidSha256Fingerprints: data.androidSha256Fingerprints || null,
      });
      toast({ title: 'Project updated' });
    } catch {
      toast({ title: 'Error', description: 'Could not update project', variant: 'destructive' });
    }
  };

  const handleDelete = async () => {
    try {
      await deleteProject.mutateAsync();
      toast({ title: 'Project deleted' });
      navigate('/');
    } catch (err) {
      failed('Project not deleted', err);
    }
    setShowDelete(false);
  };

  if (isLoading) return <PageLoading />;

  // A missing, foreign or malformed id is not found; anything else is a failed load.
  if (error && !project && !isNotFound(error)) {
    return (
      <Page width="narrow">
        <QueryError error={error} onRetry={() => refetch()} what="this project" />
      </Page>
    );
  }

  if (!project) {
    return (
      <Page width="narrow">
        <EmptyState
          icon={FolderOpen}
          title="Project not found"
          action={
            <Button variant="outline" onClick={() => navigate('/')}>
              Back to projects
            </Button>
          }
        />
      </Page>
    );
  }

  return (
    <Page width="narrow">
      <PageHeader title="Project settings" />

      {!administers && (
        <Alert role="status">
          <AlertDescription>Only owners can change these settings.</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <fieldset disabled={!administers} className="space-y-6">
        {/* General */}
        <Card>
          <CardHeader>
            <CardTitle>General</CardTitle>
            <CardDescription>Basic project settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="project-settings-project-name">Project name</Label>
                <Input id="project-settings-project-name" {...register('name')} />
                {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="project-domain">Domain (optional)</Label>
                <Input id="project-domain" placeholder="example.com" {...register('domain')} />
                <p className="text-xs text-muted-foreground">Only needed for app links.</p>
                {errors.domain && <p className="text-xs text-destructive">{errors.domain.message}</p>}
              </div>
            </div>
            <DomainProof projectId={projectId as string} />
            <div className="space-y-2">
              <Label htmlFor="project-settings-web-fallback-url">Web fallback URL</Label>
              <Input id="project-settings-web-fallback-url" placeholder="https://example.com" {...register('webFallbackUrl')} />
              {errors.webFallbackUrl && (
                <p className="text-xs text-destructive">{errors.webFallbackUrl.message}</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* iOS Config */}
        <Card>
          <CardHeader>
            <CardTitle>iOS configuration</CardTitle>
            <CardDescription>Configure iOS app settings for deep linking</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="project-settings-bundle-id">Bundle ID</Label>
                <Input id="project-settings-bundle-id" placeholder="com.example.myapp" {...register('iosBundleId')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="project-settings-team-id">Team ID</Label>
                <Input id="project-settings-team-id" placeholder="ABCDE12345" {...register('iosTeamId')} />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="project-settings-app-store-url">App Store URL</Label>
                <Input id="project-settings-app-store-url" placeholder="https://apps.apple.com/app/..." {...register('iosAppStoreUrl')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="project-settings-app-store-id">App Store ID</Label>
                <Input id="project-settings-app-store-id" placeholder="123456789" {...register('iosAppStoreId')} />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Android Config */}
        <Card>
          <CardHeader>
            <CardTitle>Android configuration</CardTitle>
            <CardDescription>Configure Android app settings for deep linking</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="project-settings-package-name">Package name</Label>
                <Input id="project-settings-package-name" placeholder="com.example.myapp" {...register('androidPackageName')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="project-settings-play-store-url">Play Store URL</Label>
                <Input
                  id="project-settings-play-store-url"
                  placeholder="https://play.google.com/store/apps/details?id=..."
                  {...register('androidPlayStoreUrl')}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="project-settings-sha-256-fingerprints">SHA-256 fingerprints</Label>
              <Input id="project-settings-sha-256-fingerprints"
                placeholder="AA:BB:CC:DD:..."
                {...register('androidSha256Fingerprints')}
              />
              <p className="text-xs text-muted-foreground">
                Used for Android App Links verification (assetlinks.json)
              </p>
            </div>
          </CardContent>
        </Card>

        </fieldset>

        {/* Save */}
        {administers && (
          <div className="flex gap-3">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save changes'}
            </Button>
          </div>
        )}
      </form>

      <Separator />

      {offerIsMine && billingOffer && (
        <Card>
          <CardHeader>
            <CardTitle>Take over billing</CardTitle>
            <CardDescription>
              You have been offered billing ownership of this project, until{' '}
              {formatDate(billingOffer.expiresAt)}. It then counts towards your
              project limit and its members use your seats.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex gap-3">
            <Button onClick={() => void handleAcceptBilling()} disabled={acceptBilling.isPending}>
              {acceptBilling.isPending ? 'Accepting...' : 'Accept billing'}
            </Button>
            <Button variant="outline" onClick={() => void handleDeclineBilling()} disabled={declineBilling.isPending}>
              Decline
            </Button>
          </CardContent>
        </Card>
      )}

      {administers && project.isBillingOwner && (
        <Card>
          <CardHeader>
            <CardTitle>Billing owner</CardTitle>
            <CardDescription>
              This project is billed to you. You can hand billing to another owner; it moves once they accept.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {billingOffer ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm">
                  Offered to {offeredTo?.name || offeredTo?.email || 'another owner'}, until{' '}
                  {formatDate(billingOffer.expiresAt)}.
                </p>
                <Button variant="outline" onClick={() => void handleCancelOffer()} disabled={cancelBillingOffer.isPending}>
                  Cancel offer
                </Button>
              </div>
            ) : !membersResponse ? (
              membersError ? (
                <QueryError error={membersError} onRetry={() => refetchMembers()} what="the project's members" />
              ) : (
                <Skeleton className="h-9 w-64" aria-busy="true" />
              )
            ) : otherOwners.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Billing can only move to another owner. Make someone an owner on the Members page first.
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <Select value={billingTarget} onValueChange={setBillingTarget}>
                  <SelectTrigger className="w-64" aria-label="Owner to offer billing to">
                    <SelectValue placeholder="Choose an owner" />
                  </SelectTrigger>
                  <SelectContent>
                    {otherOwners.map((owner) => (
                      <SelectItem key={owner.userId} value={owner.userId}>
                        {owner.name || owner.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button onClick={() => void handleOfferBilling()} disabled={!billingTarget || offerBilling.isPending}>
                  {offerBilling.isPending ? 'Offering...' : 'Offer billing'}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Leave project</CardTitle>
          <CardDescription>
            {project.isBillingOwner
              ? 'This project is billed to you, so you cannot leave it. Move billing to another owner first.'
              : 'You lose access to this project. Pending invites you sent are cancelled.'}
          </CardDescription>
        </CardHeader>
        {!project.isBillingOwner && (
          <CardContent>
            <Button variant="outline" onClick={() => setShowLeave(true)}>
              Leave project
            </Button>
          </CardContent>
        )}
      </Card>

      {administers && (
        <Card className="border-destructive/50">
          <CardHeader>
            <CardTitle className="text-destructive">Danger zone</CardTitle>
            <CardDescription>
              Deleting a project will also delete all its links and analytics data.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="destructive" type="button" onClick={() => setShowDelete(true)}>
              <Trash2 /> Delete project
            </Button>
          </CardContent>
        </Card>
      )}

      <Dialog open={showLeave} onOpenChange={setShowLeave}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Leave {project.name}?</DialogTitle>
            <DialogDescription>
              You lose access at once. To come back, someone has to invite you again.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowLeave(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => void handleLeave()} disabled={leaveProject.isPending}>
              {leaveProject.isPending ? 'Leaving...' : 'Leave project'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showDelete} onOpenChange={setShowDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete project</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &quot;{project.name}&quot;? This will permanently
              delete all links and analytics data. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDelete(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleteProject.isPending}>
              {deleteProject.isPending ? 'Deleting...' : 'Delete project'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Page>
  );
}

/**
 * The DNS proof that the project controls its domain. Until it is in place, the domain's
 * app-association files name no app, so universal links and app links do not open it.
 */
function DomainProof({ projectId }: { projectId: string }) {
  const { data: project } = useProject(projectId);
  const verify = useVerifyDomain(projectId);
  if (!project?.domain) return null;
  if (project.domainVerifiedAt) {
    return (
      <p className="text-sm text-muted-foreground">
        {project.domain} is verified for app links.
      </p>
    );
  }
  const canVerify = can(project, 'project.admin');
  return (
    <div className="space-y-4 rounded-md border p-4 text-sm">
      <p>
        To open app links on <span className="font-medium">{project.domain}</span>, prove you control it: add a TXT
        record with this name and value, then verify.
      </p>
      <CopyField label="Record name" value={`_chumbaq-verify.${project.domain}`} />
      <CopyField label="Record value" value={`chumbaq-verify=${project.domainVerificationToken}`} />
      {canVerify && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={verify.isPending}
          onClick={() =>
            verify.mutate(undefined, {
              onSuccess: () => toast({ title: 'Domain verified' }),
              onError: (err) =>
                toast({
                  title: 'Not verified yet',
                  description:
                    (err as { response?: { data?: { message?: string } } }).response?.data?.message ??
                    'Try again in a few minutes.',
                  variant: 'destructive',
                }),
            })
          }
        >
          {verify.isPending ? 'Checking...' : 'Verify domain'}
        </Button>
      )}
    </div>
  );
}

function CopyField({ label, value }: { label: string; value: string }) {
  const labelId = useId();
  const copy = async () => {
    const ok = await copyText(value);
    toast(ok ? { title: 'Copied' } : { title: 'Could not copy', description: 'Select the text and copy it by hand.', variant: 'destructive' });
  };
  return (
    <div className="space-y-2">
      <p id={labelId} className="text-sm font-medium">{label}</p>
      <div className="flex items-start gap-2">
        <code aria-labelledby={labelId} className="min-w-0 flex-1 rounded-md border bg-muted px-3 py-2 font-mono text-xs break-all">{value}</code>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button type="button" variant="outline" size="icon" aria-label={`Copy ${label.toLowerCase()}`} onClick={() => void copy()}>
              <Copy />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Copy</TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}
