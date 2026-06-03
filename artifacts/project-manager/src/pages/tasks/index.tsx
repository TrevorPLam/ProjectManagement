import { useState } from "react";
import {
  useListTasks,
  getListTasksQueryKey,
  useListProjects,
  getListProjectsQueryKey,
  useListMembers,
  getListMembersQueryKey,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TaskDetailDrawer } from "@/components/ui/task-detail-drawer";
import { CreateTaskModal } from "@/components/ui/create-task-modal";
import { Plus, Filter, X, AlertCircle, Calendar, ClipboardList } from "lucide-react";
import { format } from "date-fns";

const STATUS_STYLES: Record<string, string> = {
  todo: "bg-slate-500/15 text-slate-300",
  in_progress: "bg-blue-500/15 text-blue-300",
  in_review: "bg-amber-500/15 text-amber-300",
  done: "bg-emerald-500/15 text-emerald-300",
};

const PRIORITY_STYLES: Record<string, string> = {
  low: "bg-slate-500/15 text-slate-400",
  medium: "bg-sky-500/15 text-sky-300",
  high: "bg-orange-500/15 text-orange-300",
  urgent: "bg-red-500/15 text-red-300",
};

export default function Tasks() {
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [filterProject, setFilterProject] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterPriority, setFilterPriority] = useState<string>("all");
  const [filterAssignee, setFilterAssignee] = useState<string>("all");

  const params: Record<string, unknown> = {};
  if (filterProject !== "all") params.projectId = Number(filterProject);
  if (filterStatus !== "all") params.status = filterStatus;
  if (filterPriority !== "all") params.priority = filterPriority;
  if (filterAssignee !== "all") params.assigneeId = Number(filterAssignee);

  const { data: tasks, isLoading } = useListTasks(params as any, {
    query: { queryKey: getListTasksQueryKey(params as any) },
  });
  const { data: projects } = useListProjects({ query: { queryKey: getListProjectsQueryKey() } });
  const { data: members } = useListMembers({ query: { queryKey: getListMembersQueryKey() } });

  const now = new Date().toISOString().split("T")[0];
  const hasFilters = filterProject !== "all" || filterStatus !== "all" || filterPriority !== "all" || filterAssignee !== "all";

  const clearFilters = () => {
    setFilterProject("all");
    setFilterStatus("all");
    setFilterPriority("all");
    setFilterAssignee("all");
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">All Tasks</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isLoading ? "..." : `${tasks?.length ?? 0} tasks`}
            {hasFilters && " (filtered)"}
          </p>
        </div>
        <Button size="sm" onClick={() => setCreateTaskOpen(true)} data-testid="button-new-task">
          <Plus className="w-4 h-4 mr-1.5" /> New Task
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <Filter className="w-3.5 h-3.5 text-muted-foreground" />
        <Select value={filterProject} onValueChange={setFilterProject}>
          <SelectTrigger className="h-8 w-36 text-xs" data-testid="filter-project">
            <SelectValue placeholder="All Projects" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Projects</SelectItem>
            {projects?.map((p) => (
              <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="h-8 w-32 text-xs" data-testid="filter-status">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="todo">Todo</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="in_review">In Review</SelectItem>
            <SelectItem value="done">Done</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterPriority} onValueChange={setFilterPriority}>
          <SelectTrigger className="h-8 w-32 text-xs" data-testid="filter-priority">
            <SelectValue placeholder="All Priority" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Priority</SelectItem>
            <SelectItem value="low">Low</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="urgent">Urgent</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterAssignee} onValueChange={setFilterAssignee}>
          <SelectTrigger className="h-8 w-36 text-xs" data-testid="filter-assignee">
            <SelectValue placeholder="All Assignees" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Assignees</SelectItem>
            {members?.map((m) => (
              <SelectItem key={m.id} value={m.id.toString()}>{m.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {hasFilters && (
          <Button variant="ghost" size="sm" className="h-8 px-2 text-xs text-muted-foreground" onClick={clearFilters} data-testid="button-clear-filters">
            <X className="w-3.5 h-3.5 mr-1" /> Clear
          </Button>
        )}
      </div>

      {/* Task Table */}
      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
        </div>
      ) : !tasks || tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <ClipboardList className="w-12 h-12 text-muted-foreground mb-3" />
          <h3 className="font-semibold text-lg">No tasks found</h3>
          <p className="text-sm text-muted-foreground mb-4">
            {hasFilters ? "Try adjusting your filters." : "Create your first task to get started."}
          </p>
          {!hasFilters && (
            <Button size="sm" onClick={() => setCreateTaskOpen(true)}>
              <Plus className="w-4 h-4 mr-1.5" /> New Task
            </Button>
          )}
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium uppercase tracking-wide">Task</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium uppercase tracking-wide">Project</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium uppercase tracking-wide">Status</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium uppercase tracking-wide">Priority</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium uppercase tracking-wide">Assignee</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium uppercase tracking-wide">Due</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task, i) => {
                const isOverdue = task.dueDate && task.dueDate < now && task.status !== "done";
                return (
                  <tr
                    key={task.id}
                    className={`border-b border-border hover:bg-muted/20 transition-colors cursor-pointer ${
                      i === tasks.length - 1 ? "border-b-0" : ""
                    }`}
                    onClick={() => setSelectedTaskId(task.id)}
                    data-testid={`task-row-${task.id}`}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-medium hover:text-primary transition-colors">{task.title}</span>
                        {isOverdue && <AlertCircle className="w-3.5 h-3.5 text-destructive shrink-0" />}
                        {(task.commentCount ?? 0) > 0 && (
                          <span className="text-xs text-muted-foreground">({task.commentCount})</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {task.projectName ? (
                        <div className="flex items-center gap-1.5">
                          <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: task.projectColor ?? "#6366f1" }} />
                          <span className="text-muted-foreground text-xs">{task.projectName}</span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={`text-xs py-0.5 ${STATUS_STYLES[task.status] ?? ""}`} variant="outline">
                        {task.status.replace("_", " ")}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={`text-xs py-0.5 ${PRIORITY_STYLES[task.priority] ?? ""}`} variant="outline">
                        {task.priority}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      {task.assigneeName ? (
                        <div className="flex items-center gap-1.5">
                          <div
                            className="w-5 h-5 rounded-full flex items-center justify-center text-white text-xs font-medium"
                            style={{ backgroundColor: "#6366f1" }}
                          >
                            {task.assigneeName.slice(0, 1)}
                          </div>
                          <span className="text-xs text-muted-foreground">{task.assigneeName.split(" ")[0]}</span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {task.dueDate ? (
                        <div className={`flex items-center gap-1 text-xs ${isOverdue ? "text-destructive" : "text-muted-foreground"}`}>
                          <Calendar className="w-3 h-3" />
                          {format(new Date(task.dueDate), "MMM d")}
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <TaskDetailDrawer taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} />
      <CreateTaskModal open={createTaskOpen} onClose={() => setCreateTaskOpen(false)} />
    </div>
  );
}
