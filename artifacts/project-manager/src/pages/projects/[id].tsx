import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetProject,
  getGetProjectQueryKey,
  useListTasks,
  getListTasksQueryKey,
  useUpdateTask,
  useGetProjectStats,
  getGetProjectStatsQueryKey,
} from "@workspace/api-client-react";
import { useParams } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { TaskDetailDrawer } from "@/components/ui/task-detail-drawer";
import { CreateTaskModal } from "@/components/ui/create-task-modal";
import { Plus, ArrowLeft, Calendar, AlertCircle } from "lucide-react";
import { Link } from "wouter";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

const COLUMNS = [
  { key: "todo", label: "Todo", color: "bg-slate-500" },
  { key: "in_progress", label: "In Progress", color: "bg-blue-500" },
  { key: "in_review", label: "In Review", color: "bg-amber-500" },
  { key: "done", label: "Done", color: "bg-emerald-500" },
];

const PRIORITY_COLORS: Record<string, string> = {
  low: "text-slate-400",
  medium: "text-sky-400",
  high: "text-orange-400",
  urgent: "text-red-400",
};

const PRIORITY_DOT: Record<string, string> = {
  low: "bg-slate-400",
  medium: "bg-sky-400",
  high: "bg-orange-400",
  urgent: "bg-red-400",
};

export default function ProjectDetail() {
  const params = useParams();
  const projectId = Number(params.id);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);

  const { data: project, isLoading: projectLoading } = useGetProject(projectId, {
    query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) },
  });
  const { data: tasks, isLoading: tasksLoading } = useListTasks(
    { projectId },
    { query: { enabled: !!projectId, queryKey: getListTasksQueryKey({ projectId }) } }
  );
  const { data: stats } = useGetProjectStats(projectId, {
    query: { enabled: !!projectId, queryKey: getGetProjectStatsQueryKey(projectId) },
  });

  const updateTask = useUpdateTask({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTasksQueryKey({ projectId }) });
        queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
        queryClient.invalidateQueries({ queryKey: getGetProjectStatsQueryKey(projectId) });
      },
    },
  });

  const now = new Date().toISOString().split("T")[0];

  if (projectLoading || tasksLoading) {
    return (
      <div className="p-6 max-w-full h-full flex flex-col gap-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-4 gap-4 flex-1">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-full min-h-[400px] rounded-xl" />)}
        </div>
      </div>
    );
  }

  if (!project) return <div className="p-6 text-muted-foreground">Project not found.</div>;

  const pct = project.taskCount ? Math.round(((project.completedTaskCount ?? 0) / project.taskCount) * 100) : 0;

  return (
    <div className="p-6 h-full flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
            <Link href="/projects" className="hover:text-foreground transition-colors flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Projects
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: project.color }} />
            <h1 className="text-2xl font-bold tracking-tight">{project.name}</h1>
          </div>
          {project.description && (
            <p className="text-sm text-muted-foreground ml-7">{project.description}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {project.dueDate && (
            <div className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md ${
              project.dueDate < now ? "bg-destructive/15 text-destructive" : "bg-muted text-muted-foreground"
            }`}>
              <Calendar className="w-3.5 h-3.5" />
              Due {format(new Date(project.dueDate), "MMM d, yyyy")}
            </div>
          )}
          <Button size="sm" onClick={() => setCreateTaskOpen(true)} data-testid="button-add-task">
            <Plus className="w-4 h-4 mr-1.5" /> Add Task
          </Button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="flex items-center gap-3 bg-card border border-border rounded-lg px-4 py-2.5">
        <span className="text-xs text-muted-foreground whitespace-nowrap">{project.completedTaskCount ?? 0} / {project.taskCount ?? 0} done</span>
        <Progress value={pct} className="flex-1 h-1.5" />
        <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">{pct}%</span>
        {(stats?.overdue ?? 0) > 0 && (
          <div className="flex items-center gap-1 text-xs text-destructive whitespace-nowrap">
            <AlertCircle className="w-3.5 h-3.5" />
            {stats!.overdue} overdue
          </div>
        )}
      </div>

      {/* Kanban Board */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-4 gap-4 overflow-hidden min-h-0">
        {COLUMNS.map(({ key, label, color }) => {
          const colTasks = tasks?.filter((t) => t.status === key) ?? [];
          return (
            <div key={key} className="flex flex-col bg-muted/20 rounded-xl border border-border overflow-hidden">
              <div className="flex items-center gap-2 px-3 py-2.5 border-b border-border bg-muted/30">
                <div className={`w-2 h-2 rounded-full ${color}`} />
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
                <span className="ml-auto text-xs font-medium bg-muted rounded-full px-2 py-0.5">{colTasks.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-2">
                {colTasks.map((task) => {
                  const isOverdue = task.dueDate && task.dueDate < now && task.status !== "done";
                  return (
                    <div
                      key={task.id}
                      className="bg-card border border-border rounded-lg p-3 hover:border-primary/50 cursor-pointer transition-all hover:shadow-sm group"
                      onClick={() => setSelectedTaskId(task.id)}
                      data-testid={`task-card-${task.id}`}
                    >
                      <h4 className="text-sm font-medium mb-2 leading-snug group-hover:text-primary transition-colors">{task.title}</h4>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <div className={`w-1.5 h-1.5 rounded-full ${PRIORITY_DOT[task.priority] ?? "bg-slate-400"}`} />
                          <span className={`text-xs capitalize ${PRIORITY_COLORS[task.priority] ?? "text-muted-foreground"}`}>
                            {task.priority}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {isOverdue && <AlertCircle className="w-3.5 h-3.5 text-destructive" />}
                          {task.dueDate && (
                            <span className={`text-xs ${isOverdue ? "text-destructive" : "text-muted-foreground"}`}>
                              {format(new Date(task.dueDate), "MMM d")}
                            </span>
                          )}
                          {task.assigneeName && (
                            <div
                              className="w-5 h-5 rounded-full flex items-center justify-center text-white text-xs font-medium"
                              style={{ backgroundColor: "#6366f1" }}
                              title={task.assigneeName}
                            >
                              {task.assigneeName.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                        </div>
                      </div>
                      {(task.commentCount ?? 0) > 0 && (
                        <div className="mt-1.5 text-xs text-muted-foreground">
                          {task.commentCount} comment{task.commentCount !== 1 ? "s" : ""}
                        </div>
                      )}
                    </div>
                  );
                })}
                {colTasks.length === 0 && (
                  <div className="py-6 text-center text-xs text-muted-foreground">No tasks</div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <TaskDetailDrawer taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} projectId={projectId} />
      <CreateTaskModal open={createTaskOpen} onClose={() => setCreateTaskOpen(false)} defaultProjectId={projectId} />
    </div>
  );
}
