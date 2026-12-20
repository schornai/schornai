"use server";

import {
  deleteColumnSchema,
  lockRowSchema,
} from "@schornio/aibox-package-database/database/_schema";
import { getDatabaseContext } from "../../../../../_models/getDatabaseContext";
import { revalidatePath } from "next/cache";
import { lockRow as run } from "@schornio/aibox-package-database/database/lockRow";
import { serverActionClient } from "@/lib/serverActionClient";

export const lockRow = serverActionClient
  .inputSchema(
    lockRowSchema.extend({
      columnId: deleteColumnSchema.shape.columnId,
      timeColumnId: deleteColumnSchema.shape.columnId.optional(),
    }),
  )
  .action(async ({ parsedInput }) => {
    const { columnId, timeColumnId, ...row } = parsedInput;
    const result = await run(
      row,
      await getDatabaseContext(
        { databaseId: parsedInput.databaseId },
        "editor",
      ),
    );
    revalidatePath(`/app/databases/${parsedInput.databaseId}`);
    return {
      lockToken: result.lockToken,
      value: result.values[columnId] ?? null,
      ...(timeColumnId && { timeValue: result.values[timeColumnId] ?? null }),
    };
  });
