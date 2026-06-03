import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  Users,
  Settings,
  ChevronRight,
} from "lucide-react";
import {
  useGetDashboardSummary,
  getGetDashboardSummaryQueryKey,
  useListProjects,
  getListProjectsQueryKey,
} from "@workspace/api-client-react";

export function Sidebar() {
  const [location] = useLocation();

  const { data: summary } = useGetDashboardSummary({
    query: { queryKey: getGetDashboardSummaryQueryKey(), staleTime: 30_000 },
  });
  const { data: projects } = useListProjects({
    query: { queryKey: getListProjectsQueryKey(), staleTime: 30_000 },
  });

  const overdueCount = summary?.overdueCount ?? 0;
  const totalTasks = summary?.totalTasks ?? 0;

  const activeProjects = projects?.filter((p) => p.status === "active").slice(0, 4) ?? [];

  const links = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard, badge: null },
    { href: "/projects", label: "Projects", icon: FolderKanban, badge: projects?.length ?? null },
    {
      href: "/tasks",
      label: "Tasks",
      icon: CheckSquare,
      badge: totalTasks || null,
      badgeAlert: overdueCount > 0 ? overdueCount : null,
    },
    { href: "/members", label: "Members", icon: Users, badge: null },
    { href: "/settings", label: "Settings", icon: Settings, badge: null },
  ];

  return (
    <aside className="w-64 border-r border-border bg-sidebar h-screen flex flex-col">
      <div className="p-4 border-b border-border flex items-center gap-2">
        <div className="w-6 h-6 rounded-sm bg-primary flex items-center justify-center shrink-0">
          <CheckSquare className="w-4 h-4 text-primary-foreground" />
        </div>
        <span className="font-bold text-lg text-sidebar-foreground">Taskflow</span>
      </div>

      <nav className="p-3 flex flex-col gap-0.5">
        {links.map((link) => {
          const Icon = link.icon;
          const isActive =
            location === link.href ||
            (link.href !== "/" && location.startsWith(link.href));
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground"
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="flex-1">{link.label}</span>
              {(link as any).badgeAlert ? (
                <span className="text-xs bg-destructive text-destructive-foreground rounded-full px-1.5 py-0.5 min-w-[20px] text-center leading-none">
                  {(link as any).badgeAlert}
                </span>
              ) : link.badge !== null ? (
                <span className="text-xs text-muted-foreground bg-muted/60 rounded-full px-1.5 py-0.5 min-w-[20px] text-center leading-none">
                  {link.badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      {activeProjects.length > 0 && (
        <div className="px-3 pb-2 mt-1">
          <div className="px-3 py-1.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Active Projects
          </div>
          {activeProjects.map((project) => {
            const isActive = location === `/projects/${project.id}`;
            return (
              <Link
                key={project.id}
                href={`/projects/${project.id}`}
                className={cn(
                  "flex items-center gap-2.5 px-3 py-1.5 rounded-md text-sm transition-colors group",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground"
                )}
              >
                <div
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: project.color }}
                />
                <span className="flex-1 truncate text-xs">{project.name}</span>
                <ChevronRight className="w-3 h-3 opacity-0 group-hover:opacity-50 shrink-0" />
              </Link>
            );
          })}
        </div>
      )}

      <div className="mt-auto p-3 border-t border-border">
        {overdueCount > 0 && (
          <Link href="/tasks" className="flex items-center gap-2 px-3 py-2 rounded-md bg-destructive/10 text-destructive text-xs font-medium hover:bg-destructive/15 transition-colors">
            <span className="w-2 h-2 rounded-full bg-destructive animate-pulse shrink-0" />
            {overdueCount} overdue task{overdueCount !== 1 ? "s" : ""}
          </Link>
        )}
      </div>
    </aside>
  );
}
