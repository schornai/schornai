"use server";

import { addRowSchema } from "@schornio/aibox-package-database/database/_schema";
import { getDatabaseContext } from "../../../../../_models/getDatabaseContext";
import { revalidatePath } from "next/cache";
import { addRow as run } from "@schornio/aibox-package-database/database/addRow";
import { serverActionClient } from "@/lib/serverActionClient";

export const addRow = serverActionClient
  .inputSchema(addRowSchema)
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
