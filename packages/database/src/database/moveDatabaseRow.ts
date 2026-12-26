import {
  type SavedDatabaseView,
  moveDatabaseRowSchema,
  resolveView,
} from "./views.ts";
import type { DatabaseOptions } from "./_types.ts";
import { databaseError } from "./_errors.ts";
import { getDatabaseRowPage } from "./getDatabaseRowPage.ts";
import { getDatabaseViewDefinition } from "./getDatabaseViewDefinition.ts";
import { requireDatabaseAccess } from "./requireDatabaseAccess.ts";
import { rowAutomationActivityIdSchema } from "./_schema.ts";
import { scheduledRow } from "./gantt.ts";
import { updateRow } from "./updateRow.ts";
import { validateCells } from "./_validation.ts";
import type { z } from "zod";

/** A drop can edit only the grouping or schedule cells. The server reads
 * the rest of the visible snapshot for the atomic reviewed-write check. */
export async function moveDatabaseRow(
  input: z.infer<typeof moveDatabaseRowSchema>,
  options: DatabaseOptions & { requiredViewKind?: SavedDatabaseView["kind"] },
) {
  const {
    beforeRowId,
    databaseId,
    tableId,
    rowId,
    viewId,
    values,
    expectedValues,
  } = moveDatabaseRowSchema.parse(input);
  const { workspaceAdmin } = await requireDatabaseAccess(
    databaseId,
    "editor",
    options,
  );
  const { columns, views } = await getDatabaseViewDefinition(input, options);
  const view = views.find((v) => v.id === viewId);
  const fields = view && resolveView(columns, view, tableId);
  const keys = fields?.moveColumns ?? [];
  if (
    (options.requiredViewKind && fields?.kind !== options.requiredViewKind) ||
    (beforeRowId !== undefined && fields?.kind !== "kanban") ||
    beforeRowId === rowId ||
    !Object.keys(values).length ||
    Object.keys(expectedValues).some((key) => !keys.includes(key)) ||
    Object.keys(values).some((key) => !keys.includes(key))
  )
    throw new Error("DATABASE_INVALID_VIEW");
  const visible = (id: string) =>
    getDatabaseRowPage(tableId, { limit: 1, offset: 0, rowId: id }, options);
  const group = fields?.kind === "kanban" ? fields.groupColumn : undefined;
  const patch = validateCells(columns, values);
  const linkedId = group?.type === "link" ? values[group.id] : undefined;
  const [[row], [anchor], destination] = await Promise.all([
    visible(rowId),
    beforeRowId ? visible(beforeRowId) : [],
    // A linked lane can be empty, so an anchor cannot establish its visibility.
    // Read only its ID through the caller's row policies.
    group?.targetTableId &&
    typeof linkedId === "string" &&
    linkedId !== expectedValues[group.id]
      ? options.supabase
          .from("visible_database_rows")
          .select("id")
          .eq("database_id", databaseId)
          .eq("table_id", group.targetTableId)
          .eq("id", linkedId)
          .maybeSingle()
      : undefined,
  ]);
  if (
    !row ||
    row.canWrite === false ||
    (destination && (destination.error || destination.data?.id !== linkedId)) ||
    keys.some((key) => expectedValues[key] !== (row.values[key] ?? null))
  )
    throw new Error("DATABASE_CHANGED");
  if (fields?.kind === "gantt") {
    const { startColumn, endColumn } = fields;
    const next = { ...row, values: { ...row.values, ...patch } };
    if (
      !scheduledRow(row, startColumn, endColumn) ||
      !scheduledRow(next, startColumn, endColumn)
    )
      throw new Error("DATABASE_INVALID_CELL");
  }
  if (group) {
    const key = group.id;
    if (
      beforeRowId &&
      (!anchor || (anchor.values[key] ?? null) !== values[key])
    )
      throw new Error("DATABASE_CHANGED");
    // Ordering and the grouping cell must commit together. The RPC checks
    // the anchor, linked lane and write rules under the same lock as cell edits.
    const { error } = await options.supabaseServiceRole.rpc(
      "move_database_kanban_card",
      {
        p_activity_id: rowAutomationActivityIdSchema.parse(options.activityId),
        p_agent_id: options.agentId,
        p_before_row_id: beforeRowId ?? undefined,
        p_columns: columns,
        p_database_id: databaseId,
        p_expected_values: row.values,
        p_row_id: rowId,
        p_table_id: tableId,
        p_user_id: options.userId,
        p_values: patch,
        p_view_id: viewId,
        p_workspace_admin: workspaceAdmin,
      },
    );
    if (error) throw databaseError(error);
    await options.notifyDatabaseChange?.(databaseId);
    return { id: rowId };
  }
  return updateRow(
    { databaseId, rowId, tableId, values: patch },
    { ...options, review: { columns, values: row.values } },
  );
}
