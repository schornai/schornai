import {
  type deleteDatabaseViewSchema,
  resolveView,
  type saveDatabaseViewSchema,
} from "./views.ts";
import type { DatabaseOptions } from "./_types.ts";
import { databaseError } from "./_errors.ts";
import { getDatabaseViewDefinition } from "./getDatabaseViewDefinition.ts";
import { isDeepStrictEqual } from "node:util";
import { requireDatabaseAccess } from "./requireDatabaseAccess.ts";
import type { z } from "zod";

/** The expected view guards the administrator's draft. The RPC compares the
 * entire set and schema under the database lock to protect concurrent saves. */
export async function changeDatabaseView(
  input:
    | z.infer<typeof saveDatabaseViewSchema>
    | z.infer<typeof deleteDatabaseViewSchema>,
  options: DatabaseOptions,
) {
  const { databaseId, tableId, expectedView } = input;
  await requireDatabaseAccess(databaseId, "workspace", options);
  const { columns, views } = await getDatabaseViewDefinition(input, options);
  const index = views.findIndex((v) => v.id === expectedView?.id);
  if (expectedView && !isDeepStrictEqual(views[index], expectedView))
    throw new Error("DATABASE_CHANGED");
  const id = expectedView?.id ?? crypto.randomUUID();
  const next = [...views];
  if ("view" in input) {
    const view = { ...input.view, id };
    if (
      !resolveView(columns, view, tableId) ||
      views.some((v) => v.id !== id && v.name === view.name)
    )
      throw new Error("DATABASE_INVALID_VIEW");
    if (index === -1) next.push(view);
    else next[index] = view;
  } else next.splice(index, 1);
  const result = await options.supabaseServiceRole.rpc("set_database_views", {
    p_columns: columns,
    p_database_id: databaseId,
    p_expected_views: views,
    p_table_id: tableId,
    p_views: next,
  });
  if (result.error) throw databaseError(result.error);
  await options.notifyDatabaseChange?.(databaseId);
  return { id };
}
