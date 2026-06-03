import { useState } from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { Shell } from "@/components/layout/shell";
import Dashboard from "@/pages/dashboard";
import Projects from "@/pages/projects";
import ProjectDetail from "@/pages/projects/[id]";
import Tasks from "@/pages/tasks";
import Members from "@/pages/members";
import Settings from "@/pages/settings";
import { CreateTaskModal } from "@/components/ui/create-task-modal";
import { useKeyboardShortcut } from "@/hooks/use-keyboard-shortcut";

const queryClient = new QueryClient();

function Router() {
  const [globalNewTask, setGlobalNewTask] = useState(false);
  useKeyboardShortcut("n", () => setGlobalNewTask(true));

  return (
    <Shell>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/projects" component={Projects} />
        <Route path="/projects/:id" component={ProjectDetail} />
        <Route path="/tasks" component={Tasks} />
        <Route path="/members" component={Members} />
        <Route path="/settings" component={Settings} />
        <Route component={NotFound} />
      </Switch>
      <CreateTaskModal open={globalNewTask} onClose={() => setGlobalNewTask(false)} />
    </Shell>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
