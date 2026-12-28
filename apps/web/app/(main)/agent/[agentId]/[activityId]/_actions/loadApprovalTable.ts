"use server";

import { databaseTableSchema } from "@schornio/aibox-package-database/database/_schema";
import { getDatabaseCatalog } from "@schornio/aibox-package-database/database/getDatabaseCatalog";
import { getWorkspaceClaims } from "../../../../../_models/getWorkspaceClaims";
import { hasPermission } from "@/lib/hasPermission";
import { serverActionClient } from "@/lib/serverActionClient";
import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";

// Only resolve display names the viewer could read in the database catalog.
// The worker authorizes the operation separately when it consumes the approval.
export const loadApprovalTable = serverActionClient
  .inputSchema(databaseTableSchema)
  .action(async ({ parsedInput: { databaseId, tableId } }) => {
    const supabase = await createSupabaseServerClient();
    const [[database], { claims }] = await Promise.all([
      getDatabaseCatalog({ supabase }, [databaseId]),
      getWorkspaceClaims(),
    ]);
    const workspace = claims.find(
      (entry) => entry.id === database?.workspaceId,
    );
    const table = database?.tables.find((entry) => entry.id === tableId);
    if (
      !database ||
      !table ||
      !hasPermission({ claim: workspace?.claim, permission: "user" })
    )
      return null;
    return { databaseName: database.name, tableName: table.name };
  });
