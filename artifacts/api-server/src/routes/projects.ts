import { Router } from "express";
import { db } from "@workspace/db";
import { projectsTable, tasksTable, activityTable } from "@workspace/db";
import { eq, sql, count } from "drizzle-orm";
import {
  CreateProjectBody,
  UpdateProjectBody,
  GetProjectParams,
  UpdateProjectParams,
  DeleteProjectParams,
  GetProjectStatsParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/projects", async (req, res) => {
  try {
    const projects = await db.select().from(projectsTable).orderBy(projectsTable.createdAt);

    const taskCounts = await db
      .select({
        projectId: tasksTable.projectId,
        total: count(),
        done: sql<number>`cast(sum(case when ${tasksTable.status} = 'done' then 1 else 0 end) as int)`,
      })
      .from(tasksTable)
      .groupBy(tasksTable.projectId);

    const countMap = new Map(taskCounts.map((t) => [t.projectId, t]));

    const result = projects.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      status: p.status,
      color: p.color,
      dueDate: p.dueDate,
      createdAt: p.createdAt.toISOString(),
      taskCount: countMap.get(p.id)?.total ?? 0,
      completedTaskCount: countMap.get(p.id)?.done ?? 0,
    }));

    res.json(result);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/projects", async (req, res) => {
  const parse = CreateProjectBody.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.message });
  const data = parse.data;
  try {
    const [project] = await db
      .insert(projectsTable)
      .values({
        name: data.name,
        description: data.description,
        status: data.status ?? "active",
        color: data.color,
        dueDate: data.dueDate,
      })
      .returning();

    await db.insert(activityTable).values({
      type: "project_created",
      description: `Project "${project.name}" was created`,
      entityId: project.id,
      entityName: project.name,
      projectId: project.id,
      projectName: project.name,
    });

    res.status(201).json({
      id: project.id,
      name: project.name,
      description: project.description,
      status: project.status,
      color: project.color,
      dueDate: project.dueDate,
      createdAt: project.createdAt.toISOString(),
      taskCount: 0,
      completedTaskCount: 0,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/projects/:id", async (req, res) => {
  const parse = GetProjectParams.safeParse({ id: Number(req.params.id) });
  if (!parse.success) return res.status(400).json({ error: "Invalid id" });
  try {
    const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, parse.data.id));
    if (!project) return res.status(404).json({ error: "Project not found" });

    const [counts] = await db
      .select({
        total: count(),
        done: sql<number>`cast(sum(case when ${tasksTable.status} = 'done' then 1 else 0 end) as int)`,
      })
      .from(tasksTable)
      .where(eq(tasksTable.projectId, project.id));

    res.json({
      id: project.id,
      name: project.name,
      description: project.description,
      status: project.status,
      color: project.color,
      dueDate: project.dueDate,
      createdAt: project.createdAt.toISOString(),
      taskCount: counts?.total ?? 0,
      completedTaskCount: counts?.done ?? 0,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/projects/:id", async (req, res) => {
  const paramParse = UpdateProjectParams.safeParse({ id: Number(req.params.id) });
  if (!paramParse.success) return res.status(400).json({ error: "Invalid id" });
  const bodyParse = UpdateProjectBody.safeParse(req.body);
  if (!bodyParse.success) return res.status(400).json({ error: bodyParse.error.message });
  try {
    const [project] = await db
      .update(projectsTable)
      .set({ ...bodyParse.data, updatedAt: new Date() })
      .where(eq(projectsTable.id, paramParse.data.id))
      .returning();
    if (!project) return res.status(404).json({ error: "Project not found" });

    const [counts] = await db
      .select({
        total: count(),
        done: sql<number>`cast(sum(case when ${tasksTable.status} = 'done' then 1 else 0 end) as int)`,
      })
      .from(tasksTable)
      .where(eq(tasksTable.projectId, project.id));

    res.json({
      id: project.id,
      name: project.name,
      description: project.description,
      status: project.status,
      color: project.color,
      dueDate: project.dueDate,
      createdAt: project.createdAt.toISOString(),
      taskCount: counts?.total ?? 0,
      completedTaskCount: counts?.done ?? 0,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/projects/:id", async (req, res) => {
  const parse = DeleteProjectParams.safeParse({ id: Number(req.params.id) });
  if (!parse.success) return res.status(400).json({ error: "Invalid id" });
  try {
    const [deleted] = await db.delete(projectsTable).where(eq(projectsTable.id, parse.data.id)).returning();
    if (!deleted) return res.status(404).json({ error: "Project not found" });
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/projects/:id/stats", async (req, res) => {
  const parse = GetProjectStatsParams.safeParse({ id: Number(req.params.id) });
  if (!parse.success) return res.status(400).json({ error: "Invalid id" });
  try {
    const tasks = await db.select().from(tasksTable).where(eq(tasksTable.projectId, parse.data.id));

    const now = new Date().toISOString().split("T")[0];
    const stats = {
      total: tasks.length,
      todo: tasks.filter((t) => t.status === "todo").length,
      in_progress: tasks.filter((t) => t.status === "in_progress").length,
      in_review: tasks.filter((t) => t.status === "in_review").length,
      done: tasks.filter((t) => t.status === "done").length,
      overdue: tasks.filter((t) => t.dueDate && t.dueDate < now && t.status !== "done").length,
      byPriority: {
        low: tasks.filter((t) => t.priority === "low").length,
        medium: tasks.filter((t) => t.priority === "medium").length,
        high: tasks.filter((t) => t.priority === "high").length,
        urgent: tasks.filter((t) => t.priority === "urgent").length,
      },
    };

    res.json(stats);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
