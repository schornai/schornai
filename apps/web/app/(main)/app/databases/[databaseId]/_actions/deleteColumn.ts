"use server";

import { deleteColumnSchema } from "@schornio/aibox-package-database/database/_schema";
import { getDatabaseContext } from "../../../../../_models/getDatabaseContext";
import { revalidatePath } from "next/cache";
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
    );
    revalidatePath(`/app/databases/${parsedInput.databaseId}`);
  });
