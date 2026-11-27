import { CreditCard, LogOut, Monitor, Moon, ShieldCheck, Sun, UserCog } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/hooks/use-auth';
import { useBillingEnabled } from '@/hooks/use-billing';
import { useTheme, accentOptions } from '@/hooks/use-theme';
import { ADMIN_APP_URL } from '@/lib/admin-app';
import { getImpersonation } from '@/lib/auth';
import { BILLING_PATH, showBillingNav } from '@/lib/billing-route';

const THEMES = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
] as const;

/** The account menu's entries; each layout supplies its own trigger and header. */
export function UserMenuItems() {
  const { user, logout } = useAuth();
  const { theme, setTheme, accent, setAccent } = useTheme();
  const navigate = useNavigate();
  const { billingEnabled } = useBillingEnabled(Boolean(user));

  return (
    <>
      <DropdownMenuGroup>
        {THEMES.map(({ value, label, icon: Icon }) => (
          <DropdownMenuItem key={value} onClick={() => setTheme(value)}>
            <Icon className="text-muted-foreground" />
            {label}
            {theme === value && <span className="ml-auto text-xs text-muted-foreground">Active</span>}
          </DropdownMenuItem>
        ))}
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <div className="px-2 py-1.5">
        <span className="text-xs font-medium text-muted-foreground">Accent</span>
        <div className="flex gap-1.5 mt-1.5">
          {accentOptions.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setAccent(opt.value)}
              className="size-5 rounded-full ring-offset-background transition-all hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              style={{
                backgroundColor: opt.color,
                outline: accent === opt.value ? '2px solid currentColor' : 'none',
                outlineOffset: '2px',
              }}
              title={opt.label}
            />
          ))}
        </div>
      </div>
      <DropdownMenuSeparator />
      {user?.isSuperAdmin && (
        // A separate site with its own staff sign-in, so a plain link, not a route.
        <DropdownMenuItem asChild>
          <a href={ADMIN_APP_URL} target="_blank" rel="noopener noreferrer">
            <ShieldCheck className="text-muted-foreground" />
            Admin app
          </a>
        </DropdownMenuItem>
      )}
      {showBillingNav(billingEnabled, Boolean(getImpersonation())) && (
        <DropdownMenuItem onClick={() => navigate(BILLING_PATH)}>
          <CreditCard className="text-muted-foreground" />
          Billing
        </DropdownMenuItem>
      )}
      <DropdownMenuItem onClick={() => navigate('/settings')}>
        <UserCog className="text-muted-foreground" />
        Account Settings
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => logout()}>
        <LogOut className="text-muted-foreground" />
        Log out
      </DropdownMenuItem>
    </>
  );
}
