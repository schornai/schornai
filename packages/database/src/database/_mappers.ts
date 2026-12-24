import type { DatabaseRow, DatabaseSummary } from "./_types.ts";
import {
  accessModesSchema,
  rowAccessSchema,
  validateRowAccess,
} from "./rowAccess.ts";
import {
  addRowSchema,
  databaseColumnSchema,
  saveDatabaseSchema,
} from "./_schema.ts";
import type { SupabaseDatabase } from "../_shared/_types.ts";
import { z } from "zod";

type Tables = SupabaseDatabase["public"]["Tables"];
type Views = SupabaseDatabase["public"]["Views"];

export function mapTableDefinition({
  columns: rawColumns,
  editors_read_only: editorsReadOnly,
  own_rows_only: ownRowsOnly,
  row_access,
  access_modes,
}: Pick<
  Views["visible_database_tables"]["Row"],
  | "columns"
  | "editors_read_only"
  | "own_rows_only"
  | "row_access"
  | "access_modes"
>) {
  const columns = databaseColumnSchema.array().parse(rawColumns);
  const rowAccess =
    row_access == null ? undefined : rowAccessSchema.parse(row_access);
  if (rowAccess) validateRowAccess(columns, rowAccess);
  const accessModes =
    !rowAccess && access_modes != null
      ? accessModesSchema.parse(access_modes)
      : undefined;
  return {
    accessModes,
    columns,
    editorsReadOnly: editorsReadOnly ?? false,
    ownRowsOnly: ownRowsOnly ?? false,
    rowAccess,
  };
}

export function mapDatabase({
  organization_id,
  icon,
  color,
  ...row
}: Omit<Tables["workspace_databases"]["Row"], "revision">): DatabaseSummary {
  return saveDatabaseSchema.required({ id: true }).parse({
    ...row,
    color: color ?? undefined,
    icon: icon ?? undefined,
    workspaceId: organization_id,
  });
}

type Row = Views["visible_database_rows"]["Row"];
type OwnerFields = "owner_id" | "owner_name";

export function mapRow(
  row: Omit<Row, "database_id" | "created_at" | OwnerFields> &
    Partial<Pick<Row, OwnerFields>>,
): DatabaseRow {
  const {
    id,
    values,
    owner_id,
    owner_name,
    lock_user_id,
    lock_expires_at,
    lock_name,
    lock_avatar_url,
  } = row;
  return {
    id: z.string().parse(id),
    ...(row.can_write != null && { canWrite: row.can_write }),
    lock:
      lock_user_id &&
      lock_expires_at &&
      Date.parse(lock_expires_at) > Date.now()
        ? {
            avatarUrl: lock_avatar_url ?? undefined,
            expiresAt: lock_expires_at,
            name: lock_name?.trim() || lock_user_id,
            userId: lock_user_id,
          }
        : undefined,
    owner: owner_id
      ? { name: owner_name?.trim() ?? "", userId: owner_id }
      : undefined,
    values: addRowSchema.shape.values.parse(values),
  };
}
