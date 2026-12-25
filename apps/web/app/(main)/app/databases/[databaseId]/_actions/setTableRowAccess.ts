"use server";

import { getDatabaseContext } from "../../../../../_models/getDatabaseContext";
import { revalidatePath } from "next/cache";
import { setTableRowAccess as run } from "@schornio/aibox-package-database/database/setTableRowAccess";
import { serverActionClient } from "@/lib/serverActionClient";
import { setTableRowAccessSchema } from "@schornio/aibox-package-database/database/_schema";

export const setTableRowAccess = serverActionClient
  .inputSchema(setTableRowAccessSchema)
  .action(async ({ parsedInput }) => {
    const context = await getDatabaseContext(
      { databaseId: parsedInput.databaseId },
      "workspace",
    );
    await run(parsedInput, context);
    revalidatePath(`/app/databases/${parsedInput.databaseId}`);
  });
