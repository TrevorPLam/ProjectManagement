import { useState } from "react";
import {
  useGetDashboardSummary,
  getGetDashboardSummaryQueryKey,
  useGetActivityFeed,
  getGetActivityFeedQueryKey,
  useGetOverdueTasks,
  getGetOverdueTasksQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FolderKanban, CheckSquare, Clock, Users, TrendingUp, AlertTriangle, GitCommit, MessageSquare, UserPlus, CheckCircle2, Plus } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { TaskDetailDrawer } from "@/components/ui/task-detail-drawer";
import { CreateTaskModal } from "@/components/ui/create-task-modal";
import { format, formatDistanceToNow } from "date-fns";

const ACTIVITY_ICONS: Record<string, React.ReactNode> = {
  task_created: <GitCommit className="w-3.5 h-3.5" />,
  task_updated: <CheckSquare className="w-3.5 h-3.5" />,
  task_completed: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />,
  comment_added: <MessageSquare className="w-3.5 h-3.5" />,
  project_created: <FolderKanban className="w-3.5 h-3.5" />,
  member_added: <UserPlus className="w-3.5 h-3.5" />,
};

const PRIORITY_COLORS: Record<string, string> = {
  low: "bg-slate-500/20 text-slate-400",
  medium: "bg-sky-500/20 text-sky-300",
  high: "bg-orange-500/20 text-orange-300",
  urgent: "bg-red-500/20 text-red-300",
};

export default function Dashboard() {
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);

  const { data: summary, isLoading } = useGetDashboardSummary({
    query: { queryKey: getGetDashboardSummaryQueryKey() },
  });
  const { data: activity, isLoading: activityLoading } = useGetActivityFeed(
    { limit: 15 },
    { query: { queryKey: getGetActivityFeedQueryKey({ limit: 15 }) } }
  );
  const { data: overdueTasks, isLoading: overdueLoading } = useGetOverdueTasks({
    query: { queryKey: getGetOverdueTasksQueryKey() },
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Welcome back. Here's what's happening.</p>
        </div>
        <Button size="sm" onClick={() => setCreateTaskOpen(true)} data-testid="button-new-task">
          <Plus className="w-4 h-4 mr-1.5" /> New Task
        </Button>
      </div>

      {/* Stats Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
      ) : summary ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card data-testid="stat-active-projects">
            <CardHeader className="flex flex-row items-center justify-between pb-1 pt-4 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Active Projects</CardTitle>
              <FolderKanban className="w-4 h-4 text-primary" />
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="text-3xl font-bold">{summary.activeProjects ?? 0}</div>
              <p className="text-xs text-muted-foreground mt-0.5">{summary.totalProjects} total</p>
            </CardContent>
          </Card>
          <Card data-testid="stat-total-tasks">
            <CardHeader className="flex flex-row items-center justify-between pb-1 pt-4 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Total Tasks</CardTitle>
              <CheckSquare className="w-4 h-4 text-primary" />
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="text-3xl font-bold">{summary.totalTasks}</div>
              <p className="text-xs text-muted-foreground mt-0.5">{summary.inProgressTasks} in progress</p>
            </CardContent>
          </Card>
          <Card data-testid="stat-completion">
            <CardHeader className="flex flex-row items-center justify-between pb-1 pt-4 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Completion</CardTitle>
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="text-3xl font-bold text-emerald-400">{summary.completionRate ?? 0}%</div>
              <Progress value={summary.completionRate ?? 0} className="mt-2 h-1.5" />
            </CardContent>
          </Card>
          <Card data-testid="stat-overdue">
            <CardHeader className="flex flex-row items-center justify-between pb-1 pt-4 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Overdue</CardTitle>
              <Clock className="w-4 h-4 text-destructive" />
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className={`text-3xl font-bold ${(summary.overdueCount ?? 0) > 0 ? "text-destructive" : ""}`}>
                {summary.overdueCount ?? 0}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">{summary.activeMembers} members</p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Activity Feed */}
        <div className="lg:col-span-2 space-y-3">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Recent Activity</h2>
          <Card>
            <CardContent className="p-0">
              {activityLoading ? (
                <div className="p-4 space-y-3">
                  {[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
                </div>
              ) : !activity || activity.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground text-sm">No activity yet.</div>
              ) : (
                <div className="divide-y divide-border">
                  {activity.map((item) => (
                    <div key={item.id} className="flex items-start gap-3 px-4 py-3 hover:bg-muted/20 transition-colors" data-testid={`activity-${item.id}`}>
                      <div className="mt-0.5 w-6 h-6 rounded-full bg-muted flex items-center justify-center shrink-0 text-muted-foreground">
                        {ACTIVITY_ICONS[item.type] ?? <GitCommit className="w-3.5 h-3.5" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm">{item.description}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {item.projectName && (
                            <span className="text-xs text-muted-foreground">{item.projectName}</span>
                          )}
                          <span className="text-xs text-muted-foreground">
                            {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Overdue Tasks */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-destructive" /> Overdue Tasks
          </h2>
          <Card>
            <CardContent className="p-0">
              {overdueLoading ? (
                <div className="p-4 space-y-3">
                  {[1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}
                </div>
              ) : !overdueTasks || overdueTasks.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground text-sm">
                  <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-emerald-400" />
                  No overdue tasks!
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {overdueTasks.map((task) => (
                    <div
                      key={task.id}
                      className="px-4 py-3 hover:bg-muted/20 transition-colors cursor-pointer"
                      onClick={() => setSelectedTaskId(task.id)}
                      data-testid={`overdue-task-${task.id}`}
                    >
                      <p className="text-sm font-medium line-clamp-1">{task.title}</p>
                      <div className="flex items-center gap-2 mt-1">
                        {task.projectName && (
                          <div className="flex items-center gap-1">
                            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: task.projectColor ?? "#6366f1" }} />
                            <span className="text-xs text-muted-foreground">{task.projectName}</span>
                          </div>
                        )}
                        <span className="text-xs text-destructive flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {task.dueDate ? format(new Date(task.dueDate), "MMM d") : ""}
                        </span>
                        <Badge className={`text-xs py-0 px-1.5 ${PRIORITY_COLORS[task.priority] ?? ""}`} variant="outline">
                          {task.priority}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Task status breakdown */}
          {summary && (
            <Card>
              <CardHeader className="pb-2 pt-4 px-4">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Task Breakdown</CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4 space-y-2">
                {[
                  { label: "Todo", key: "todo", color: "bg-slate-500" },
                  { label: "In Progress", key: "in_progress", color: "bg-blue-500" },
                  { label: "In Review", key: "in_review", color: "bg-amber-500" },
                  { label: "Done", key: "done", color: "bg-emerald-500" },
                ].map(({ label, key, color }) => {
                  const count = (summary.tasksByStatus as any)?.[key] ?? 0;
                  const pct = summary.totalTasks > 0 ? (count / summary.totalTasks) * 100 : 0;
                  return (
                    <div key={key} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">{label}</span>
                        <span className="font-medium">{count}</span>
                      </div>
                      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                        <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <TaskDetailDrawer taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} />
      <CreateTaskModal open={createTaskOpen} onClose={() => setCreateTaskOpen(false)} />
    </div>
  );
}
