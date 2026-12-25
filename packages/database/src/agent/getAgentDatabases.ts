import type { Agent } from "./_types.ts";
import type { DatabaseReader } from "../database/_types.ts";
import { getDatabaseCatalog } from "../database/getDatabaseCatalog.ts";

/** Resolve display names only for connected databases and tables. */
export async function getAgentDatabases(
  agent: Agent,
  options: DatabaseReader,
  { approvalsOnly = false } = {},
) {
  const mounts = agent.roles
    .flatMap((role) => role.databaseMounts ?? [])
    .filter((mount) => !approvalsOnly || mount.permission === "confirm-write");
  if (!mounts.length) return [];
  const ids = [...new Set(mounts.map((mount) => mount.databaseId))];
  const databases = await getDatabaseCatalog(options, ids);
  return databases.map((db) => ({
    ...db,
    tables: db.tables.filter((table) =>
      mounts.some(
        (mount) =>
          mount.databaseId === db.id &&
          (!mount.tableId || mount.tableId === table.id),
      ),
    ),
  }));
}
