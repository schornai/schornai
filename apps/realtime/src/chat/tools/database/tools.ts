import type {
  CellValue,
  DatabaseColumn,
  DatabaseOptions,
} from "@schornio/aibox-database/database/_types";
import { type ToolApprovalConfiguration, type ToolSet, tool } from "ai";
import {
  readDatabaseRows,
  readDatabaseRowsHint,
  readDatabaseRowsSchema,
  tableLinkHint,
} from "@schornio/aibox-realtime/tools/readDatabaseRows";
import type { DatabaseMount } from "@schornio/aibox-database/agent/_types";
import { addRow } from "@schornio/aibox-database/database/addRow";
import { databaseAppPath } from "@schornio/aibox-package-utils/appPaths";
import { deleteRow } from "@schornio/aibox-database/database/deleteRow";
import { notifyDatabaseChange } from "@schornio/aibox-realtime/documents/database/notifyDatabaseChange";
import { getDatabase } from "@schornio/aibox-database/database/getDatabase";
import { getDatabaseCatalog } from "@schornio/aibox-database/database/getDatabaseCatalog";
import { getDatabaseColumns } from "@schornio/aibox-database/database/getDatabaseColumns";
import { getDatabaseRowAccess } from "@schornio/aibox-database/database/getDatabaseRowAccess";
import { requirePlatformAccess } from "@schornio/aibox-database/mcp/platformAccess";
import { databaseTableSchema as tableSchema } from "@schornio/aibox-database/database/_schema";
import { updateRow } from "@schornio/aibox-database/database/updateRow";
import { z } from "zod";

type Target = z.infer<typeof tableSchema>;

function permission(mounts: DatabaseMount[], target: Target) {
  const grants = mounts.filter(
    (mount) =>
      mount.databaseId === target.databaseId &&
      (!mount.tableId || mount.tableId === target.tableId),
  );
  return grants.length === 1 ? grants[0]?.permission : undefined;
}

function databaseToolApprovals(
  mounts: DatabaseMount[],
): ToolApprovalConfiguration<ToolSet, unknown> {
  const write = (raw: unknown) => {
    const target = tableSchema.safeParse(raw);
    switch (target.success && permission(mounts, target.data)) {
      case "confirm-write":
        return "user-approval";
      case "write":
        return "approved";
      default:
        return "denied";
    }
  };
  return {
    "database-add-row": write,
    "database-delete-row": write,
    "database-update-row": write,
  };
}

const cells = z.array(
  z.object({
    column: z
      .string()
      .min(1)
      .describe("Exact column name or column UUID from database-list."),
    value: z.union([
      z.string().max(100000),
      z.number(),
      z.boolean(),
      z.array(z.string()),
      z.null(),
    ]),
  }),
);
const cellInstructions =
  "Use database-list first. Give cells as an array of {column, value} using exact column names. Use numbers for ratings, percentages (25 for 25%) and duration (seconds), true/false for checkboxes, option text or an array of option texts for select, YYYY-MM-DD for dates, HH:mm or HH:mm:ss for times and the linked rowId for links. A date with timeColumnId uses two separate cells. To change both, send both values in one operation. Use null to clear a cell. File uploads require the app.";

function cellValue(
  column: DatabaseColumn,
  value: z.infer<typeof cells>[number]["value"],
): CellValue {
  if (typeof value !== "string") return value;
  switch (column.type) {
    case "number":
    case "currency":
    case "percent":
    case "rating":
    case "duration":
      return value.trim() ? Number(value) : value;
    case "checkbox":
      return value === "true" || value === "false" ? value === "true" : value;
    case "select":
      return column.multiple ? [value] : value;
    default:
      return value;
  }
}

/** Mounts constrain what the model can address. All queries and writes still
 * run through the same user-scoped operations as the editor and platform. */
export async function databaseTools(
  mounts: DatabaseMount[] | undefined,
  options: DatabaseOptions,
  authorize: () => Promise<Pick<DatabaseOptions, "claims" | "supabase">>,
): Promise<{
  tools: ToolSet;
  approvals: ToolApprovalConfiguration<ToolSet, unknown>;
}> {
  const empty = { approvals: {}, tools: {} };
  if (!mounts?.length) return empty;
  const ids = [...new Set(mounts.map(({ databaseId }) => databaseId))];
  const databases = await getDatabaseCatalog(options, ids);
  const accessible: DatabaseMount[] = [];
  for (const mount of mounts) {
    const database = databases.find(({ id }) => id === mount.databaseId);
    if (!database) continue;
    try {
      requirePlatformAccess(
        options.claims,
        options.level ?? "admin",
        "editor",
        database.workspaceId,
      );
    } catch {
      accessible.push({ ...mount, permission: "read-only" });
      continue;
    }
    // Only expand a database-wide grant when permissions differ per table.
    // A protected table cannot prompt an editor to approve a forbidden write.
    const { workspaceAdmin } = getDatabaseRowAccess(
      database.workspaceId,
      options.claims,
    );
    if (
      workspaceAdmin ||
      mount.permission === "read-only" ||
      !database.tables.some((table) => table.editorsReadOnly)
    ) {
      accessible.push(mount);
      continue;
    }
    for (const table of database.tables) {
      if (mount.tableId && mount.tableId !== table.id) continue;
      accessible.push({
        ...mount,
        permission: table.editorsReadOnly ? "read-only" : mount.permission,
        tableId: table.id,
      });
    }
  }
  if (!accessible.length) return empty;
  async function values(
    target: Target,
    inputs: z.infer<typeof cells>,
    caller: DatabaseOptions,
  ) {
    const definitions = await getDatabaseColumns(target, caller);
    const result: Record<string, CellValue> = {};
    for (const cell of inputs) {
      const matches = definitions.filter(
        (column) => column.id === cell.column || column.name === cell.column,
      );
      const column = matches[0];
      if (!column || matches.length !== 1 || Object.hasOwn(result, column.id))
        throw new Error("COLUMN_UNAVAILABLE");
      result[column.id] = cellValue(column, cell.value);
    }
    return result;
  }

  async function run<T>(
    target: Target,
    mode: "read" | "write",
    operation: (caller: DatabaseOptions) => Promise<T>,
  ) {
    const grant = permission(accessible, target);
    if (!grant || (mode === "write" && grant === "read-only"))
      throw new Error(
        "Database operation outside the connected tables or permissions.",
      );
    try {
      return await operation({
        ...options,
        ...(await authorize()),
        notifyDatabaseChange,
      });
    } catch {
      throw new Error(
        "Database operation failed. Check filters, cell types, row locks, current IDs and workspace permissions before retrying.",
      );
    }
  }

  async function write(
    target: Target,
    operation: (caller: DatabaseOptions) => Promise<{ id: string }>,
  ) {
    const { id } = await run(target, "write", operation);
    return {
      appUrl: databaseAppPath(target.databaseId, target.tableId),
      rowId: id,
    };
  }

  const tools: ToolSet = {
    "database-list": tool({
      description:
        "Start here. List connected databases, allowed tables, columns, data types and permissions for this role. accessModes describes userRead, editorRead and editorWrite (all, none, own or filter). Only administrators see the full rowAccess rules. Editors must satisfy both editor rules on old and new values. Without custom rules, ownRowsOnly restricts non-admins to their own rows and editorsReadOnly reserves writes for administrators. Use the returned databaseId and tableId for every call. For links, use the database or table appUrl unchanged.",
      async execute() {
        try {
          const caller = await authorize();
          return await Promise.all(
            databases
              .filter(({ id }) => ids.includes(id))
              .map(async ({ id: databaseId, name }) => {
                const grants = accessible.filter(
                  (mount) => mount.databaseId === databaseId,
                );
                const tableIds = grants.some((mount) => !mount.tableId)
                  ? undefined
                  : grants.map((mount) => mount.tableId!);
                const schema = await getDatabase(databaseId, caller, {
                  schemaOnly: true,
                  tableIds,
                });
                return {
                  appUrl: databaseAppPath(databaseId),
                  databaseId,
                  name,
                  tables: schema.tables.flatMap((table) => {
                    const tableId = table.id;
                    const grant = permission(accessible, {
                      databaseId,
                      tableId,
                    });
                    if (!grant) return [];
                    const { canEdit } = getDatabaseRowAccess(
                      schema.workspaceId,
                      caller.claims,
                      table,
                    );
                    return [
                      {
                        accessModes: table.accessModes,
                        appUrl: databaseAppPath(databaseId, tableId),
                        columns: table.columns,
                        editorsReadOnly: table.editorsReadOnly,
                        name: table.name,
                        ownRowsOnly: table.ownRowsOnly,
                        permission: canEdit ? grant : "read-only",
                        rowAccess: table.rowAccess,
                        tableId,
                      },
                    ];
                  }),
                };
              }),
          );
        } catch {
          throw new Error("Could not load connected databases.");
        }
      },
      inputSchema: z.object({}),
    }),
    "database-read": tool({
      description: `Read rows and column definitions for one connected table. ${readDatabaseRowsHint}`,
      execute: (input) =>
        run(input, "read", (caller) => readDatabaseRows(input, caller)),
      inputSchema: readDatabaseRowsSchema,
    }),
  };
  if (accessible.every((mount) => mount.permission === "read-only"))
    return { approvals: {}, tools };
  const row = tableSchema.extend({ rowId: z.uuid() });
  return {
    approvals: databaseToolApprovals(accessible),
    tools: {
      ...tools,
      "database-add-row": tool({
        description: `Add one row. Omitted columns use their defaults. Returns the new row ID. ${tableLinkHint} ${cellInstructions}`,
        execute: ({ cells, ...target }) =>
          write(target, async (caller) =>
            addRow(
              { ...target, values: await values(target, cells, caller) },
              caller,
            ),
          ),
        inputSchema: tableSchema.extend({ cells }),
      }),
      "database-delete-row": tool({
        description: `Delete an unlocked row by its rowId. Read the row first to confirm the target. ${tableLinkHint}`,
        execute: (target) =>
          write(target, (caller) => deleteRow(target, caller)),
        inputSchema: row,
      }),
      "database-update-row": tool({
        description: `Update only the named cells of an unlocked row. ${tableLinkHint} ${cellInstructions}`,
        execute: ({ cells, ...target }) =>
          write(target, async (caller) =>
            updateRow(
              {
                databaseId: target.databaseId,
                rowId: target.rowId,
                tableId: target.tableId,
                values: await values(target, cells, caller),
              },
              caller,
            ),
          ),
        inputSchema: row.extend({ cells: cells.min(1) }),
      }),
    },
  };
}
