import { Router } from "express";
import { db } from "@workspace/db";
import { membersTable, tasksTable, activityTable } from "@workspace/db";
import { eq, count } from "drizzle-orm";
import {
  CreateMemberBody,
  UpdateMemberBody,
  UpdateMemberParams,
  DeleteMemberParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/members", async (req, res) => {
  try {
    const members = await db.select().from(membersTable).orderBy(membersTable.createdAt);

    const taskCounts = await db
      .select({ assigneeId: tasksTable.assigneeId, total: count() })
      .from(tasksTable)
      .groupBy(tasksTable.assigneeId);

    const countMap = new Map(taskCounts.filter(t => t.assigneeId !== null).map((t) => [t.assigneeId!, t.total]));

    const result = members.map((m) => ({
      id: m.id,
      name: m.name,
      email: m.email,
      role: m.role,
      avatarUrl: m.avatarUrl,
      createdAt: m.createdAt.toISOString(),
      taskCount: countMap.get(m.id) ?? 0,
    }));

    res.json(result);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/members", async (req, res) => {
  const parse = CreateMemberBody.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.message });
  const data = parse.data;
  try {
    const [member] = await db
      .insert(membersTable)
      .values({
        name: data.name,
        email: data.email,
        role: data.role ?? "member",
        avatarUrl: data.avatarUrl,
      })
      .returning();

    await db.insert(activityTable).values({
      type: "member_added",
      description: `${member.name} joined the team`,
      entityId: member.id,
      entityName: member.name,
    });

    res.status(201).json({
      id: member.id,
      name: member.name,
      email: member.email,
      role: member.role,
      avatarUrl: member.avatarUrl,
      createdAt: member.createdAt.toISOString(),
      taskCount: 0,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/members/:id", async (req, res) => {
  const paramParse = UpdateMemberParams.safeParse({ id: Number(req.params.id) });
  if (!paramParse.success) return res.status(400).json({ error: "Invalid id" });
  const bodyParse = UpdateMemberBody.safeParse(req.body);
  if (!bodyParse.success) return res.status(400).json({ error: bodyParse.error.message });
  try {
    const [member] = await db
      .update(membersTable)
      .set(bodyParse.data)
      .where(eq(membersTable.id, paramParse.data.id))
      .returning();
    if (!member) return res.status(404).json({ error: "Member not found" });

    const [taskCountRow] = await db
      .select({ total: count() })
      .from(tasksTable)
      .where(eq(tasksTable.assigneeId, member.id));

    res.json({
      id: member.id,
      name: member.name,
      email: member.email,
      role: member.role,
      avatarUrl: member.avatarUrl,
      createdAt: member.createdAt.toISOString(),
      taskCount: taskCountRow?.total ?? 0,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/members/:id", async (req, res) => {
  const parse = DeleteMemberParams.safeParse({ id: Number(req.params.id) });
  if (!parse.success) return res.status(400).json({ error: "Invalid id" });
  try {
    const [deleted] = await db.delete(membersTable).where(eq(membersTable.id, parse.data.id)).returning();
    if (!deleted) return res.status(404).json({ error: "Member not found" });
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
