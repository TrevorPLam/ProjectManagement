import { Router } from "express";
import { db } from "@workspace/db";
import { projectsTable, tasksTable, membersTable, activityTable } from "@workspace/db";
import { count, sql, and, ne, eq } from "drizzle-orm";
import { GetActivityFeedQueryParams } from "@workspace/api-zod";

const router = Router();

router.get("/dashboard/summary", async (req, res) => {
  try {
    const [projectCounts] = await db
      .select({
        total: count(),
        active: sql<number>`cast(sum(case when ${projectsTable.status} = 'active' then 1 else 0 end) as int)`,
      })
      .from(projectsTable);

    const [taskCounts] = await db
      .select({
        total: count(),
        done: sql<number>`cast(sum(case when ${tasksTable.status} = 'done' then 1 else 0 end) as int)`,
        inProgress: sql<number>`cast(sum(case when ${tasksTable.status} = 'in_progress' then 1 else 0 end) as int)`,
        todo: sql<number>`cast(sum(case when ${tasksTable.status} = 'todo' then 1 else 0 end) as int)`,
        inReview: sql<number>`cast(sum(case when ${tasksTable.status} = 'in_review' then 1 else 0 end) as int)`,
        low: sql<number>`cast(sum(case when ${tasksTable.priority} = 'low' then 1 else 0 end) as int)`,
        medium: sql<number>`cast(sum(case when ${tasksTable.priority} = 'medium' then 1 else 0 end) as int)`,
        high: sql<number>`cast(sum(case when ${tasksTable.priority} = 'high' then 1 else 0 end) as int)`,
        urgent: sql<number>`cast(sum(case when ${tasksTable.priority} = 'urgent' then 1 else 0 end) as int)`,
      })
      .from(tasksTable);

    const [memberCount] = await db.select({ total: count() }).from(membersTable);

    const now = new Date().toISOString().split("T")[0];
    const [overdueCount] = await db
      .select({ total: count() })
      .from(tasksTable)
      .where(
        and(
          sql`${tasksTable.dueDate} < ${now}`,
          ne(tasksTable.status, "done")
        )
      );

    const total = taskCounts?.total ?? 0;
    const done = taskCounts?.done ?? 0;

    res.json({
      totalProjects: projectCounts?.total ?? 0,
      activeProjects: projectCounts?.active ?? 0,
      totalTasks: total,
      completedTasks: done,
      inProgressTasks: taskCounts?.inProgress ?? 0,
      overdueCount: overdueCount?.total ?? 0,
      activeMembers: memberCount?.total ?? 0,
      completionRate: total > 0 ? Math.round((done / total) * 100) : 0,
      tasksByStatus: {
        todo: taskCounts?.todo ?? 0,
        in_progress: taskCounts?.inProgress ?? 0,
        in_review: taskCounts?.inReview ?? 0,
        done,
      },
      tasksByPriority: {
        low: taskCounts?.low ?? 0,
        medium: taskCounts?.medium ?? 0,
        high: taskCounts?.high ?? 0,
        urgent: taskCounts?.urgent ?? 0,
      },
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/dashboard/activity", async (req, res) => {
  const parse = GetActivityFeedQueryParams.safeParse({
    limit: req.query.limit ? Number(req.query.limit) : undefined,
  });
  const limit = parse.success ? (parse.data.limit ?? 20) : 20;

  try {
    const activity = await db
      .select()
      .from(activityTable)
      .orderBy(sql`${activityTable.createdAt} desc`)
      .limit(limit);

    res.json(
      activity.map((a) => ({
        id: a.id,
        type: a.type,
        description: a.description,
        entityId: a.entityId ?? null,
        entityName: a.entityName ?? null,
        actorName: a.actorName ?? null,
        actorAvatar: a.actorAvatar ?? null,
        projectId: a.projectId ?? null,
        projectName: a.projectName ?? null,
        createdAt: a.createdAt.toISOString(),
      }))
    );
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/dashboard/overdue", async (req, res) => {
  try {
    const now = new Date().toISOString().split("T")[0];
    const tasks = await db
      .select()
      .from(tasksTable)
      .where(
        and(
          sql`${tasksTable.dueDate} < ${now}`,
          ne(tasksTable.status, "done")
        )
      )
      .orderBy(tasksTable.dueDate)
      .limit(20);

    const enriched = await Promise.all(
      tasks.map(async (task) => {
        const [project] = task.projectId
          ? await db.select().from(projectsTable).where(eq(projectsTable.id, task.projectId))
          : [];
        const [assignee] = task.assigneeId
          ? await db.select().from(membersTable).where(eq(membersTable.id, task.assigneeId))
          : [];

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
          labelIds: [] as number[],
          commentCount: 0,
          createdAt: task.createdAt.toISOString(),
          updatedAt: task.updatedAt.toISOString(),
        };
      })
    );

    res.json(enriched);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
