"use server";

import { getDatabaseContext } from "../../../../../_models/getDatabaseContext";
import { revalidatePath } from "next/cache";
import { updateRow as run } from "@schornio/aibox-package-database/database/updateRow";
import { serverActionClient } from "@/lib/serverActionClient";
import { updateRowSchema } from "@schornio/aibox-package-database/database/_schema";

export const updateRow = serverActionClient
  .inputSchema(updateRowSchema.required({ lockToken: true }))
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
