import { pgTable, integer, primaryKey } from "drizzle-orm/pg-core";
import { tasksTable } from "./tasks";
import { labelsTable } from "./labels";

export const taskLabelsTable = pgTable("task_labels", {
  taskId: integer("task_id").notNull().references(() => tasksTable.id, { onDelete: "cascade" }),
  labelId: integer("label_id").notNull().references(() => labelsTable.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.taskId, t.labelId] })]);

export type TaskLabel = typeof taskLabelsTable.$inferSelect;
