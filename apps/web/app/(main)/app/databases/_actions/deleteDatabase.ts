"use server";
import { deleteDatabaseSchema } from "@schornio/aibox-package-database/database/_schema";
import { getDatabaseContext } from "../../../../_models/getDatabaseContext";
import { deleteDatabase as remove } from "@schornio/aibox-package-database/database/deleteDatabase";
import { revalidatePath } from "next/cache";
import { serverActionClient } from "@/lib/serverActionClient";

export const deleteDatabase = serverActionClient
  .inputSchema(deleteDatabaseSchema)
  .action(async ({ parsedInput }) => {
    await remove(
      parsedInput,
      await getDatabaseContext(parsedInput, "workspace"),
    );
    revalidatePath("/", "layout");
  });
