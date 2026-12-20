import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import { getDatabases } from "@schornio/aibox-package-database/database/getDatabases";
import { getWorkspaceClaims } from "../../../../_models/getWorkspaceClaims";
import { hasPermission } from "@/lib/hasPermission";
import { notFound } from "next/navigation";
import { z } from "zod";

export async function getDatabasePageData(
  databaseId: string,
  editable = false,
) {
  if (!z.uuid().safeParse(databaseId).success) notFound();
  const supabase = await createSupabaseServerClient();
  const [[database], { claims }] = await Promise.all([
    getDatabases({ supabase }, [databaseId]),
    getWorkspaceClaims(),
  ]);
  const workspace = claims.find((item) => item.id === database?.workspaceId);
  if (
    !database ||
    !workspace ||
    !hasPermission({
      claim: workspace.claim,
      permission: editable ? "workspace-admin" : "user",
    })
  )
    notFound();
  return { database, workspace };
}
