"use server";

import { undoDatabaseChangeSchema } from "@schornio/aibox-package-database/database/_schema";
import { isDatabaseError } from "@schornio/aibox-package-database/database/_errors";
import { getDatabaseContext } from "../../../../../_models/getDatabaseContext";
import { revalidatePath } from "next/cache";
import { returnValidationErrors } from "next-safe-action";
import { undoDatabaseChange as run } from "@schornio/aibox-package-database/database/undoDatabaseChange";
import { serverActionClient } from "@/lib/serverActionClient";

export const undoDatabaseChange = serverActionClient
  .inputSchema(undoDatabaseChangeSchema)
  .action(async ({ parsedInput }) => {
    const { databaseId, scope } = parsedInput;
    await run(
      parsedInput,
      await getDatabaseContext(
        { databaseId },
        scope === "columns" ? "workspace" : "editor",
      ),
    ).catch((error: unknown) => {
      if (error instanceof Error && isDatabaseError(error.message))
        returnValidationErrors(undoDatabaseChangeSchema, {
          changeId: { _errors: [error.message] },
        });
      throw error;
    });
    revalidatePath(`/app/databases/${databaseId}`);
  });
