"use server";

import { getDatabaseContext } from "../../../../../_models/getDatabaseContext";
import { revalidatePath } from "next/cache";
import { returnValidationErrors } from "next-safe-action";
import { saveColumn as run } from "@schornio/aibox-package-database/database/saveColumn";
import { saveColumnSchema } from "@schornio/aibox-package-database/database/_schema";
import { serverActionClient } from "@/lib/serverActionClient";

export const saveColumn = serverActionClient
  .inputSchema(saveColumnSchema)
  .action(async ({ parsedInput }) => {
    await run(
      parsedInput,
      await getDatabaseContext(
        { databaseId: parsedInput.databaseId },
        "workspace",
      ),
    ).catch((error: unknown) => {
      if (error instanceof Error && error.message === "DATABASE_CHANGED")
        returnValidationErrors(saveColumnSchema, {
          expectedColumn: { _errors: [error.message] },
        });
      throw error;
    });
    revalidatePath(`/app/databases/${parsedInput.databaseId}`);
  });
