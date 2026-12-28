"use server";

import { getDatabaseContext } from "../../../../../_models/getDatabaseContext";
import { moveDatabaseRowSchema } from "@schornio/aibox-package-database/database/views";
import { revalidatePath } from "next/cache";
import { moveDatabaseRow as run } from "@schornio/aibox-package-database/database/moveDatabaseRow";
import { serverActionClient } from "@/lib/serverActionClient";

export const moveDatabaseRow = serverActionClient
  .inputSchema(moveDatabaseRowSchema)
  .action(async ({ parsedInput }) => {
    const result = await run(
      parsedInput,
      await getDatabaseContext(
        { databaseId: parsedInput.databaseId },
        "editor",
      ),
    );
    revalidatePath(`/app/databases/${parsedInput.databaseId}`);
    return result;
  });
