import "server-only";
import {
  addRowSchema,
  deleteRowSchema,
} from "@schornio/aibox-package-database/database/_schema";
import {
  readDatabaseRows,
  readDatabaseRowsSchema,
} from "@schornio/aibox-realtime/tools/readDatabaseRows";
import type { RowReview } from "@schornio/aibox-package-database/database/_types";
import type { SdkResource } from "./manifest";
import { addRow } from "@schornio/aibox-package-database/database/addRow";
import { deleteRow } from "@schornio/aibox-package-database/database/deleteRow";
import { getDatabaseContext } from "../../app/_models/getDatabaseContext";
import { revalidatePath } from "next/cache";
import { updateRow } from "@schornio/aibox-package-database/database/updateRow";
import { z } from "zod";

type TableResource = Omit<Extract<SdkResource, { type: "table" }>, "access">;
const resource = z.string().min(1).max(128);
const { rowId } = deleteRowSchema.shape;
const { values } = addRowSchema.shape;
const { limit, offset } = readDatabaseRowsSchema.shape;

// Only the manifest supplies target IDs. A frame cannot borrow a grid lock.
export const tableRequestSchema = z.discriminatedUnion("op", [
  z.strictObject({ limit, offset, op: z.literal("table.list"), resource }),
  z.strictObject({ op: z.literal("table.get"), resource, rowId }),
  z.strictObject({ op: z.literal("table.create"), resource, values }),
  z.strictObject({ op: z.literal("table.update"), resource, rowId, values }),
  z.strictObject({ op: z.literal("table.delete"), resource, rowId }),
]);

export async function executeTable(
  request: z.infer<typeof tableRequestSchema>,
  { databaseId, tableId }: TableResource,
  review?: RowReview,
) {
  const target = { databaseId, tableId };
  if (request.op === "table.list" || request.op === "table.get") {
    const { claims, supabase, userId } = await getDatabaseContext(
      { databaseId },
      "user",
    );
    const page = await readDatabaseRows(
      {
        ...target,
        ...(request.op === "table.get"
          ? { limit: 1, rowId: request.rowId }
          : { limit: request.limit ?? 100, offset: request.offset }),
      },
      { rowViewer: { claims, userId }, supabase },
    );
    const rows = page.rows.map(({ rowId, values, ownership }) => ({
      id: rowId,
      ...ownership,
      values,
    }));
    if (request.op === "table.get") return rows[0] ?? null;
    return {
      ...page.rowAccess,
      columns: page.columns.map((column) => {
        const definition = { ...column };
        delete definition.targetTableId;
        return definition;
      }),
      nextOffset: page.nextOffset,
      rows,
    };
  }

  const context = {
    ...(await getDatabaseContext({ databaseId }, "editor")),
    review,
  };
  let result: { id: string };
  switch (request.op) {
    case "table.create":
      result = await addRow({ ...target, values: request.values }, context);
      break;
    case "table.update":
      result = await updateRow(
        { ...target, rowId: request.rowId, values: request.values },
        context,
      );
      break;
    case "table.delete":
      result = await deleteRow({ ...target, rowId: request.rowId }, context);
      break;
  }
  revalidatePath(`/app/databases/${databaseId}`);
  return result;
}
