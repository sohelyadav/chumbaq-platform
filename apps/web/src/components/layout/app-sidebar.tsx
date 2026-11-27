import * as React from "react"
import {
  Workflow,
  LayoutDashboard,
  Link2,
  Users,
  Key,
  Webhook,
  Image,
  Layers,
  Grid3X3,
  Play,
  GalleryHorizontal,
  Settings,
  Bell,
  Mail,
  MessageSquare,
  Smartphone,
  MessageCircle,
  BarChart3,
  Contact,
  Activity,
  Target,
  GitBranch,
  Users2,
  Filter,
  History,
  type LucideIcon,
} from "lucide-react"

import { useLocation } from "react-router-dom"

import { NavMain } from "@/components/nav-main"
import { NavUser } from "@/components/nav-user"
import { ProjectSwitcher } from "@/components/team-switcher"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"
import { useCurrentProject } from "@/contexts/project-context"
import { NAV_GROUPS, sectionFor } from "@/lib/nav"
import { can } from "@/lib/project-role"

const ICONS: Record<string, LucideIcon> = {
  "": LayoutDashboard,
  "push-notifications": Bell,
  "in-app-messages": MessageSquare,
  email: Mail,
  sms: Smartphone,
  whatsapp: MessageCircle,
  journeys: Workflow,
  segments: Filter,
  users: Contact,
  events: Activity,
  analytics: BarChart3,
  "widgets/banners": Image,
  "widgets/carousels": Layers,
  "widgets/stories": Play,
  "widgets/grids": Grid3X3,
  "widgets/swipe-strips": GalleryHorizontal,
  links: Link2,
  attribution: Target,
  touchpoints: GitBranch,
  mixpanel: Users2,
  "api-keys": Key,
  webhooks: Webhook,
  team: Users,
  activity: History,
  settings: Settings,
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { projectId, project } = useCurrentProject()
  const base = `/projects/${projectId}`
  // Same rule as the breadcrumb, so the two cannot disagree.
  const current = sectionFor(useLocation().pathname)

  return (
    <Sidebar collapsible="icon" variant="inset" {...props}>
      <SidebarHeader>
        <ProjectSwitcher />
      </SidebarHeader>
      <SidebarContent>
        {NAV_GROUPS.map((group) => (
          <NavMain
            key={group.label ?? "top"}
            label={group.label}
            items={group.items
              .filter((i) => !i.permission || can(project, i.permission))
              .map((i) => ({
                title: i.title,
                // The cohorts list is the section's front page; its setup page is `mixpanel`.
                url: [base, i.path === "mixpanel" ? "mixpanel/cohorts" : i.path].filter(Boolean).join("/"),
                icon: ICONS[i.path],
                active: current?.path === i.path,
              }))}
          />
        ))}
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
