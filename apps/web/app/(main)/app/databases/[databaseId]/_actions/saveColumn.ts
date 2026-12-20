"use server";

import { getDatabaseContext } from "../../../../../_models/getDatabaseContext";
import { revalidatePath } from "next/cache";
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
    );
    revalidatePath(`/app/databases/${parsedInput.databaseId}`);
  });
