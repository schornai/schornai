import "server-only";
import type { DatabaseOptions } from "@schornio/aibox-package-database/database/_types";
import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/createSupabaseServiceRoleClient";
import { getAuthorizationUser } from "@/lib/platformMcp/getAuthorizationUser";
import { getDatabases } from "@schornio/aibox-package-database/database/getDatabases";
import { notifyDatabaseChange } from "@schornio/aibox-realtime/documents/database/notifyDatabaseChange";
import { requirePlatformAccess } from "@schornio/aibox-package-database/mcp/platformAccess";

/** Resolve the owning workspace through RLS before enabling privileged writes. */
export async function getDatabaseContext(
  target: { databaseId: string } | { workspaceId: string },
  required: "user" | "editor" | "workspace",
): Promise<DatabaseOptions> {
  const { user, claims } = await getAuthorizationUser();
  const supabase = await createSupabaseServerClient();
  const workspaceId =
    "databaseId" in target
      ? (await getDatabases({ supabase }, [target.databaseId]))[0]?.workspaceId
      : target.workspaceId;
  if (!workspaceId) throw new Error("NOT_AUTHORIZED");
  requirePlatformAccess(claims, "admin", required, workspaceId);
  return {
    claims,
    notifyDatabaseChange,
    supabase,
    supabaseServiceRole: createSupabaseServiceRoleClient(),
    userId: user.id,
  };
}
