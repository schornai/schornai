"use server";

import { getDatabaseContext } from "../../../../../_models/getDatabaseContext";
import { releaseRowSchema } from "@schornio/aibox-package-database/database/_schema";
import { revalidatePath } from "next/cache";
import { releaseRow as run } from "@schornio/aibox-package-database/database/releaseRow";
import { serverActionClient } from "@/lib/serverActionClient";

export const releaseRow = serverActionClient
  .inputSchema(releaseRowSchema)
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
