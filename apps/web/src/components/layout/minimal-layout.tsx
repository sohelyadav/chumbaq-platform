import { Outlet } from 'react-router-dom';
import { ChevronsUpDown } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { Logo } from '@/components/logo';
import { UserMenuItems } from '@/components/user-menu-items';
import { Toaster } from '@/components/ui/toast';
import { EmailVerificationBanner } from '@/components/email-verification-banner';
import { FactorResetPendingBanner } from '@/components/factor-reset-banner';
import { StaffLinkBanner } from '@/components/staff-link-banner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';

export function MinimalLayout() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto flex h-14 items-center justify-between px-4">
          <Logo />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="flex items-center gap-2">
                <div className="flex aspect-square size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground text-xs font-medium">
                  {user?.name?.charAt(0).toUpperCase() || 'U'}
                </div>
                <span className="text-sm hidden sm:inline">{user?.name || 'User'}</span>
                <ChevronsUpDown className="size-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium">{user?.name}</p>
                  <p className="text-xs text-muted-foreground">{user?.email}</p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <UserMenuItems />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <EmailVerificationBanner />
      <div className="container mx-auto">
        <FactorResetPendingBanner />
        <StaffLinkBanner />
      </div>
      <main>
        <Outlet />
      </main>
      <Toaster />
    </div>
  );
}
