import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetTask,
  getGetTaskQueryKey,
  useUpdateTask,
  useDeleteTask,
  useListTaskComments,
  getListTaskCommentsQueryKey,
  useCreateComment,
  useDeleteComment,
  getListTasksQueryKey,
  getGetProjectQueryKey,
  getGetDashboardSummaryQueryKey,
  useListMembers,
  getListMembersQueryKey,
  useListLabels,
  getListLabelsQueryKey,
} from "@workspace/api-client-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Calendar, MessageSquare, Tag, Trash2, User, AlertCircle, Clock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

const STATUS_COLORS: Record<string, string> = {
  todo: "bg-slate-500/20 text-slate-300",
  in_progress: "bg-blue-500/20 text-blue-300",
  in_review: "bg-amber-500/20 text-amber-300",
  done: "bg-emerald-500/20 text-emerald-300",
};

const PRIORITY_COLORS: Record<string, string> = {
  low: "bg-slate-500/20 text-slate-400",
  medium: "bg-sky-500/20 text-sky-300",
  high: "bg-orange-500/20 text-orange-300",
  urgent: "bg-red-500/20 text-red-300",
};

function getInitials(name: string) {
  return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
}

function getAvatarColor(name: string) {
  const colors = ["#6366f1","#8b5cf6","#06b6d4","#10b981","#f59e0b","#ef4444","#ec4899"];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
}

interface Props {
  taskId: number | null;
  onClose: () => void;
  projectId?: number;
}

export function TaskDetailDrawer({ taskId, onClose, projectId }: Props) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [commentText, setCommentText] = useState("");

  const { data: task, isLoading } = useGetTask(taskId!, {
    query: { enabled: !!taskId, queryKey: getGetTaskQueryKey(taskId!) },
  });
  const { data: comments, isLoading: commentsLoading } = useListTaskComments(taskId!, {
    query: { enabled: !!taskId, queryKey: getListTaskCommentsQueryKey(taskId!) },
  });
  const { data: members } = useListMembers({ query: { queryKey: getListMembersQueryKey() } });
  const { data: labels } = useListLabels({ query: { queryKey: getListLabelsQueryKey() } });

  const updateTask = useUpdateTask({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetTaskQueryKey(taskId!) });
        queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        if (projectId) queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
      },
    },
  });

  const deleteTask = useDeleteTask({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        if (projectId) queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
        toast({ title: "Task deleted" });
        onClose();
      },
    },
  });

  const createComment = useCreateComment({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTaskCommentsQueryKey(taskId!) });
        queryClient.invalidateQueries({ queryKey: getGetTaskQueryKey(taskId!) });
        setCommentText("");
      },
    },
  });

  const deleteComment = useDeleteComment({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTaskCommentsQueryKey(taskId!) });
      },
    },
  });

  const handleStatusChange = (status: string) => {
    if (!taskId) return;
    updateTask.mutate({ id: taskId, data: { status: status as any } });
  };

  const handlePriorityChange = (priority: string) => {
    if (!taskId) return;
    updateTask.mutate({ id: taskId, data: { priority: priority as any } });
  };

  const handleAssigneeChange = (val: string) => {
    if (!taskId) return;
    updateTask.mutate({ id: taskId, data: { assigneeId: val === "unassigned" ? null : Number(val) } });
  };

  const handleAddComment = () => {
    if (!taskId || !commentText.trim()) return;
    createComment.mutate({ id: taskId, data: { content: commentText.trim() } });
  };

  const isOverdue = task?.dueDate && task.dueDate < new Date().toISOString().split("T")[0] && task.status !== "done";

  return (
    <Sheet open={!!taskId} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto bg-card border-border" data-testid="task-detail-drawer">
        {isLoading || !task ? (
          <div className="space-y-4 mt-4">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          <>
            <SheetHeader className="pr-4">
              <div className="flex items-start justify-between gap-2">
                <SheetTitle className="text-xl leading-snug text-foreground">{task.title}</SheetTitle>
                <Button
                  variant="ghost"
                  size="icon"
                  className="shrink-0 text-muted-foreground hover:text-destructive"
                  onClick={() => deleteTask.mutate({ id: task.id })}
                  data-testid="button-delete-task"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
              {task.projectName && (
                <div className="flex items-center gap-2 mt-1">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: task.projectColor ?? "#6366f1" }} />
                  <span className="text-sm text-muted-foreground">{task.projectName}</span>
                </div>
              )}
            </SheetHeader>

            <div className="mt-6 space-y-5">
              {/* Status & Priority */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Status</label>
                  <Select value={task.status} onValueChange={handleStatusChange}>
                    <SelectTrigger className="h-8 text-sm" data-testid="select-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todo">Todo</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="in_review">In Review</SelectItem>
                      <SelectItem value="done">Done</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Priority</label>
                  <Select value={task.priority} onValueChange={handlePriorityChange}>
                    <SelectTrigger className="h-8 text-sm" data-testid="select-priority">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="urgent">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Assignee */}
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide flex items-center gap-1.5">
                  <User className="w-3 h-3" /> Assignee
                </label>
                <Select
                  value={task.assigneeId?.toString() ?? "unassigned"}
                  onValueChange={handleAssigneeChange}
                >
                  <SelectTrigger className="h-8 text-sm" data-testid="select-assignee">
                    <SelectValue placeholder="Unassigned" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {members?.map((m) => (
                      <SelectItem key={m.id} value={m.id.toString()}>{m.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Due Date */}
              {task.dueDate && (
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide flex items-center gap-1.5">
                    <Calendar className="w-3 h-3" /> Due Date
                  </label>
                  <div className={`flex items-center gap-2 text-sm ${isOverdue ? "text-destructive" : "text-foreground"}`}>
                    {isOverdue && <AlertCircle className="w-3.5 h-3.5" />}
                    {format(new Date(task.dueDate), "MMM d, yyyy")}
                    {isOverdue && <Badge variant="destructive" className="text-xs py-0">Overdue</Badge>}
                  </div>
                </div>
              )}

              {/* Labels */}
              {task.labelIds && task.labelIds.length > 0 && labels && (
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide flex items-center gap-1.5">
                    <Tag className="w-3 h-3" /> Labels
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {task.labelIds.map((labelId) => {
                      const label = labels.find((l) => l.id === labelId);
                      if (!label) return null;
                      return (
                        <span
                          key={labelId}
                          className="px-2 py-0.5 rounded-full text-xs font-medium"
                          style={{ backgroundColor: label.color + "33", color: label.color }}
                        >
                          {label.name}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Description */}
              {task.description && (
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Description</label>
                  <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{task.description}</p>
                </div>
              )}

              <Separator />

              {/* Comments */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <MessageSquare className="w-4 h-4" />
                  Comments ({comments?.length ?? 0})
                </div>

                {commentsLoading ? (
                  <Skeleton className="h-16 w-full" />
                ) : (
                  <div className="space-y-3">
                    {comments?.map((comment) => (
                      <div key={comment.id} className="flex gap-3 group" data-testid={`comment-${comment.id}`}>
                        <Avatar className="h-7 w-7 shrink-0 mt-0.5">
                          <AvatarFallback
                            className="text-xs text-white"
                            style={{ backgroundColor: comment.authorName ? getAvatarColor(comment.authorName) : "#6366f1" }}
                          >
                            {comment.authorName ? getInitials(comment.authorName) : "?"}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs font-medium">{comment.authorName ?? "Anonymous"}</span>
                            <span className="text-xs text-muted-foreground">
                              {format(new Date(comment.createdAt), "MMM d, h:mm a")}
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground">{comment.content}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 opacity-0 group-hover:opacity-100 shrink-0 text-muted-foreground hover:text-destructive"
                          onClick={() => deleteComment.mutate({ id: comment.id })}
                          data-testid={`button-delete-comment-${comment.id}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2 pt-1">
                  <Textarea
                    placeholder="Add a comment..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    className="resize-none text-sm min-h-[72px]"
                    data-testid="input-comment"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) handleAddComment();
                    }}
                  />
                  <Button
                    size="sm"
                    onClick={handleAddComment}
                    disabled={!commentText.trim() || createComment.isPending}
                    data-testid="button-add-comment"
                  >
                    {createComment.isPending ? "Posting..." : "Post comment"}
                  </Button>
                </div>
              </div>

              {/* Meta */}
              <div className="pt-2 border-t border-border">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock className="w-3 h-3" />
                  Created {format(new Date(task.createdAt), "MMM d, yyyy")}
                </div>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
