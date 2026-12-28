import { databaseTableSchema, deleteRowSchema } from "./_schema.ts";
import type { DatabaseColumn } from "./_types.ts";
import { z } from "zod";

const common = {
  name: z.string().trim().min(1).max(200),
  titleColumnId: z.uuid().optional(),
};
const period = { endColumnId: z.uuid(), startColumnId: z.uuid() };
const calendar = z.object({
  ...common,
  dateColumnId: z.uuid(),
  kind: z.literal("calendar"),
});
const kanban = z.object({
  ...common,
  groupColumnId: z.uuid(),
  kind: z.literal("kanban"),
});
const timeline = z.object({
  ...common,
  kind: z.literal("timeline"),
  ...period,
});
const gantt = z.object({
  ...common,
  kind: z.literal("gantt"),
  ...period,
  predecessorColumnId: z.uuid().optional(),
  progressColumnId: z.uuid().optional(),
});
const settings = z.discriminatedUnion("kind", [
  calendar,
  kanban,
  timeline,
  gantt,
]);
const identity = { id: z.uuid() };
export const databaseViewSchema = z.discriminatedUnion("kind", [
  calendar.extend(identity),
  kanban.extend(identity),
  timeline.extend(identity),
  gantt.extend(identity),
]);
export type SavedDatabaseView = z.infer<typeof databaseViewSchema>;
export const saveDatabaseViewSchema = databaseTableSchema.extend({
  expectedView: databaseViewSchema.optional(),
  view: settings,
});
export const deleteDatabaseViewSchema = databaseTableSchema.extend({
  expectedView: databaseViewSchema,
});

export const databaseKanbanOrderSchema = databaseTableSchema.extend({
  viewId: z.uuid(),
});
// A lane is identified by its option text or the linked row's ID. Null
// represents the unassigned lane even when there are no cards in it.
export const kanbanColumnOrderSchema = z
  .array(z.string().min(1).max(200).nullable())
  .refine(
    (order) => order.includes(null) && new Set(order).size === order.length,
  );
export const setDatabaseKanbanColumnsSchema = databaseKanbanOrderSchema
  .extend({
    expectedOrder: kanbanColumnOrderSchema,
    groupColumnId: z.uuid(),
    order: kanbanColumnOrderSchema,
  })
  .refine(({ expectedOrder, order }) => {
    const expected = new Set(expectedOrder);
    return (
      order.length === expectedOrder.length &&
      order.every((value) => expected.has(value))
    );
  });
const text = z.string().max(200);
const moveValues = z.record(
  z.uuid(),
  z.union([text, z.int().nonnegative()]).nullable(),
);
export type DatabaseMoveValues = z.infer<typeof moveValues>;
export const moveDatabaseRowSchema = deleteRowSchema.extend({
  beforeRowId: z.uuid().nullable().optional(),
  expectedValues: moveValues,
  values: moveValues,
  viewId: z.uuid(),
});
const lane = z.record(z.uuid(), text.nullable());
export const moveKanbanCardSchema = moveDatabaseRowSchema.extend({
  beforeRowId: z.uuid().nullable(),
  expectedValues: lane,
  values: lane,
});

export const viewFields = {
  date: (column: DatabaseColumn) => column.type === "date",
  end: (column: DatabaseColumn) =>
    column.type === "duration" || column.type === "date",
  group: (column: DatabaseColumn) =>
    (column.type === "select" &&
      !column.multiple &&
      !!column.options?.length) ||
    (column.type === "link" && !!column.targetTableId),
  predecessor: (column: DatabaseColumn, tableId: string) =>
    column.type === "link" && column.targetTableId === tableId,
  progress: (column: DatabaseColumn) => column.type === "percent",
};

/** Resolve against the live schema both on save and on display. A column can
 * disappear or change type independently of a saved view (including via undo). */
export function resolveView(
  columns: DatabaseColumn[],
  view: z.infer<typeof settings>,
  tableId: string,
) {
  const find = (id: string) => columns.find((column) => column.id === id);
  const dateFields = (column: DatabaseColumn) =>
    column.type === "date" &&
    column.timeColumnId &&
    find(column.timeColumnId)?.type === "time"
      ? [column.id, column.timeColumnId]
      : [column.id];
  if (view.titleColumnId && !find(view.titleColumnId)) return;
  if (view.kind === "calendar") {
    const dateColumn = find(view.dateColumnId);
    if (dateColumn && viewFields.date(dateColumn))
      return {
        dateColumn,
        kind: view.kind,
        moveColumns: dateFields(dateColumn),
      };
    return;
  }
  if (view.kind === "kanban") {
    const groupColumn = find(view.groupColumnId);
    if (groupColumn && viewFields.group(groupColumn))
      return { groupColumn, kind: view.kind, moveColumns: [groupColumn.id] };
    return;
  }
  const startColumn = find(view.startColumnId);
  const endColumn = find(view.endColumnId);
  if (
    !startColumn ||
    !viewFields.date(startColumn) ||
    !endColumn ||
    !viewFields.end(endColumn) ||
    startColumn === endColumn
  )
    return;
  if (view.kind === "timeline")
    return { endColumn, kind: view.kind, startColumn };
  const { predecessorColumnId, progressColumnId } = view;
  const progressColumn = progressColumnId ? find(progressColumnId) : undefined;
  if (
    progressColumnId &&
    (!progressColumn || !viewFields.progress(progressColumn))
  )
    return;
  const predecessorColumn = predecessorColumnId
    ? find(predecessorColumnId)
    : undefined;
  if (
    predecessorColumnId &&
    (!predecessorColumn || !viewFields.predecessor(predecessorColumn, tableId))
  )
    return;
  return {
    endColumn,
    kind: view.kind,
    moveColumns: [...dateFields(startColumn), ...dateFields(endColumn)],
    predecessorColumn,
    progressColumn,
    startColumn,
  };
}
