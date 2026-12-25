"use server";

import { getDatabaseChangesSchema } from "@schornio/aibox-package-database/database/_schema";
import { getDatabaseContext } from "../../../../../_models/getDatabaseContext";
import { getDatabaseChanges as read } from "@schornio/aibox-package-database/database/getDatabaseChanges";
import { serverActionClient } from "@/lib/serverActionClient";

const pageSize = 20;

export const getDatabaseChanges = serverActionClient
  .inputSchema(
    getDatabaseChangesSchema.pick({
      databaseId: true,
      tableId: true,
      offset: true,
    }),
  )
  .action(async ({ parsedInput }) => {
    const { databaseId, offset = 0 } = parsedInput;
    const changes = await read(
      { ...parsedInput, limit: pageSize + 1 },
      await getDatabaseContext({ databaseId }, "editor"),
    );
    return {
      changes: changes.slice(0, pageSize),
      newer: offset > 0 ? Math.max(0, offset - pageSize) : undefined,
      older: changes.length > pageSize ? offset + pageSize : undefined,
    };
  });
