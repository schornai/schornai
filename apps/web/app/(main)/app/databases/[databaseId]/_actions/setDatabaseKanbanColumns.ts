"use server";

import { getDatabaseContext } from "../../../../../_models/getDatabaseContext";
import { revalidatePath } from "next/cache";
import { setDatabaseKanbanColumns as run } from "@schornio/aibox-package-database/database/setDatabaseKanbanColumns";
import { serverActionClient } from "@/lib/serverActionClient";
import { setDatabaseKanbanColumnsSchema } from "@schornio/aibox-package-database/database/views";

export const setDatabaseKanbanColumns = serverActionClient
  .inputSchema(setDatabaseKanbanColumnsSchema)
  .action(async ({ parsedInput }) => {
    const result = await run(
      parsedInput,
      await getDatabaseContext(
        { databaseId: parsedInput.databaseId },
        "workspace",
      ),
    );
    revalidatePath(`/app/databases/${parsedInput.databaseId}`);
    return result;
  });
