import {
  rowAutomationActivityIdSchema,
  type lockRowSchema,
  type updateRowSchema,
} from "./_schema.ts";
import type { RowWriteOptions } from "./_types.ts";
import { databaseError } from "./_errors.ts";
import { getDatabaseRowPage } from "./getDatabaseRowPage.ts";
import { requireDatabaseTableAccess } from "./requireDatabaseTableAccess.ts";
import { validateCells } from "./_validation.ts";
import { verifyAttachment } from "./_attachments.ts";
import { z } from "zod";

export async function changeDatabaseRow(
  operation: "add" | "update" | "delete" | "lock" | "release",
  input: z.infer<typeof lockRowSchema> | z.infer<typeof updateRowSchema>,
  options: RowWriteOptions,
) {
  const { databaseId, tableId, rowId, lockToken } = input;
  const {
    workspaceAdmin,
    organization_id,
    columns: definitions,
  } = await requireDatabaseTableAccess(input, "row-write", options);
  const target = {
    p_database_id: databaseId,
    p_row_id: rowId,
    p_table_id: tableId,
    p_user_id: options.userId,
    p_workspace_admin: workspaceAdmin,
  };
  // The privileged RPC returns the complete row. Use only its token for
  // editors, since another transaction may have added a link column between
  // reading the definition and obtaining the lease.
  async function editorLease(result: unknown) {
    const lease = z.object({ lockToken: z.uuid() }).parse(result);
    try {
      const [row] = await getDatabaseRowPage(
        tableId,
        { limit: 1, offset: 0, rowId },
        options,
      );
      if (row?.lock?.userId !== options.userId || row.canWrite === false)
        throw new Error("DATABASE_CHANGED");
      return { data: { ...lease, values: row.values }, id: rowId };
    } catch {
      // The client has not received the token. Release exactly this lease.
      // A revoked grant or network error leaves the normal expiry in place.
      await options.supabaseServiceRole
        .rpc("change_database_row", {
          ...target,
          p_operation: "release",
          p_token: lease.lockToken,
        })
        .then(undefined, () => undefined);
      throw new Error("DATABASE_CHANGED");
    }
  }
  if (operation === "lock" && lockToken) {
    const { data, error } = await options.supabaseServiceRole.rpc(
      "renew_database_row_lock",
      { ...target, p_token: lockToken },
    );
    if (error) throw databaseError(error);
    return workspaceAdmin ? { data, id: rowId } : editorLease(data);
  }
  const { review } = options;
  const columns =
    "values" in input ? (review?.columns ?? definitions) : undefined;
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
            workspaceId: organization_id,
          });
      }
  }
  const { data, error } = review
    ? await options.supabaseServiceRole.rpc("change_reviewed_database_row", {
        ...target,
        p_columns: review.columns,
        p_expected_values: review.values,
        p_operation: operation,
        p_values: values,
      })
    : await options.supabaseServiceRole.rpc("change_database_row", {
        ...target,
        p_activity_id: rowAutomationActivityIdSchema.parse(options.activityId),
        p_agent_id: options.agentId,
        p_columns: columns,
        p_operation: operation,
        p_token: lockToken,
        p_values: values,
      });
  if (error) throw databaseError(error);
  const result =
    operation === "lock" && !workspaceAdmin
      ? await editorLease(data)
      : { data, id: rowId };
  await options.notifyDatabaseChange?.(databaseId);
  return result;
}
