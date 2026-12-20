"use server";

import { deleteRowSchema } from "@schornio/aibox-package-database/database/_schema";
import { getDatabaseContext } from "../../../../../_models/getDatabaseContext";
import { revalidatePath } from "next/cache";
import { deleteRow as run } from "@schornio/aibox-package-database/database/deleteRow";
import { serverActionClient } from "@/lib/serverActionClient";

export const deleteRow = serverActionClient
  .inputSchema(deleteRowSchema)
  .action(async ({ parsedInput }) => {
    await run(
      parsedInput,
      await getDatabaseContext(
        { databaseId: parsedInput.databaseId },
        "editor",
      ),
    );
    revalidatePath(`/app/databases/${parsedInput.databaseId}`);
  });
