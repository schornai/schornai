import {
  rowAutomationActivityIdSchema,
  type lockRowSchema,
  type updateRowSchema,
} from "./_schema.ts";
import type { DatabaseOptions } from "./_types.ts";
import { databaseError } from "./_errors.ts";
import { requireDatabaseTableAccess } from "./requireDatabaseTableAccess.ts";
import { validateCells } from "./_validation.ts";
import { verifyAttachment } from "./_attachments.ts";
import type { z } from "zod";

export async function changeDatabaseRow(
  operation: "add" | "update" | "delete" | "lock" | "release",
  input: z.infer<typeof lockRowSchema> | z.infer<typeof updateRowSchema>,
  options: DatabaseOptions,
) {
  const { databaseId, tableId, rowId, lockToken } = input;
  const { workspaceAdmin, columns: definitions } =
    await requireDatabaseTableAccess(input, "row-write", options);
  const target = {
    p_database_id: databaseId,
    p_row_id: rowId,
    p_table_id: tableId,
    p_user_id: options.userId,
    p_workspace_admin: workspaceAdmin,
  };
  if (operation === "lock" && lockToken) {
    const { data, error } = await options.supabaseServiceRole.rpc(
      "renew_database_row_lock",
      { ...target, p_token: lockToken },
    );
    if (error) throw databaseError(error);
    return { data, id: rowId };
  }
  const columns = "values" in input ? definitions : undefined;
  const values =
    columns && "values" in input
      ? validateCells(columns, input.values, operation === "add")
      : undefined;
  for (const [id, value] of Object.entries(values ?? {})) {
    if (Array.isArray(value))
      for (const file of value) {
        if (typeof file !== "string")
          await verifyAttachment(file, databaseId, tableId, id, rowId, {
            ...options,
            workspaceAdmin,
          });
      }
  }
  const { data, error } = await options.supabaseServiceRole.rpc(
    "change_database_row",
    {
      ...target,
      p_activity_id: rowAutomationActivityIdSchema.parse(options.activityId),
      p_agent_id: options.agentId,
      p_columns: columns,
      p_operation: operation,
      p_token: lockToken,
      p_values: values,
    },
  );
  if (error) throw databaseError(error);
  return { data, id: rowId };
}
