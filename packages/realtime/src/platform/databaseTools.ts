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
import { deleteRow } from "@schornio/aibox-database/database/deleteRow";
import { downloadDatabaseAttachmentChunk } from "@schornio/aibox-database/database/downloadDatabaseAttachmentChunk";
import { getDatabase } from "@schornio/aibox-database/database/getDatabase";
import { getDatabaseChanges } from "@schornio/aibox-database/database/getDatabaseChanges";
import { getDatabases } from "@schornio/aibox-database/database/getDatabases";
import { notifyDatabaseChange } from "../documents/database/notifyDatabaseChange.ts";
import { saveColumn } from "@schornio/aibox-database/database/saveColumn";
import { saveDatabase } from "@schornio/aibox-database/database/saveDatabase";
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
    `Get table IDs, access modes (full rules only for administrators), column IDs and definitions for a database. Use platform_database_rows for contents. For links, use the database or table appUrl unchanged. ${rowAccess}`,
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
