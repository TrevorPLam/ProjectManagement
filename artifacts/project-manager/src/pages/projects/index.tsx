import { useState } from "react";
import { useListProjects, getListProjectsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "wouter";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CreateProjectModal } from "@/components/ui/create-project-modal";
import { Plus, FolderOpen } from "lucide-react";

const STATUS_STYLES: Record<string, string> = {
  active: "bg-emerald-500/15 text-emerald-400",
  on_hold: "bg-amber-500/15 text-amber-400",
  completed: "bg-blue-500/15 text-blue-400",
  archived: "bg-slate-500/15 text-slate-400",
};

export default function Projects() {
  const [createOpen, setCreateOpen] = useState(false);
  const { data: projects, isLoading } = useListProjects({
    query: { queryKey: getListProjectsQueryKey() },
  });

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{projects?.length ?? 0} projects total</p>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)} data-testid="button-new-project">
          <Plus className="w-4 h-4 mr-1.5" /> New Project
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-44 rounded-xl" />)}
        </div>
      ) : projects?.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <FolderOpen className="w-12 h-12 text-muted-foreground mb-3" />
          <h3 className="font-semibold text-lg">No projects yet</h3>
          <p className="text-sm text-muted-foreground mb-4">Create your first project to get started.</p>
          <Button onClick={() => setCreateOpen(true)} data-testid="button-new-project-empty">
            <Plus className="w-4 h-4 mr-1.5" /> New Project
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {projects?.map((project) => {
            const pct = project.taskCount ? Math.round(((project.completedTaskCount ?? 0) / project.taskCount) * 100) : 0;
            return (
              <Link key={project.id} href={`/projects/${project.id}`}>
                <Card className="hover:border-primary/50 transition-all hover:shadow-md cursor-pointer h-full flex flex-col group" data-testid={`card-project-${project.id}`}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: project.color }} />
                        <CardTitle className="text-base group-hover:text-primary transition-colors">{project.name}</CardTitle>
                      </div>
                      <Badge className={`text-xs py-0.5 px-2 ${STATUS_STYLES[project.status] ?? ""}`} variant="outline">
                        {project.status.replace("_", " ")}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="flex-1 flex flex-col justify-between gap-3">
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {project.description ?? "No description provided."}
                    </p>
                    <div className="space-y-1.5 mt-auto">
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>{project.completedTaskCount ?? 0} / {project.taskCount ?? 0} tasks</span>
                        <span className="font-medium">{pct}%</span>
                      </div>
                      <Progress value={pct} className="h-1.5" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      <CreateProjectModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
