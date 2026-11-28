import { useState } from 'react';
import { useAuth, useUpdatePassword } from '@/hooks/use-auth';
import { removeTokens } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { newPassword } from '@/lib/password';
import { toast } from '@/components/ui/use-toast';
import { Page, PageHeader } from '@/components/page';
import { PasskeysCard } from '@/components/passkeys-card';
import { RecoveryCodesCard } from '@/components/recovery-codes-card';
import { TwoFactorCard } from '@/components/two-factor-card';
import { DevicesCard } from '@/components/devices-card';
import { ActivityCard } from '@/components/activity-card';
import { FactorResetBanner } from '@/components/factor-reset-banner';

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: newPassword(),
  confirmPassword: z.string().min(1, 'Please confirm your new password'),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

type PasswordForm = z.infer<typeof passwordSchema>;

export default function UserSettingsPage() {
  const { user } = useAuth();
  const updatePassword = useUpdatePassword();

  const form = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
  });

  const onSubmit = async (data: PasswordForm) => {
    try {
      await updatePassword.mutateAsync({
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      });
      // Changing a password ends every session, including this one.
      removeTokens();
      window.location.assign('/login?passwordChanged=1');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to update password';
      toast({ title: 'Error', description: msg, variant: 'destructive' });
    }
  };

  return (
    <div className="px-4 py-8">
      <Page width="narrow">
        <PageHeader
          title="Account Settings"
          description="Manage your personal profile and security preferences."
          back={{ to: '/projects', label: 'Projects' }}
        />

        <FactorResetBanner />

        <Card>
          <CardHeader>
            <CardTitle>Profile Details</CardTitle>
            <CardDescription>Your personal information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="space-y-4 text-sm">
              <div className="space-y-2">
                <dt className="text-xs text-muted-foreground">Name</dt>
                <dd>{user?.name || '—'}</dd>
              </div>
              <div className="space-y-2">
                <dt className="text-xs text-muted-foreground">Email</dt>
                <dd>{user?.email || '—'}</dd>
              </div>
            </dl>
            <p className="text-xs text-muted-foreground">
              To change your email or name, please contact support.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Change Password</CardTitle>
            <CardDescription>Update your login password here.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="current-password">Current Password</Label>
                <Input id="current-password" type="password" {...form.register('currentPassword')} />
                {form.formState.errors.currentPassword && (
                  <p className="text-xs text-destructive">{form.formState.errors.currentPassword.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-password">New Password</Label>
                <Input id="new-password" type="password" {...form.register('newPassword')} />
                {form.formState.errors.newPassword && (
                  <p className="text-xs text-destructive">{form.formState.errors.newPassword.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirm New Password</Label>
                <Input id="confirm-password" type="password" {...form.register('confirmPassword')} />
                {form.formState.errors.confirmPassword && (
                  <p className="text-xs text-destructive">{form.formState.errors.confirmPassword.message}</p>
                )}
              </div>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Updating...' : 'Update Password'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <TwoFactorCard />

        <PasskeysCard />

        <RecoveryCodesCard />

        <DevicesCard />

        <ActivityCard />
      </Page>
    </div>
  );
}
