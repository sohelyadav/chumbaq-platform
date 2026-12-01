import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Globe, ArrowRight, FolderPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Page, PageHeader } from '@/components/page';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { formatNumber } from '@/lib/format';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useProjects, useCreateProject } from '@/hooks/use-projects';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from '@/components/ui/use-toast';
import { canCreateProject, projectCountLabel } from '@/lib/project-limit';
import { humanise } from '@/lib/labels';
import { Badge } from '@/components/ui/badge';
import { useBillingEnabled } from '@/hooks/use-billing';
import { getImpersonation } from '@/lib/auth';
import { BILLING_PATH, showBillingNav } from '@/lib/billing-route';

/** The server's own words, which say what the limit is and what to do. */
function serverMessage(err: unknown): string | null {
  const message = (err as { response?: { data?: { message?: unknown } } } | null)?.response?.data?.message;
  return typeof message === 'string' && message ? message : null;
}

const createProjectSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  // Only app links need a domain, so a project can start without one.
  domain: z.string().trim().max(255).optional(),
});

type CreateProjectForm = z.infer<typeof createProjectSchema>;

export default function ProjectSelectorPage() {
  const navigate = useNavigate();
  const { data: projectsResponse, isLoading, error, refetch } = useProjects();
  const projects = projectsResponse?.data;
  const createProject = useCreateProject();
  const [showCreate, setShowCreate] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  // The limit counts projects billed to this account, not every project they belong to.
  const billed = projectsResponse?.meta.billedProjects ?? 0;
  const projectLimit = projectsResponse?.meta.projectLimit;
  const canCreate = canCreateProject(billed, projectLimit);
  const { billingEnabled } = useBillingEnabled();
  // With billing on, the limit is the plan's, so the way to raise it is another plan.
  const showPlans = showBillingNav(billingEnabled, Boolean(getImpersonation()));
  const atLimitMessage =
    projectLimit === undefined
      ? null
      : showPlans
        ? `You can have up to ${projectLimit} projects on your plan. Upgrade your plan or delete one.`
        : `You can have up to ${projectLimit} projects. Delete one or contact support to raise the limit.`;
  const seePlans = showPlans ? (
    <>
      {' '}
      <Link to={BILLING_PATH} className="underline underline-offset-4">
        See plans
      </Link>
    </>
  ) : null;

  const openCreate = () => {
    setCreateError(null);
    setShowCreate(true);
  };

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateProjectForm>({
    resolver: zodResolver(createProjectSchema),
  });

  const onSubmit = async (data: CreateProjectForm) => {
    try {
      const project = await createProject.mutateAsync({ name: data.name, ...(data.domain ? { domain: data.domain } : {}) });
      toast({ title: 'Project created', description: project.name });
      setShowCreate(false);
      reset();
      // The dashboard, where the get-started steps are: settings has nothing a new project needs first.
      navigate(`/projects/${project.id}`);
    } catch (err) {
      // The limit may have been reached in another tab since the list loaded.
      const message = serverMessage(err) ?? 'Could not create project';
      setCreateError(message);
      toast({ title: 'Project not created', description: message, variant: 'destructive' });
    }
  };

  return (
    <div className="px-4 py-8">
    <Page>
      <PageHeader
        title="Your projects"
        description={
          <>
            Every project you belong to, with your role in it.
            {projectLimit !== undefined && (
              <span className="mt-1 block">
                {projectCountLabel(billed, projectLimit)}
                {seePlans}
              </span>
            )}
          </>
        }
        actions={
          <Button onClick={openCreate} disabled={!canCreate}>
            <Plus /> New project
          </Button>
        }
      />
      {!canCreate && atLimitMessage && (
        <Alert role="status">
          <AlertDescription>
            {atLimitMessage}
            {seePlans}
          </AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      ) : error && !projectsResponse ? (
        <QueryError error={error} onRetry={() => refetch()} what="projects" />
      ) : !projects || projects.length === 0 ? (
        <Card className="mx-auto max-w-md">
          <EmptyState
            icon={FolderPlus}
            title="No projects yet"
            description="A project is one app. Create it, add the SDK, and send your first push."
            action={
              <Button onClick={openCreate} disabled={!canCreate}>
                <Plus /> New project
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <Card
              key={project.id}
              className="relative cursor-pointer hover:border-primary/50 transition-colors group has-[a:focus-visible]:ring-[3px] has-[a:focus-visible]:ring-ring/50"
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle>
                    {/* The link's box covers the card, so the whole card opens the project. */}
                    <Link to={`/projects/${project.id}`} className="outline-none after:absolute after:inset-0">
                      {project.name}
                    </Link>
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    {project.role && <Badge variant="outline">{humanise(project.role)}</Badge>}
                    <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </div>
                {project.domain && (
                  <CardDescription className="flex items-center gap-1">
                    <Globe className="h-3 w-3" />
                    {project.domain}
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  {project.linkCount !== undefined && (
                    <span>{formatNumber(project.linkCount)} link{project.linkCount !== 1 ? 's' : ''}</span>
                  )}
                  {project.iosBundleId && <span>iOS</span>}
                  {project.androidPackageName && <span>Android</span>}
                </div>
              </CardContent>
            </Card>
          ))}

          {/* Create new project card, left out once the account is at its limit */}
          {canCreate && (
            <button
              type="button"
              onClick={openCreate}
              className="flex min-h-[120px] cursor-pointer flex-col items-center justify-center rounded-xl border-dashed bg-card py-6 text-muted-foreground shadow-xs ring-1 ring-foreground/10 transition-colors outline-none hover:border-primary/50 focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <Plus className="h-8 w-8 mb-2" />
              <span className="text-sm font-medium">New project</span>
            </button>
          )}
        </div>
      )}

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New project</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="project-selector-project-name">Project name</Label>
                <Input id="project-selector-project-name" placeholder="My App" {...register('name')} />
                {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-project-domain">Domain (optional)</Label>
                <Input id="new-project-domain" placeholder="example.com" {...register('domain')} />
                <p className="text-xs text-muted-foreground">Only needed for app links. You can add it later in Settings.</p>
                {errors.domain && <p className="text-sm text-destructive">{errors.domain.message}</p>}
              </div>
              {createError && (
                <Alert variant="destructive">
                  <AlertDescription>{createError}</AlertDescription>
                </Alert>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Creating...' : 'Create project'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Page>
    </div>
  );
}
