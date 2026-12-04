import { Link, Outlet, useLocation, useParams } from 'react-router-dom';
import { ProjectContextProvider } from '@/contexts/project-context';
import { AppSidebar } from './app-sidebar';
import { Badge } from '@/components/ui/badge';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Separator } from '@/components/ui/separator';
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar';
import { Toaster } from '@/components/ui/toast';
import { useBreadcrumb } from '@/hooks/use-breadcrumb';
import { ProjectTitleProvider } from '@/hooks/use-document-title';
import { useProject } from '@/hooks/use-projects';
import { sectionFor } from '@/lib/nav';
import { EmailVerificationBanner } from '@/components/email-verification-banner';
import { FactorResetPendingBanner } from '@/components/factor-reset-banner';
import { StaffLinkBanner } from '@/components/staff-link-banner';

export function AppLayout() {
  const location = useLocation();
  const { projectId } = useParams<{ projectId: string }>();
  const section = sectionFor(location.pathname);
  const { override } = useBreadcrumb();
  const { data: project } = useProject(projectId);
  const sectionPath = section?.href ?? section?.path;

  return (
    <ProjectTitleProvider value={project?.name}>
      <ProjectContextProvider>
        <SidebarProvider>
          <AppSidebar />
          <SidebarInset className="h-svh overflow-hidden md:h-[calc(100svh-1rem)]">
            <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4 bg-background transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
              <SidebarTrigger className="-ml-1" />
              <Separator
                orientation="vertical"
                className="mr-2 data-vertical:h-4 data-vertical:self-center"
              />
              <Breadcrumb className="min-w-0">
                <BreadcrumbList className="flex-nowrap">
                  {section && (
                    <BreadcrumbItem className={override ? 'hidden md:block' : undefined}>
                      <BreadcrumbLink asChild>
                        <Link to={`/projects/${projectId}${sectionPath ? `/${sectionPath}` : ''}`}>{section.title}</Link>
                      </BreadcrumbLink>
                    </BreadcrumbItem>
                  )}
                  {override && (
                    <>
                      {section && <BreadcrumbSeparator className="hidden md:block" />}
                      <BreadcrumbItem className="min-w-0">
                        <BreadcrumbPage className="flex min-w-0 items-center gap-1.5">
                          <span className="truncate">{override.label}</span>
                          {override.badge && (
                            <Badge variant={override.badge.variant}>
                              {override.badge.text}
                            </Badge>
                          )}
                        </BreadcrumbPage>
                      </BreadcrumbItem>
                    </>
                  )}
                </BreadcrumbList>
              </Breadcrumb>
            </header>
            <EmailVerificationBanner />
            <FactorResetPendingBanner />
            <StaffLinkBanner />
            {/* PageActionBar (components/page.tsx) offsets this padding with its negative bottom: change the two together. */}
            <div className="flex-1 overflow-y-auto p-4 lg:p-6">
              <Outlet />
            </div>
          </SidebarInset>
          <Toaster />
        </SidebarProvider>
      </ProjectContextProvider>
    </ProjectTitleProvider>
  );
}
