import { useState, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetProject,
  getGetProjectQueryKey,
  useListTasks,
  getListTasksQueryKey,
  useUpdateTask,
  useCreateTask,
  useGetProjectStats,
  getGetProjectStatsQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { useParams } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { TaskDetailDrawer } from "@/components/ui/task-detail-drawer";
import { CreateTaskModal } from "@/components/ui/create-task-modal";
import { Plus, ArrowLeft, Calendar, AlertCircle, CheckCircle2, MessageSquare } from "lucide-react";
import { Link } from "wouter";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

const COLUMNS = [
  { key: "todo", label: "Todo", color: "bg-slate-500", dot: "#64748b" },
  { key: "in_progress", label: "In Progress", color: "bg-blue-500", dot: "#3b82f6" },
  { key: "in_review", label: "In Review", color: "bg-amber-500", dot: "#f59e0b" },
  { key: "done", label: "Done", color: "bg-emerald-500", dot: "#10b981" },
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

function getAvatarColor(name: string) {
  const colors = ["#6366f1","#8b5cf6","#06b6d4","#10b981","#f59e0b","#ef4444","#ec4899"];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
}

export default function ProjectDetail() {
  const params = useParams();
  const projectId = Number(params.id);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [createTaskDefaultStatus, setCreateTaskDefaultStatus] = useState("todo");
  const [inlineAddCol, setInlineAddCol] = useState<string | null>(null);
  const [inlineTitle, setInlineTitle] = useState("");
  const inlineRef = useRef<HTMLInputElement>(null);

  const invalidateProject = () => {
    queryClient.invalidateQueries({ queryKey: getListTasksQueryKey({ projectId }) });
    queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
    queryClient.invalidateQueries({ queryKey: getGetProjectStatsQueryKey(projectId) });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  };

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

  const updateTask = useUpdateTask({ mutation: { onSuccess: invalidateProject } });

  const createTask = useCreateTask({
    mutation: {
      onSuccess: () => {
        invalidateProject();
        setInlineAddCol(null);
        setInlineTitle("");
      },
      onError: () => toast({ title: "Failed to create task", variant: "destructive" }),
    },
  });

  const handleOpenAddTask = (status: string) => {
    setCreateTaskDefaultStatus(status);
    setCreateTaskOpen(true);
  };

  const handleInlineAdd = (status: string) => {
    if (!inlineTitle.trim()) { setInlineAddCol(null); return; }
    createTask.mutate({
      data: { title: inlineTitle.trim(), projectId, status: status as any, priority: "medium" },
    });
  };

  const handleMarkDone = (taskId: number, currentStatus: string) => {
    const newStatus = currentStatus === "done" ? "todo" : "done";
    updateTask.mutate({ id: taskId, data: { status: newStatus as any } });
  };

  const now = new Date().toISOString().split("T")[0];

  if (projectLoading || tasksLoading) {
    return (
      <div className="p-6 h-full flex flex-col gap-6">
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
    <div className="p-6 h-full flex flex-col gap-4">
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
            <Badge
              className={`text-xs py-0.5 px-2 ${
                project.status === "active" ? "bg-emerald-500/15 text-emerald-400" :
                project.status === "on_hold" ? "bg-amber-500/15 text-amber-400" :
                "bg-slate-500/15 text-slate-400"
              }`}
              variant="outline"
            >
              {project.status.replace("_", " ")}
            </Badge>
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
          <Button size="sm" onClick={() => handleOpenAddTask("todo")} data-testid="button-add-task">
            <Plus className="w-4 h-4 mr-1.5" /> Add Task
          </Button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="flex items-center gap-3 bg-card border border-border rounded-lg px-4 py-2">
        <span className="text-xs text-muted-foreground whitespace-nowrap">{project.completedTaskCount ?? 0} / {project.taskCount ?? 0} done</span>
        <Progress value={pct} className="flex-1 h-1.5" />
        <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">{pct}%</span>
        {(stats?.overdue ?? 0) > 0 && (
          <div className="flex items-center gap-1 text-xs text-destructive whitespace-nowrap">
            <AlertCircle className="w-3.5 h-3.5" />
            {stats!.overdue} overdue
          </div>
        )}
        {COLUMNS.map(({ key, label, dot }) => {
          const count = tasks?.filter((t) => t.status === key).length ?? 0;
          return (
            <div key={key} className="hidden md:flex items-center gap-1 text-xs text-muted-foreground whitespace-nowrap">
              <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: dot }} />
              {count}
            </div>
          );
        })}
      </div>

      {/* Kanban Board */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-4 gap-4 overflow-hidden min-h-0">
        {COLUMNS.map(({ key, label, color, dot }) => {
          const colTasks = tasks?.filter((t) => t.status === key) ?? [];
          const isAddingHere = inlineAddCol === key;
          return (
            <div key={key} className="flex flex-col bg-muted/20 rounded-xl border border-border overflow-hidden">
              {/* Column header */}
              <div className="flex items-center gap-2 px-3 py-2.5 border-b border-border bg-muted/30">
                <div className={`w-2 h-2 rounded-full ${color}`} />
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex-1">{label}</span>
                <span className="text-xs font-medium bg-muted rounded-full px-2 py-0.5">{colTasks.length}</span>
                <button
                  className="w-5 h-5 flex items-center justify-center rounded hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors"
                  onClick={() => { setInlineAddCol(key); setInlineTitle(""); setTimeout(() => inlineRef.current?.focus(), 50); }}
                  title={`Add task to ${label}`}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Task cards */}
              <div className="flex-1 overflow-y-auto p-2 space-y-2">
                {colTasks.map((task) => {
                  const isOverdue = task.dueDate && task.dueDate < now && task.status !== "done";
                  return (
                    <div
                      key={task.id}
                      className="bg-card border border-border rounded-lg p-3 hover:border-primary/40 cursor-pointer transition-all hover:shadow-sm group relative"
                      onClick={() => setSelectedTaskId(task.id)}
                      data-testid={`task-card-${task.id}`}
                    >
                      {/* Quick done button */}
                      <button
                        className={`absolute top-2.5 right-2.5 w-5 h-5 rounded-full border flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all ${
                          task.status === "done"
                            ? "border-emerald-500 bg-emerald-500/20 text-emerald-400"
                            : "border-border hover:border-emerald-500 hover:bg-emerald-500/10 hover:text-emerald-400 text-muted-foreground"
                        }`}
                        onClick={(e) => { e.stopPropagation(); handleMarkDone(task.id, task.status); }}
                        title={task.status === "done" ? "Mark as todo" : "Mark as done"}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                      </button>

                      <h4 className="text-sm font-medium mb-2 leading-snug pr-6 group-hover:text-primary transition-colors">
                        {task.title}
                      </h4>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <div className={`w-1.5 h-1.5 rounded-full ${PRIORITY_DOT[task.priority] ?? "bg-slate-400"}`} />
                          <span className={`text-xs capitalize ${PRIORITY_COLORS[task.priority] ?? "text-muted-foreground"}`}>
                            {task.priority}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {isOverdue && <AlertCircle className="w-3.5 h-3.5 text-destructive shrink-0" />}
                          {task.dueDate && (
                            <span className={`text-xs ${isOverdue ? "text-destructive" : "text-muted-foreground"}`}>
                              {format(new Date(task.dueDate), "MMM d")}
                            </span>
                          )}
                          {(task.commentCount ?? 0) > 0 && (
                            <div className="flex items-center gap-0.5 text-xs text-muted-foreground">
                              <MessageSquare className="w-3 h-3" />
                              {task.commentCount}
                            </div>
                          )}
                          {task.assigneeName && (
                            <div
                              className="w-5 h-5 rounded-full flex items-center justify-center text-white text-xs font-medium"
                              style={{ backgroundColor: getAvatarColor(task.assigneeName) }}
                              title={task.assigneeName}
                            >
                              {task.assigneeName.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Inline add-task form */}
                {isAddingHere ? (
                  <div className="bg-card border border-primary/40 rounded-lg p-2 space-y-2">
                    <Input
                      ref={inlineRef}
                      value={inlineTitle}
                      onChange={(e) => setInlineTitle(e.target.value)}
                      placeholder="Task title..."
                      className="h-7 text-sm border-0 bg-transparent px-1 focus-visible:ring-0"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleInlineAdd(key);
                        if (e.key === "Escape") { setInlineAddCol(null); setInlineTitle(""); }
                      }}
                    />
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        className="h-6 text-xs px-2"
                        onClick={() => handleInlineAdd(key)}
                        disabled={!inlineTitle.trim() || createTask.isPending}
                      >
                        Add
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-xs px-2"
                        onClick={() => { setInlineAddCol(null); setInlineTitle(""); }}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-xs px-2 ml-auto text-muted-foreground"
                        onClick={() => { setInlineAddCol(null); handleOpenAddTask(key); }}
                      >
                        More options
                      </Button>
                    </div>
                  </div>
                ) : (
                  colTasks.length === 0 && (
                    <div
                      className="py-4 text-center text-xs text-muted-foreground cursor-pointer hover:text-foreground transition-colors"
                      onClick={() => { setInlineAddCol(key); setInlineTitle(""); setTimeout(() => inlineRef.current?.focus(), 50); }}
                    >
                      + Add task
                    </div>
                  )
                )}
              </div>
            </div>
          );
        })}
      </div>

      <TaskDetailDrawer taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} projectId={projectId} />
      <CreateTaskModal
        open={createTaskOpen}
        onClose={() => setCreateTaskOpen(false)}
        defaultProjectId={projectId}
        defaultStatus={createTaskDefaultStatus}
      />
    </div>
  );
}
