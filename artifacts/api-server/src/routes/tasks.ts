import { Router } from "express";
import { db } from "@workspace/db";
import {
  tasksTable,
  projectsTable,
  membersTable,
  taskLabelsTable,
  commentsTable,
  activityTable,
} from "@workspace/db";
import { eq, and, inArray, count, sql } from "drizzle-orm";
import {
  ListTasksQueryParams,
  CreateTaskBody,
  GetTaskParams,
  UpdateTaskParams,
  UpdateTaskBody,
  DeleteTaskParams,
} from "@workspace/api-zod";

const router = Router();

async function enrichTask(task: typeof tasksTable.$inferSelect) {
  const [project] = task.projectId
    ? await db.select().from(projectsTable).where(eq(projectsTable.id, task.projectId))
    : [];
  const [assignee] = task.assigneeId
    ? await db.select().from(membersTable).where(eq(membersTable.id, task.assigneeId))
    : [];
  const labelRows = await db
    .select({ labelId: taskLabelsTable.labelId })
    .from(taskLabelsTable)
    .where(eq(taskLabelsTable.taskId, task.id));
  const [commentCount] = await db
    .select({ total: count() })
    .from(commentsTable)
    .where(eq(commentsTable.taskId, task.id));

  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    projectId: task.projectId,
    projectName: project?.name ?? null,
    projectColor: project?.color ?? null,
    assigneeId: task.assigneeId ?? null,
    assigneeName: assignee?.name ?? null,
    assigneeAvatar: assignee?.avatarUrl ?? null,
    dueDate: task.dueDate ?? null,
    labelIds: labelRows.map((r) => r.labelId),
    commentCount: commentCount?.total ?? 0,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}

router.get("/tasks", async (req, res) => {
  const parse = ListTasksQueryParams.safeParse({
    projectId: req.query.projectId ? Number(req.query.projectId) : undefined,
    status: req.query.status,
    priority: req.query.priority,
    assigneeId: req.query.assigneeId ? Number(req.query.assigneeId) : undefined,
  });
  if (!parse.success) return res.status(400).json({ error: parse.error.message });
  const filters = parse.data;

  try {
    const conditions = [];
    if (filters.projectId) conditions.push(eq(tasksTable.projectId, filters.projectId));
    if (filters.status) conditions.push(eq(tasksTable.status, filters.status));
    if (filters.priority) conditions.push(eq(tasksTable.priority, filters.priority));
    if (filters.assigneeId) conditions.push(eq(tasksTable.assigneeId, filters.assigneeId));

    const tasks = await db
      .select()
      .from(tasksTable)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(tasksTable.createdAt);

    const enriched = await Promise.all(tasks.map(enrichTask));
    res.json(enriched);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/tasks", async (req, res) => {
  const parse = CreateTaskBody.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.message });
  const data = parse.data;

  try {
    const [task] = await db
      .insert(tasksTable)
      .values({
        title: data.title,
        description: data.description,
        status: data.status ?? "todo",
        priority: data.priority ?? "medium",
        projectId: data.projectId,
        assigneeId: data.assigneeId,
        dueDate: data.dueDate,
      })
      .returning();

    if (data.labelIds && data.labelIds.length > 0) {
      await db.insert(taskLabelsTable).values(
        data.labelIds.map((labelId) => ({ taskId: task.id, labelId }))
      );
    }

    const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, task.projectId));

    await db.insert(activityTable).values({
      type: "task_created",
      description: `Task "${task.title}" was created`,
      entityId: task.id,
      entityName: task.title,
      projectId: project?.id,
      projectName: project?.name,
    });

    const enriched = await enrichTask(task);
    res.status(201).json(enriched);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/tasks/:id", async (req, res) => {
  const parse = GetTaskParams.safeParse({ id: Number(req.params.id) });
  if (!parse.success) return res.status(400).json({ error: "Invalid id" });
  try {
    const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, parse.data.id));
    if (!task) return res.status(404).json({ error: "Task not found" });
    res.json(await enrichTask(task));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/tasks/:id", async (req, res) => {
  const paramParse = UpdateTaskParams.safeParse({ id: Number(req.params.id) });
  if (!paramParse.success) return res.status(400).json({ error: "Invalid id" });
  const bodyParse = UpdateTaskBody.safeParse(req.body);
  if (!bodyParse.success) return res.status(400).json({ error: bodyParse.error.message });

  const { labelIds, ...rest } = bodyParse.data;

  try {
    const [existing] = await db.select().from(tasksTable).where(eq(tasksTable.id, paramParse.data.id));
    if (!existing) return res.status(404).json({ error: "Task not found" });

    const [task] = await db
      .update(tasksTable)
      .set({ ...rest, updatedAt: new Date() })
      .where(eq(tasksTable.id, paramParse.data.id))
      .returning();

    if (labelIds !== undefined) {
      await db.delete(taskLabelsTable).where(eq(taskLabelsTable.taskId, task.id));
      if (labelIds.length > 0) {
        await db.insert(taskLabelsTable).values(
          labelIds.map((labelId) => ({ taskId: task.id, labelId }))
        );
      }
    }

    const wasCompleted = existing.status !== "done" && task.status === "done";
    if (wasCompleted) {
      const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, task.projectId));
      await db.insert(activityTable).values({
        type: "task_completed",
        description: `Task "${task.title}" was completed`,
        entityId: task.id,
        entityName: task.title,
        projectId: project?.id,
        projectName: project?.name,
      });
    } else if (Object.keys(rest).length > 0) {
      const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, task.projectId));
      await db.insert(activityTable).values({
        type: "task_updated",
        description: `Task "${task.title}" was updated`,
        entityId: task.id,
        entityName: task.title,
        projectId: project?.id,
        projectName: project?.name,
      });
    }

    res.json(await enrichTask(task));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/tasks/:id", async (req, res) => {
  const parse = DeleteTaskParams.safeParse({ id: Number(req.params.id) });
  if (!parse.success) return res.status(400).json({ error: "Invalid id" });
  try {
    const [deleted] = await db.delete(tasksTable).where(eq(tasksTable.id, parse.data.id)).returning();
    if (!deleted) return res.status(404).json({ error: "Task not found" });
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
