import { useState, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListTasks,
  getListTasksQueryKey,
  useListProjects,
  getListProjectsQueryKey,
  useListMembers,
  getListMembersQueryKey,
  useUpdateTask,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { TaskDetailDrawer } from "@/components/ui/task-detail-drawer";
import { CreateTaskModal } from "@/components/ui/create-task-modal";
import {
  Plus, Filter, X, AlertCircle, Calendar, ClipboardList, Search,
  ArrowUpDown, ArrowUp, ArrowDown,
} from "lucide-react";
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
const PRIORITY_ORDER: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };
const STATUS_ORDER: Record<string, number> = { in_progress: 0, in_review: 1, todo: 2, done: 3 };

type SortKey = "priority" | "status" | "dueDate" | "title" | null;
type SortDir = "asc" | "desc";

export default function Tasks() {
  const queryClient = useQueryClient();
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [filterProject, setFilterProject] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterPriority, setFilterPriority] = useState("all");
  const [filterAssignee, setFilterAssignee] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("priority");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [completingIds, setCompletingIds] = useState<Set<number>>(new Set());

  const params: Record<string, unknown> = {};
  if (filterProject !== "all") params.projectId = Number(filterProject);
  if (filterStatus !== "all") params.status = filterStatus;
  if (filterPriority !== "all") params.priority = filterPriority;
  if (filterAssignee !== "all") params.assigneeId = Number(filterAssignee);

  const { data: allTasks, isLoading } = useListTasks(params as any, {
    query: { queryKey: getListTasksQueryKey(params as any) },
  });
  const { data: projects } = useListProjects({ query: { queryKey: getListProjectsQueryKey() } });
  const { data: members } = useListMembers({ query: { queryKey: getListMembersQueryKey() } });

  const updateTask = useUpdateTask({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      },
    },
  });

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("asc"); }
  };

  const tasks = useMemo(() => {
    let result = allTasks ?? [];
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (t) => t.title.toLowerCase().includes(q) || t.projectName?.toLowerCase().includes(q)
      );
    }
    if (sortKey) {
      result = [...result].sort((a, b) => {
        let cmp = 0;
        if (sortKey === "priority") cmp = (PRIORITY_ORDER[a.priority] ?? 99) - (PRIORITY_ORDER[b.priority] ?? 99);
        else if (sortKey === "status") cmp = (STATUS_ORDER[a.status] ?? 99) - (STATUS_ORDER[b.status] ?? 99);
        else if (sortKey === "dueDate") {
          const ad = a.dueDate ?? "9999";
          const bd = b.dueDate ?? "9999";
          cmp = ad < bd ? -1 : ad > bd ? 1 : 0;
        } else if (sortKey === "title") cmp = a.title.localeCompare(b.title);
        return sortDir === "asc" ? cmp : -cmp;
      });
    }
    return result;
  }, [allTasks, search, sortKey, sortDir]);

  const now = new Date().toISOString().split("T")[0];
  const hasFilters = filterProject !== "all" || filterStatus !== "all" || filterPriority !== "all" || filterAssignee !== "all";

  const clearFilters = () => {
    setFilterProject("all"); setFilterStatus("all"); setFilterPriority("all"); setFilterAssignee("all"); setSearch("");
  };

  const toggleDone = (taskId: number, currentStatus: string) => {
    const newStatus = currentStatus === "done" ? "todo" : "done";
    setCompletingIds((s) => new Set(s).add(taskId));
    updateTask.mutate(
      { id: taskId, data: { status: newStatus as any } },
      { onSettled: () => setCompletingIds((s) => { const n = new Set(s); n.delete(taskId); return n; }) }
    );
  };

  const SortIcon = ({ col }: { col: SortKey }) => {
    if (sortKey !== col) return <ArrowUpDown className="w-3 h-3 opacity-30" />;
    return sortDir === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />;
  };

  const doneCount = tasks.filter((t) => t.status === "done").length;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">All Tasks</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isLoading ? "..." : `${tasks.length} tasks`}
            {doneCount > 0 && ` · ${doneCount} done`}
            {(hasFilters || search) && " (filtered)"}
          </p>
        </div>
        <Button size="sm" onClick={() => setCreateTaskOpen(true)} data-testid="button-new-task">
          <Plus className="w-4 h-4 mr-1.5" /> New Task
        </Button>
      </div>

      {/* Search + Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 pl-8 w-44 text-xs"
            data-testid="input-search-tasks"
          />
        </div>
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <Filter className="w-3.5 h-3.5" />
        </div>
        <Select value={filterProject} onValueChange={setFilterProject}>
          <SelectTrigger className="h-8 w-36 text-xs" data-testid="filter-project">
            <SelectValue placeholder="All Projects" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Projects</SelectItem>
            {projects?.map((p) => (
              <SelectItem key={p.id} value={p.id.toString()}>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                  {p.name}
                </div>
              </SelectItem>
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
        {(hasFilters || search) && (
          <Button variant="ghost" size="sm" className="h-8 px-2 text-xs text-muted-foreground" onClick={clearFilters}>
            <X className="w-3.5 h-3.5 mr-1" /> Clear
          </Button>
        )}
      </div>

      {/* Task Table */}
      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}
        </div>
      ) : tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <ClipboardList className="w-12 h-12 text-muted-foreground mb-3" />
          <h3 className="font-semibold text-lg">No tasks found</h3>
          <p className="text-sm text-muted-foreground mb-4">
            {hasFilters || search ? "Try adjusting your filters or search." : "Create your first task."}
          </p>
          {!hasFilters && !search && (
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
                <th className="w-10 px-3 py-2.5" />
                <th className="text-left px-3 py-2.5">
                  <button
                    className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium uppercase tracking-wide hover:text-foreground"
                    onClick={() => handleSort("title")}
                  >
                    Task <SortIcon col="title" />
                  </button>
                </th>
                <th className="text-left px-3 py-2.5 text-xs text-muted-foreground font-medium uppercase tracking-wide">Project</th>
                <th className="text-left px-3 py-2.5">
                  <button
                    className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium uppercase tracking-wide hover:text-foreground"
                    onClick={() => handleSort("status")}
                  >
                    Status <SortIcon col="status" />
                  </button>
                </th>
                <th className="text-left px-3 py-2.5">
                  <button
                    className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium uppercase tracking-wide hover:text-foreground"
                    onClick={() => handleSort("priority")}
                  >
                    Priority <SortIcon col="priority" />
                  </button>
                </th>
                <th className="text-left px-3 py-2.5 text-xs text-muted-foreground font-medium uppercase tracking-wide">Assignee</th>
                <th className="text-left px-3 py-2.5">
                  <button
                    className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium uppercase tracking-wide hover:text-foreground"
                    onClick={() => handleSort("dueDate")}
                  >
                    Due <SortIcon col="dueDate" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task, i) => {
                const isOverdue = task.dueDate && task.dueDate < now && task.status !== "done";
                const isDone = task.status === "done";
                const isCompleting = completingIds.has(task.id);
                return (
                  <tr
                    key={task.id}
                    className={`border-b border-border transition-colors cursor-pointer group ${
                      isDone ? "opacity-60" : ""
                    } ${i === tasks.length - 1 ? "border-b-0" : ""} hover:bg-muted/20`}
                    data-testid={`task-row-${task.id}`}
                  >
                    {/* Quick-complete checkbox */}
                    <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={isDone}
                        disabled={isCompleting}
                        onCheckedChange={() => toggleDone(task.id, task.status)}
                        className="data-[state=checked]:bg-emerald-500 data-[state=checked]:border-emerald-500"
                        title={isDone ? "Mark as todo" : "Mark as done"}
                      />
                    </td>
                    <td className="px-3 py-3" onClick={() => setSelectedTaskId(task.id)}>
                      <div className="flex items-center gap-2">
                        <span className={`font-medium hover:text-primary transition-colors ${isDone ? "line-through" : ""}`}>
                          {task.title}
                        </span>
                        {isOverdue && <AlertCircle className="w-3.5 h-3.5 text-destructive shrink-0" />}
                        {(task.commentCount ?? 0) > 0 && (
                          <span className="text-xs text-muted-foreground">({task.commentCount})</span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3" onClick={() => setSelectedTaskId(task.id)}>
                      {task.projectName ? (
                        <div className="flex items-center gap-1.5">
                          <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: task.projectColor ?? "#6366f1" }} />
                          <span className="text-muted-foreground text-xs">{task.projectName}</span>
                        </div>
                      ) : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-3 py-3" onClick={() => setSelectedTaskId(task.id)}>
                      <Badge className={`text-xs py-0.5 ${STATUS_STYLES[task.status] ?? ""}`} variant="outline">
                        {task.status.replace("_", " ")}
                      </Badge>
                    </td>
                    <td className="px-3 py-3" onClick={() => setSelectedTaskId(task.id)}>
                      <Badge className={`text-xs py-0.5 ${PRIORITY_STYLES[task.priority] ?? ""}`} variant="outline">
                        {task.priority}
                      </Badge>
                    </td>
                    <td className="px-3 py-3" onClick={() => setSelectedTaskId(task.id)}>
                      {task.assigneeName ? (
                        <div className="flex items-center gap-1.5">
                          <div
                            className="w-5 h-5 rounded-full flex items-center justify-center text-white text-xs font-medium shrink-0"
                            style={{ backgroundColor: "#6366f1" }}
                          >
                            {task.assigneeName.slice(0, 1)}
                          </div>
                          <span className="text-xs text-muted-foreground">{task.assigneeName.split(" ")[0]}</span>
                        </div>
                      ) : <span className="text-muted-foreground text-xs">—</span>}
                    </td>
                    <td className="px-3 py-3" onClick={() => setSelectedTaskId(task.id)}>
                      {task.dueDate ? (
                        <div className={`flex items-center gap-1 text-xs ${isOverdue ? "text-destructive" : "text-muted-foreground"}`}>
                          <Calendar className="w-3 h-3" />
                          {format(new Date(task.dueDate), "MMM d")}
                        </div>
                      ) : <span className="text-muted-foreground text-xs">—</span>}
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
