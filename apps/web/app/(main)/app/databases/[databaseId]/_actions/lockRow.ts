"use server";

import {
  databaseColumnTargetSchema,
  lockRowSchema,
} from "@schornio/aibox-package-database/database/_schema";
import { getDatabaseContext } from "../../../../../_models/getDatabaseContext";
import { revalidatePath } from "next/cache";
import { lockRow as run } from "@schornio/aibox-package-database/database/lockRow";
import { serverActionClient } from "@/lib/serverActionClient";
import { z } from "zod";

export const lockRow = serverActionClient
  .inputSchema(
    lockRowSchema.extend({
      columnId: databaseColumnTargetSchema.shape.columnId.optional(),
      resumeAs: z.uuid().optional(),
      timeColumnId: databaseColumnTargetSchema.shape.columnId.optional(),
    }),
  )
  .action(async ({ parsedInput }) => {
    const { columnId, timeColumnId, resumeAs, ...row } = parsedInput;
    const context = await getDatabaseContext(
      { databaseId: row.databaseId },
      "editor",
    );
    if (resumeAs && (!row.lockToken || resumeAs !== context.userId))
      throw new Error("NOT_AUTHORIZED");
    const result = await run(row, context).catch((error: unknown) => {
      // Only a deliberate resume may replace an expired lease. Both
      // attempts check current row access and respect other editors' locks.
      if (
        !resumeAs ||
        !(error instanceof Error) ||
        error.message !== "DATABASE_ROW_LOCKED"
      )
        throw error;
      const { databaseId, tableId, rowId } = row;
      return run({ databaseId, rowId, tableId }, context);
    });
    if (row.lockToken !== result.lockToken)
      revalidatePath(`/app/databases/${parsedInput.databaseId}`);
    // The row editor needs the caller-visible values read under the lock.
    // Renewals only need the token. Cell edits keep their narrower response.
    if (!columnId) {
      if (row.lockToken && !resumeAs) return { lockToken: result.lockToken };
      return { lockToken: result.lockToken, values: result.values };
    }
    return {
      lockToken: result.lockToken,
      value: result.values[columnId] ?? null,
      ...(timeColumnId && { timeValue: result.values[timeColumnId] ?? null }),
    };
  });
