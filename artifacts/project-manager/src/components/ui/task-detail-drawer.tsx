import { useState, useEffect, useRef } from "react";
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
import { Sheet, SheetContent, SheetHeader } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import {
  MessageSquare, Tag, Trash2, User, AlertCircle, Clock, Copy, Check,
  Calendar, Pencil, X,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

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
  const [copied, setCopied] = useState(false);

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState("");
  const [editingDesc, setEditingDesc] = useState(false);
  const [descValue, setDescValue] = useState("");
  const [editingDue, setEditingDue] = useState(false);
  const [dueValue, setDueValue] = useState("");
  const titleInputRef = useRef<HTMLInputElement>(null);

  const { data: task, isLoading } = useGetTask(taskId!, {
    query: { enabled: !!taskId, queryKey: getGetTaskQueryKey(taskId!) },
  });
  const { data: comments, isLoading: commentsLoading } = useListTaskComments(taskId!, {
    query: { enabled: !!taskId, queryKey: getListTaskCommentsQueryKey(taskId!) },
  });
  const { data: members } = useListMembers({ query: { queryKey: getListMembersQueryKey() } });
  const { data: labels } = useListLabels({ query: { queryKey: getListLabelsQueryKey() } });

  useEffect(() => {
    if (task) {
      setTitleValue(task.title);
      setDescValue(task.description ?? "");
      setDueValue(task.dueDate ?? "");
      setEditingTitle(false);
      setEditingDesc(false);
      setEditingDue(false);
    }
  }, [task?.id]);

  useEffect(() => {
    if (editingTitle && titleInputRef.current) titleInputRef.current.focus();
  }, [editingTitle]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getGetTaskQueryKey(taskId!) });
    queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    if (projectId) queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
  };

  const updateTask = useUpdateTask({ mutation: { onSuccess: invalidate } });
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
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListTaskCommentsQueryKey(taskId!) }),
    },
  });

  const patch = (data: Record<string, unknown>) => {
    if (!taskId) return;
    updateTask.mutate({ id: taskId, data: data as any });
  };

  const commitTitle = () => {
    if (titleValue.trim() && titleValue !== task?.title) patch({ title: titleValue.trim() });
    setEditingTitle(false);
  };
  const commitDesc = () => {
    if (descValue !== (task?.description ?? "")) patch({ description: descValue });
    setEditingDesc(false);
  };
  const commitDue = (val: string) => {
    const newVal = val || null;
    if (newVal !== (task?.dueDate ?? null)) patch({ dueDate: newVal });
    setEditingDue(false);
    setDueValue(val);
  };

  const toggleLabel = (labelId: number) => {
    if (!task) return;
    const current = task.labelIds ?? [];
    const next = current.includes(labelId) ? current.filter((id) => id !== labelId) : [...current, labelId];
    patch({ labelIds: next });
  };

  const copyId = () => {
    navigator.clipboard.writeText(`TASK-${taskId}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
            {/* Header: title + actions */}
            <div className="flex items-start gap-2 pr-8 pt-1">
              <div className="flex-1 min-w-0">
                {editingTitle ? (
                  <Input
                    ref={titleInputRef}
                    value={titleValue}
                    onChange={(e) => setTitleValue(e.target.value)}
                    onBlur={commitTitle}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitTitle();
                      if (e.key === "Escape") { setTitleValue(task.title); setEditingTitle(false); }
                    }}
                    className="text-lg font-semibold h-auto py-1 border-primary"
                  />
                ) : (
                  <h2
                    className="text-lg font-semibold leading-snug cursor-text hover:text-primary transition-colors group flex items-center gap-1.5"
                    onClick={() => setEditingTitle(true)}
                    title="Click to edit"
                  >
                    {task.title}
                    <Pencil className="w-3 h-3 opacity-0 group-hover:opacity-40 shrink-0" />
                  </h2>
                )}
                {task.projectName && (
                  <div className="flex items-center gap-2 mt-1">
                    <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: task.projectColor ?? "#6366f1" }} />
                    <span className="text-xs text-muted-foreground">{task.projectName}</span>
                    <span className="text-xs text-muted-foreground">·</span>
                    <button
                      className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
                      onClick={copyId}
                    >
                      {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      TASK-{taskId}
                    </button>
                  </div>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 text-muted-foreground hover:text-destructive mt-0.5"
                onClick={() => deleteTask.mutate({ id: task.id })}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>

            <div className="mt-5 space-y-4">
              {/* Status & Priority */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Status</label>
                  <Select value={task.status} onValueChange={(v) => patch({ status: v })}>
                    <SelectTrigger className="h-8 text-sm">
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
                  <Select value={task.priority} onValueChange={(v) => patch({ priority: v })}>
                    <SelectTrigger className="h-8 text-sm">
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
                  onValueChange={(v) => patch({ assigneeId: v === "unassigned" ? null : Number(v) })}
                >
                  <SelectTrigger className="h-8 text-sm">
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

              {/* Due Date — editable */}
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide flex items-center gap-1.5">
                  <Calendar className="w-3 h-3" /> Due Date
                </label>
                {editingDue ? (
                  <div className="flex items-center gap-2">
                    <Input
                      type="date"
                      value={dueValue}
                      onChange={(e) => setDueValue(e.target.value)}
                      onBlur={() => commitDue(dueValue)}
                      autoFocus
                      className="h-8 text-sm"
                    />
                    <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => commitDue("")} title="Clear">
                      <X className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ) : (
                  <button
                    className={`flex items-center gap-1.5 text-sm rounded px-2 py-1 hover:bg-muted/40 transition-colors w-full text-left ${isOverdue ? "text-destructive" : dueValue ? "text-foreground" : "text-muted-foreground"}`}
                    onClick={() => setEditingDue(true)}
                  >
                    {isOverdue && <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
                    {dueValue ? format(new Date(dueValue), "MMM d, yyyy") : "No due date"}
                    <Pencil className="w-3 h-3 ml-auto opacity-30" />
                  </button>
                )}
              </div>

              {/* Labels */}
              {labels && labels.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide flex items-center gap-1.5">
                    <Tag className="w-3 h-3" /> Labels
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {labels.map((label) => {
                      const active = (task.labelIds ?? []).includes(label.id);
                      return (
                        <button
                          key={label.id}
                          onClick={() => toggleLabel(label.id)}
                          className={`px-2 py-0.5 rounded-full text-xs font-medium border transition-all ${
                            active ? "border-transparent" : "border-border opacity-40 hover:opacity-70"
                          }`}
                          style={active ? { backgroundColor: label.color + "33", color: label.color, borderColor: label.color + "66" } : {}}
                          title={active ? "Remove label" : "Add label"}
                        >
                          {label.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Description — editable */}
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Description</label>
                {editingDesc ? (
                  <div className="space-y-2">
                    <Textarea
                      value={descValue}
                      onChange={(e) => setDescValue(e.target.value)}
                      autoFocus
                      className="resize-none text-sm min-h-[80px]"
                      placeholder="Add a description..."
                      onKeyDown={(e) => { if (e.key === "Escape") { setDescValue(task.description ?? ""); setEditingDesc(false); } }}
                    />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={commitDesc} className="h-7 text-xs">Save</Button>
                      <Button size="sm" variant="ghost" onClick={() => { setDescValue(task.description ?? ""); setEditingDesc(false); }} className="h-7 text-xs">Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <div
                    className="text-sm text-muted-foreground rounded px-2 py-1.5 hover:bg-muted/40 cursor-text transition-colors min-h-[36px] group flex items-start gap-2"
                    onClick={() => setEditingDesc(true)}
                  >
                    <span className="flex-1 whitespace-pre-wrap">{task.description || "Add a description..."}</span>
                    <Pencil className="w-3 h-3 mt-0.5 opacity-0 group-hover:opacity-30 shrink-0" />
                  </div>
                )}
              </div>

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
                      <div key={comment.id} className="flex gap-3 group">
                        <Avatar className="h-7 w-7 shrink-0 mt-0.5">
                          <AvatarFallback
                            className="text-xs text-white"
                            style={{ backgroundColor: comment.authorName ? getAvatarColor(comment.authorName) : "#6366f1" }}
                          >
                            {comment.authorName ? getInitials(comment.authorName) : "?"}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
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
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="space-y-2 pt-1">
                  <Textarea
                    placeholder="Add a comment... (Ctrl+Enter to post)"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    className="resize-none text-sm min-h-[64px]"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                        if (commentText.trim()) createComment.mutate({ id: taskId!, data: { content: commentText.trim() } });
                      }
                    }}
                  />
                  <Button
                    size="sm"
                    onClick={() => {
                      if (commentText.trim()) createComment.mutate({ id: taskId!, data: { content: commentText.trim() } });
                    }}
                    disabled={!commentText.trim() || createComment.isPending}
                  >
                    {createComment.isPending ? "Posting..." : "Post"}
                  </Button>
                </div>
              </div>

              <div className="pt-2 border-t border-border">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock className="w-3 h-3" />
                  Created {format(new Date(task.createdAt), "MMM d, yyyy")}
                  {task.updatedAt && task.updatedAt !== task.createdAt && (
                    <span className="ml-2">· Updated {format(new Date(task.updatedAt), "MMM d")}</span>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
