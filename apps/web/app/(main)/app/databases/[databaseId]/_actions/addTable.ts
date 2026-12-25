"use server";

import { addTableSchema } from "@schornio/aibox-package-database/database/_schema";
import { getDatabaseContext } from "../../../../../_models/getDatabaseContext";
import { revalidatePath } from "next/cache";
import { addTable as run } from "@schornio/aibox-package-database/database/addTable";
import { serverActionClient } from "@/lib/serverActionClient";

export const addTable = serverActionClient
  .inputSchema(addTableSchema)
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
