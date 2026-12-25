"use server";
import { getDatabaseContext } from "../../../../_models/getDatabaseContext";
import { revalidatePath } from "next/cache";
import { saveDatabase as save } from "@schornio/aibox-package-database/database/saveDatabase";
import { saveDatabaseSchema } from "@schornio/aibox-package-database/database/_schema";
import { serverActionClient } from "@/lib/serverActionClient";

export const saveDatabase = serverActionClient
  .inputSchema(saveDatabaseSchema)
  .action(async ({ parsedInput }) => {
    const target = parsedInput.id
      ? { databaseId: parsedInput.id }
      : { workspaceId: parsedInput.workspaceId };
    const result = await save(
      parsedInput,
      await getDatabaseContext(target, "workspace"),
    );
    revalidatePath("/", "layout");
    return result;
  });
