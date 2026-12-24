import type { DatabaseOptions } from "./_types.ts";
import { getDatabaseRowAccess } from "./getDatabaseRowAccess.ts";
import { getDatabaseTableDefinition } from "./getDatabaseTableDefinition.ts";
import { requireDatabaseAccess } from "./requireDatabaseAccess.ts";

/** Recheck the live table before staging files, reading an inverse or
 * changing a row. The RPC also fences concurrent policy changes. */
export async function requireDatabaseTableAccess(
  target: { databaseId: string; tableId: string },
  operation: "history" | "row-write" | "column-write",
  options: DatabaseOptions,
) {
  const access = await requireDatabaseAccess(
    target.databaseId,
    operation === "column-write" ? "workspace" : "editor",
    options,
  );
  const table = await getDatabaseTableDefinition(target, options);
  if (
    operation === "row-write" &&
    !getDatabaseRowAccess(access.organization_id, options.claims, table).canEdit
  )
    throw new Error("NOT_AUTHORIZED");
  return { ...access, ...table };
}
