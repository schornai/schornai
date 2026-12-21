import type { DatabaseRow, DatabaseSummary } from "./_types.ts";
import { addRowSchema, saveDatabaseSchema } from "./_schema.ts";
import type { SupabaseDatabase } from "../_shared/_types.ts";

type Tables = SupabaseDatabase["public"]["Tables"];

export function mapDatabase({
  organization_id,
  icon,
  color,
  ...row
}: Tables["workspace_databases"]["Row"]): DatabaseSummary {
  return saveDatabaseSchema.required({ id: true }).parse({
    ...row,
    color: color ?? undefined,
    icon: icon ?? undefined,
    workspaceId: organization_id,
  });
}

type Row = Tables["database_rows"]["Row"];
type OwnerFields = "owner_id" | "owner_name";

export function mapRow(
  row: Omit<Row, "lock_token" | "created_at" | "xrag_origin_id" | OwnerFields> &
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
    id,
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
