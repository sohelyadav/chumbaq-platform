import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Page, PageHeader } from '@/components/page';
import { QueryError } from '@/components/query-error';
import { formatDateTime } from '@/lib/format';
import { useMixpanelStatus, useConfigureMixpanel } from '@/hooks/use-mixpanel-cohorts';
import { toast } from '@/components/ui/use-toast';
import { useCurrentProject } from '@/contexts/project-context';
import { can, shownValue } from '@/lib/project-role';

interface ConfigureForm {
  serviceAccountUsername: string;
  serviceAccountPassword: string;
  mixpanelProjectId: string;
}

export default function MixpanelConfigurePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { data: status, isLoading: statusLoading, error: statusError, refetch: refetchStatus } = useMixpanelStatus(projectId);
  const configureMixpanel = useConfigureMixpanel(projectId!);
  const [showPassword, setShowPassword] = useState(false);
  const { project } = useCurrentProject();
  // Connecting Mixpanel is `channels.manage`; everyone else sees the status only.
  const manages = can(project, 'channels.manage');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ConfigureForm>();

  const onSubmit = async (data: ConfigureForm) => {
    try {
      await configureMixpanel.mutateAsync(data);
      toast({ title: 'Mixpanel configured successfully' });
    } catch {
      toast({ title: 'Error', description: 'Could not configure Mixpanel', variant: 'destructive' });
    }
  };

  return (
    <Page width="narrow">
      <PageHeader
        title="Mixpanel integration"
        back={{ to: `/projects/${projectId}/mixpanel/cohorts`, label: 'Mixpanel cohorts' }}
      />

      {statusLoading && <Skeleton className="h-32 rounded-xl" aria-busy="true" />}

      {statusError && !status && (
        <QueryError error={statusError} onRetry={() => refetchStatus()} what="the Mixpanel status" />
      )}

      {!statusLoading && status && (
        <Card>
          <CardHeader>
            <CardTitle>Current status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-sm text-muted-foreground">Status:</span>
              <Badge variant={status.configured ? 'success' : 'secondary'}>
                {status.configured ? 'Configured' : 'Not configured'}
              </Badge>
              {status.isActive && (
                <Badge variant="secondary">Active</Badge>
              )}
            </div>
            {status.configured && (
              <div className="grid grid-cols-[150px_1fr] gap-1 text-sm pt-2">
                <span className="text-muted-foreground">Project ID:</span>
                <span className="font-medium">{status.mixpanelProjectId || 'N/A'}</span>
                
                <span className="text-muted-foreground">Service account:</span>
                <span className="font-medium">{shownValue(status.serviceAccountUsername, project) || 'N/A'}</span>
              </div>
            )}
            {status.lastTestAt && (
              <p className="text-sm text-muted-foreground">
                Last tested: {formatDateTime(status.lastTestAt)}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {!manages && (
        <Alert role="status">
          <AlertDescription>Only owners and admins can connect Mixpanel.</AlertDescription>
        </Alert>
      )}

      {manages && (
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Service account credentials</CardTitle>
            <CardDescription>
              Enter your Mixpanel service account credentials to enable cohort syncing.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="mixpanel-configure-service-account-username">Service account username</Label>
              <Input id="mixpanel-configure-service-account-username"
                placeholder="service-account@mixpanel.com"
                {...register('serviceAccountUsername', { required: 'Username is required' })}
              />
              {errors.serviceAccountUsername && (
                <p className="text-xs text-destructive">{errors.serviceAccountUsername.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="mixpanel-configure-service-account-password">Service account password</Label>
              <div className="relative">
                <Input id="mixpanel-configure-service-account-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Service account secret"
                  {...register('serviceAccountPassword', { required: 'Password is required' })}
                />
                <button
                  type="button"
                  className="absolute right-1 top-1/2 -translate-y-1/2 px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground"
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {errors.serviceAccountPassword && (
                <p className="text-xs text-destructive">{errors.serviceAccountPassword.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="mixpanel-configure-mixpanel-project-id">Mixpanel project ID</Label>
              <Input id="mixpanel-configure-mixpanel-project-id"
                placeholder="123456"
                {...register('mixpanelProjectId', { required: 'Project ID is required' })}
              />
              {errors.mixpanelProjectId && (
                <p className="text-xs text-destructive">{errors.mixpanelProjectId.message}</p>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-2">
          <Button type="submit" disabled={isSubmitting || configureMixpanel.isPending}>
            {isSubmitting || configureMixpanel.isPending ? 'Saving...' : 'Save changes'}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(`/projects/${projectId}/mixpanel/cohorts`)}
          >
            View cohorts
          </Button>
        </div>
      </form>
      )}
    </Page>
  );
}
