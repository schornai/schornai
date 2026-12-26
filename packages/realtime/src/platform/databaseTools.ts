import type { PlatformContext, platformRegistry } from "./registry.ts";
import {
  addRowSchema,
  addTableSchema,
  databaseTableSchema,
  deleteColumnSchema,
  deleteDatabaseSchema,
  deleteRowSchema,
  getDatabaseChangesSchema,
  saveColumnSchema,
  saveDatabaseSchema,
  setTableRowAccessSchema,
  undoDatabaseChangeSchema,
  updateRowSchema,
} from "@schornio/aibox-database/database/_schema";
import {
  databaseKanbanOrderSchema,
  deleteDatabaseViewSchema,
  moveDatabaseRowSchema,
  moveKanbanCardSchema,
  saveDatabaseViewSchema,
  setDatabaseKanbanColumnsSchema,
} from "@schornio/aibox-database/database/views";
import {
  readDatabaseRows,
  readDatabaseRowsHint,
  readDatabaseRowsSchema,
  tableLinkHint,
} from "../tools/readDatabaseRows.ts";
import { addRow } from "@schornio/aibox-database/database/addRow";
import { addTable } from "@schornio/aibox-database/database/addTable";
import { databaseAppPath } from "@schornio/aibox-package-utils/appPaths";
import { deleteColumn } from "@schornio/aibox-database/database/deleteColumn";
import { deleteDatabase } from "@schornio/aibox-database/database/deleteDatabase";
import { deleteDatabaseView } from "@schornio/aibox-database/database/deleteDatabaseView";
import { deleteRow } from "@schornio/aibox-database/database/deleteRow";
import { downloadDatabaseAttachmentChunk } from "@schornio/aibox-database/database/downloadDatabaseAttachmentChunk";
import { getDatabase } from "@schornio/aibox-database/database/getDatabase";
import { getDatabaseChanges } from "@schornio/aibox-database/database/getDatabaseChanges";
import { getDatabaseKanbanColumns } from "@schornio/aibox-database/database/getDatabaseKanbanColumns";
import { getDatabaseKanbanOrder } from "@schornio/aibox-database/database/getDatabaseKanbanOrder";
import { getDatabases } from "@schornio/aibox-database/database/getDatabases";
import { moveDatabaseRow } from "@schornio/aibox-database/database/moveDatabaseRow";
import { notifyDatabaseChange } from "../documents/database/notifyDatabaseChange.ts";
import { requireDatabaseAccess } from "@schornio/aibox-database/database/requireDatabaseAccess";
import { saveColumn } from "@schornio/aibox-database/database/saveColumn";
import { saveDatabase } from "@schornio/aibox-database/database/saveDatabase";
import { saveDatabaseView } from "@schornio/aibox-database/database/saveDatabaseView";
import { setDatabaseKanbanColumns } from "@schornio/aibox-database/database/setDatabaseKanbanColumns";
import { setTableRowAccess } from "@schornio/aibox-database/database/setTableRowAccess";
import { undoDatabaseChange } from "@schornio/aibox-database/database/undoDatabaseChange";
import { updateRow } from "@schornio/aibox-database/database/updateRow";
import { uploadDatabaseAttachment } from "@schornio/aibox-database/database/uploadDatabaseAttachment";
import { z } from "zod";

const cellFormat =
  "Values are keyed by column UUID. Use numbers for percentages (25 for 25%), duration in seconds and ratings. Use booleans for checkboxes, YYYY-MM-DD for dates, HH:mm or HH:mm:ss for times, option text or an array of option texts for select, target row UUID for links, uploaded attachment arrays for files, and null to clear. A date with timeColumnId uses two separate cells. To change both, send both values in one operation.";

const rowAccess =
  'rowAccess requires userRead, editorRead and editorWrite. Each rule has mode "all", "none", "own" (creator) or "filter" with nonempty filters as in platform_database_rows. Only in access rules, use isCurrentUser/isNotCurrentUser without value on columnId "$owner" or a text column containing an account ID. Editor writes must also satisfy editorRead, both before and after the change. Administrators bypass row rules. Only administrators receive the full rules. Others receive accessModes without comparisons. Legacy ownRowsOnly and editorsReadOnly apply only without rowAccess.';
const writeAccess =
  "See platform_database_read for rowAccess. Editors must satisfy editorRead and editorWrite on old and new values. With editorsReadOnly only administrators can write.";

async function rowResult(
  { databaseId, tableId }: z.infer<typeof databaseTableSchema>,
  operation: Promise<{ id: string }>,
) {
  const { id } = await operation;
  return { appUrl: databaseAppPath(databaseId, tableId), id };
}

export function addDatabaseTools(
  context: PlatformContext,
  { add }: ReturnType<typeof platformRegistry>,
) {
  const writeOptions = () => ({ ...context, notifyDatabaseChange });
  const moveRow =
    (requiredViewKind: "kanban" | "gantt") =>
    async (input: z.infer<typeof moveDatabaseRowSchema>) => {
      const { id } = await moveDatabaseRow(input, {
        ...writeOptions(),
        requiredViewKind,
      });
      return {
        appUrl: databaseAppPath(input.databaseId, input.tableId, input.viewId),
        id,
      };
    };
  add(
    "platform_databases_list",
    "List accessible workspace databases. For links, use each database's root-relative appUrl unchanged.",
    "user",
    true,
    z.object({}),
    async () =>
      (await getDatabases(context)).map((database) => ({
        ...database,
        appUrl: databaseAppPath(database.id),
      })),
  );
  add(
    "platform_database_read",
    `Get table IDs, access modes (full rules only for administrators), column definitions and shared views for a database. Use platform_database_rows for contents, including the targetTableId of a Kanban link column to enumerate its lanes. For links, use the database or table appUrl unchanged. ${rowAccess}`,
    "user",
    true,
    deleteDatabaseSchema,
    async ({ databaseId }) => {
      const database = await getDatabase(databaseId, context, {
        schemaOnly: true,
      });
      return {
        ...database,
        appUrl: databaseAppPath(database.id),
        tables: database.tables.map((table) => ({
          ...table,
          appUrl: databaseAppPath(database.id, table.id),
          views: table.views?.map((view) => ({
            ...view,
            appUrl: databaseAppPath(database.id, table.id, view.id),
          })),
        })),
      };
    },
  );
  add(
    "platform_database_rows",
    `Read a table page. ${readDatabaseRowsHint}`,
    "user",
    true,
    readDatabaseRowsSchema,
    (input) => readDatabaseRows(input, context),
  );
  add(
    "platform_database_kanban_order",
    "Read shared Kanban column and card order. Use viewId from platform_database_read. columnOrder contains every visible lane, including empty lanes. A lane is an option text, linked row UUID or null for unassigned. Read the targetTableId with platform_database_rows for linked labels. Group rowIds by the groupColumnId cell from platform_database_rows. Missing or null cells appear unassigned. Follow nextOffset for more rowIds. Only rowIds are paged.",
    "user",
    true,
    databaseKanbanOrderSchema.extend({
      limit: readDatabaseRowsSchema.shape.limit,
      offset: readDatabaseRowsSchema.shape.offset,
    }),
    async ({ limit = 100, offset = 0, ...target }) => {
      const { databaseId, tableId, viewId } = target;
      await requireDatabaseAccess(databaseId, "user", context);
      const [ids, columnOrder] = await Promise.all([
        getDatabaseKanbanOrder(target, context),
        getDatabaseKanbanColumns(target, context),
      ]);
      return {
        appUrl: databaseAppPath(databaseId, tableId, viewId),
        columnOrder,
        nextOffset: offset + limit < ids.length ? offset + limit : undefined,
        rowIds: ids.slice(offset, offset + limit),
      };
    },
  );
  add(
    "platform_database_kanban_move",
    `Reorder one unlocked card within a lane or move it to another lane. In expectedValues and values use the board's groupColumnId as the only key, with the old and new lane respectively. Use option text for select, a visible target row UUID for link, or null for unassigned. Use the same value to reorder. Set beforeRowId to the next visible card in the destination lane or null to append. The order is shared on this board. Changing lanes updates the source row. ${writeAccess}`,
    "editor",
    false,
    moveKanbanCardSchema,
    moveRow("kanban"),
  );
  add(
    "platform_database_gantt_move",
    `Move or resize one scheduled, unlocked Gantt task. Use viewId, startColumnId and endColumnId from platform_database_read. Pass the original start, end or duration, and all linked time cells in expectedValues, keyed by column UUID. Use null for missing cells. Supply only changed schedule cells in values. Dates use YYYY-MM-DD, times HH:mm or HH:mm:ss, durations nonnegative integer seconds. An end date without a time includes that entire day. Moving a task does not reschedule dependent tasks. ${writeAccess}`,
    "editor",
    false,
    moveDatabaseRowSchema.omit({ beforeRowId: true }),
    moveRow("gantt"),
  );
  add(
    "platform_database_changes",
    "Read changes to this table, newest first, including previous values, users and agents. Editors can read history for all or own rows according to editorRead. Filtered or disabled editor reads reserve history and undo for administrators. Set offset and limit to page results. Use the change id to undo a single operation.",
    "editor",
    true,
    getDatabaseChangesSchema,
    (input) => getDatabaseChanges(input, context),
  );
  // Keep the approval level tied to the tool, even if a model supplies a different scope.
  const undo = undoDatabaseChangeSchema.omit({ scope: true });
  add(
    "platform_database_row_undo",
    `Undo one row change from platform_database_changes. Unrelated later edits remain. Conflicting edits and locks prevent undo. ${writeAccess}`,
    "editor",
    false,
    undo,
    (input) => undoDatabaseChange({ ...input, scope: "rows" }, writeOptions()),
  );
  add(
    "platform_database_column_undo",
    "Undo one column change from platform_database_changes if compatible with the current table and its values.",
    "workspace",
    false,
    undo,
    (input) =>
      undoDatabaseChange({ ...input, scope: "columns" }, writeOptions()),
  );

  // Lock tokens belong to the editing session in the grid. Tool mutations
  // are atomic and must never take over, renew or release that session.
  add(
    "platform_database_row_add",
    `Insert one row. Omitted columns use their defaults. ${writeAccess} ${tableLinkHint} ${cellFormat}`,
    "editor",
    false,
    addRowSchema,
    (input) => rowResult(input, addRow(input, writeOptions())),
  );
  add(
    "platform_database_row_update",
    `Patch only specified cells of an unlocked row. ${writeAccess} ${tableLinkHint} ${cellFormat}`,
    "editor",
    false,
    updateRowSchema.omit({ lockToken: true }),
    (input) => rowResult(input, updateRow(input, writeOptions())),
  );
  add(
    "platform_database_row_delete",
    `Remove one unlocked row. Its change remains in the table history. ${writeAccess} ${tableLinkHint}`,
    "editor",
    false,
    deleteRowSchema,
    (input) => rowResult(input, deleteRow(input, writeOptions())),
  );

  add(
    "platform_database_save",
    "Create a workspace database or update its settings by supplying its id. The workspace cannot be changed. For links, use the returned database appUrl unchanged.",
    "workspace",
    false,
    saveDatabaseSchema,
    async (input) => {
      const { id } = await saveDatabase(input, writeOptions());
      return { appUrl: databaseAppPath(id), id };
    },
  );
  add(
    "platform_database_delete",
    "Permanently delete the database and all of its tables and rows.",
    "workspace",
    false,
    deleteDatabaseSchema,
    (input) => deleteDatabase(input, writeOptions()),
  );
  add(
    "platform_database_table_add",
    `Create an empty table. Defaults to shared access. Only $owner is available for filters before adding columns. ${rowAccess} ${tableLinkHint}`,
    "workspace",
    false,
    addTableSchema,
    async (input) => {
      const { id } = await addTable(input, writeOptions());
      return { appUrl: databaseAppPath(input.databaseId, id), id };
    },
  );
  add(
    "platform_database_view_save",
    "Create a shared view of a table, or update one by including its full original expectedView from platform_database_read. Use column IDs in this table. Calendar needs a date (linked time is automatic). Kanban uses groupColumnId for a single-choice select or a link column. Each visible target row of a link becomes a lane, including rows with no cards. Timeline and Gantt need a start date and a different end date or duration. Gantt optionally uses progressColumnId (percent) and predecessorColumnId (a link targeting this same table). Each task links to its predecessor. Use platform_database_row_update for calendar entries or predecessor links, platform_database_kanban_move for cards and platform_database_gantt_move for scheduled tasks.",
    "workspace",
    false,
    saveDatabaseViewSchema,
    async (input) => {
      const { id } = await saveDatabaseView(input, writeOptions());
      return {
        appUrl: databaseAppPath(input.databaseId, input.tableId, id),
        id,
      };
    },
  );
  add(
    "platform_database_kanban_columns",
    "Reorder the shared columns of one Kanban view. Use viewId and groupColumnId from platform_database_read. Pass the original columnOrder from platform_database_kanban_order as expectedOrder. Supply the same entries exactly once in order, including null for unassigned. This leaves cards, select options and linked rows unchanged.",
    "workspace",
    false,
    setDatabaseKanbanColumnsSchema,
    async (input) => {
      const { id } = await setDatabaseKanbanColumns(input, writeOptions());
      return {
        appUrl: databaseAppPath(input.databaseId, input.tableId, id),
        id,
      };
    },
  );
  add(
    "platform_database_view_delete",
    "Delete one shared view without changing rows or columns. Supply its full original expectedView from platform_database_read.",
    "workspace",
    false,
    deleteDatabaseViewSchema,
    (input) => rowResult(input, deleteDatabaseView(input, writeOptions())),
  );
  add(
    "platform_database_table_row_access",
    `Replace rowAccess in full or patch legacy flags on a legacy table. Never mix the two formats. ${rowAccess} ${tableLinkHint}`,
    "workspace",
    false,
    setTableRowAccessSchema,
    (input) => rowResult(input, setTableRowAccess(input, writeOptions())),
  );
  add(
    "platform_database_column_save",
    "Create a column without column.id or expectedColumn. To update, include column.id and supply the complete unmodified definition from platform_database_read as expectedColumn. A concurrent change requires a fresh read and review. Provide options for select and a targetTableId in this database for link. For dates, set column.timeColumnId to an unpaired time column in this table or supply newTimeColumnName at the top level to create one. Omit both to unlink without deleting values. New currency columns default to EUR and fixedDecimals 2. On update, omit fixedDecimals to disable fixed precision. Set useGrouping to false to hide thousands separators in number, currency or percent columns (e.g. years). Scale 3/6/9 displays thousands/millions/billions.",
    "workspace",
    false,
    saveColumnSchema,
    ({ column, ...target }) =>
      saveColumn(
        {
          ...target,
          column:
            column.type === "currency" && !column.id
              ? { currency: "EUR", fixedDecimals: 2, ...column }
              : column,
        },
        writeOptions(),
      ),
  );
  add(
    "platform_database_column_delete",
    "Remove a column and all its cell values. Supply columnId and the complete unmodified definition from platform_database_read as expectedColumn. A concurrent change requires a fresh read and review. A paired date or time column remains with its own values.",
    "workspace",
    false,
    deleteColumnSchema,
    (input) => deleteColumn(input, writeOptions()),
  );

  add(
    "platform_database_attachment_upload",
    `Upload up to 1 MiB to an attachment column. Save the returned metadata in the cell's array with a row operation. ${writeAccess}`,
    "editor",
    false,
    databaseTableSchema.extend({
      base64: z.base64().min(4).max(1_398_104),
      columnId: z.uuid(),
      fileName: z.string().min(1).max(255),
      mimeType: z.string().min(1).max(255),
    }),
    ({ fileName, mimeType, base64, ...target }) => {
      const bytes = Buffer.from(base64, "base64");
      if (bytes.length > 1024 * 1024) throw new Error("FILE_TOO_LARGE");
      const file = new File([bytes], fileName, { type: mimeType });
      return uploadDatabaseAttachment({ ...target, file }, context);
    },
  );
  add(
    "platform_database_attachment_download",
    "Download an attachment by its path from a row. Decode each base64 chunk separately. Follow nextOffset in bytes for the next chunk.",
    "user",
    true,
    databaseTableSchema.extend({
      offset: z.int().nonnegative().optional(),
      path: z.string().min(1).max(160),
    }),
    async (input) => {
      const { bytes, ...metadata } = await downloadDatabaseAttachmentChunk(
        input,
        context,
      );
      return { ...metadata, base64: Buffer.from(bytes).toString("base64") };
    },
  );
}
