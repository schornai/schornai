"use server";

import { deleteColumnSchema } from "@schornio/aibox-package-database/database/_schema";
import { getDatabaseContext } from "../../../../../_models/getDatabaseContext";
import { revalidatePath } from "next/cache";
import { returnValidationErrors } from "next-safe-action";
import { deleteColumn as run } from "@schornio/aibox-package-database/database/deleteColumn";
import { serverActionClient } from "@/lib/serverActionClient";

export const deleteColumn = serverActionClient
  .inputSchema(deleteColumnSchema)
  .action(async ({ parsedInput }) => {
    await run(
      parsedInput,
      await getDatabaseContext(
        { databaseId: parsedInput.databaseId },
        "workspace",
      ),
    ).catch((error: unknown) => {
      if (error instanceof Error && error.message === "DATABASE_CHANGED")
        returnValidationErrors(deleteColumnSchema, {
          expectedColumn: { _errors: [error.message] },
        });
      throw error;
    });
    revalidatePath(`/app/databases/${parsedInput.databaseId}`);
  });
