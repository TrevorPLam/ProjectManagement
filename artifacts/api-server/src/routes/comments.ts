import { Router } from "express";
import { db } from "@workspace/db";
import { commentsTable, membersTable, tasksTable, activityTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  ListTaskCommentsParams,
  CreateCommentParams,
  CreateCommentBody,
  DeleteCommentParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/tasks/:id/comments", async (req, res) => {
  const parse = ListTaskCommentsParams.safeParse({ id: Number(req.params.id) });
  if (!parse.success) return res.status(400).json({ error: "Invalid id" });
  try {
    const comments = await db
      .select()
      .from(commentsTable)
      .where(eq(commentsTable.taskId, parse.data.id))
      .orderBy(commentsTable.createdAt);

    const enriched = await Promise.all(
      comments.map(async (c) => {
        const [author] = c.authorId
          ? await db.select().from(membersTable).where(eq(membersTable.id, c.authorId))
          : [];
        return {
          id: c.id,
          taskId: c.taskId,
          content: c.content,
          authorId: c.authorId ?? null,
          authorName: author?.name ?? null,
          authorAvatar: author?.avatarUrl ?? null,
          createdAt: c.createdAt.toISOString(),
        };
      })
    );

    res.json(enriched);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/tasks/:id/comments", async (req, res) => {
  const paramParse = CreateCommentParams.safeParse({ id: Number(req.params.id) });
  if (!paramParse.success) return res.status(400).json({ error: "Invalid id" });
  const bodyParse = CreateCommentBody.safeParse(req.body);
  if (!bodyParse.success) return res.status(400).json({ error: bodyParse.error.message });

  try {
    const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, paramParse.data.id));
    if (!task) return res.status(404).json({ error: "Task not found" });

    const [comment] = await db
      .insert(commentsTable)
      .values({
        taskId: paramParse.data.id,
        content: bodyParse.data.content,
        authorId: bodyParse.data.authorId,
      })
      .returning();

    const [author] = comment.authorId
      ? await db.select().from(membersTable).where(eq(membersTable.id, comment.authorId))
      : [];

    await db.insert(activityTable).values({
      type: "comment_added",
      description: `Comment added to "${task.title}"`,
      entityId: task.id,
      entityName: task.title,
    });

    res.status(201).json({
      id: comment.id,
      taskId: comment.taskId,
      content: comment.content,
      authorId: comment.authorId ?? null,
      authorName: author?.name ?? null,
      authorAvatar: author?.avatarUrl ?? null,
      createdAt: comment.createdAt.toISOString(),
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/comments/:id", async (req, res) => {
  const parse = DeleteCommentParams.safeParse({ id: Number(req.params.id) });
  if (!parse.success) return res.status(400).json({ error: "Invalid id" });
  try {
    const [deleted] = await db.delete(commentsTable).where(eq(commentsTable.id, parse.data.id)).returning();
    if (!deleted) return res.status(404).json({ error: "Comment not found" });
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
