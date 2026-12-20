import { importedDatabaseId } from "xrag/identity";
import { getDatabases } from "../database/getDatabases.ts";
import type { DatabaseReader } from "../database/_types.ts";
import { getDatabaseTableOrigins } from "./getDatabaseTableOrigins.ts";

/** One map per destination database and selection. Resolve against the incoming
 * snapshot first, so an excluded/removed table cannot inherit another grant. */
export function resolveDatabaseReferences(
  incoming: ReadonlyMap<string, string[]>,
  workspaceId: string,
  options: DatabaseReader,
) {
  async function resolve(origin: string, databaseId: string) {
    const [existing] = await getDatabases(options, [databaseId]);
    const ids = incoming.get(origin);
    if (existing ? existing.workspaceId !== workspaceId : !ids)
      throw new Error("XRAG_REFERENCE_UNAVAILABLE");
    const saved = existing
      ? await getDatabaseTableOrigins(databaseId, options)
      : [];
    const originals = new Map(saved.map((table) => [table.originId, table.id]));
    if (!ids) return originals;
    return new Map(
      ids.map((id) => [
        id,
        originals.get(id) ?? importedDatabaseId(databaseId, "table", id),
      ]),
    );
  }
  const resolutions = new Map<string, ReturnType<typeof resolve>>();
  return (origin: string, databaseId: string) => {
    const found = resolutions.get(origin) ?? resolve(origin, databaseId);
    resolutions.set(origin, found);
    return found;
  };
}
