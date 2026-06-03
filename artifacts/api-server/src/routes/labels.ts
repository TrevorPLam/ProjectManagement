import { Router } from "express";
import { db } from "@workspace/db";
import { labelsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateLabelBody, DeleteLabelParams } from "@workspace/api-zod";

const router = Router();

router.get("/labels", async (req, res) => {
  try {
    const labels = await db.select().from(labelsTable).orderBy(labelsTable.id);
    res.json(labels);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/labels", async (req, res) => {
  const parse = CreateLabelBody.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.message });
  try {
    const [label] = await db.insert(labelsTable).values(parse.data).returning();
    res.status(201).json(label);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/labels/:id", async (req, res) => {
  const parse = DeleteLabelParams.safeParse({ id: Number(req.params.id) });
  if (!parse.success) return res.status(400).json({ error: "Invalid id" });
  try {
    const [deleted] = await db.delete(labelsTable).where(eq(labelsTable.id, parse.data.id)).returning();
    if (!deleted) return res.status(404).json({ error: "Label not found" });
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
