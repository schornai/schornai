import { DatabaseView } from "./_components/DatabaseView";
import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import { getAuthorizationUser } from "@/lib/platformMcp/getAuthorizationUser";
import { getCurrentUserClaims } from "@schornio/aibox-package-database/user/getCurrentUserClaims";
import { getDatabase } from "@schornio/aibox-package-database/database/getDatabase";
import { getDatabaseRowAccess } from "@schornio/aibox-package-database/database/getDatabaseRowAccess";
import { getDatabaseVisibleRevision } from "@schornio/aibox-package-database/database/getDatabaseVisibleRevision";
import { getGroupSortViewPreferences } from "@/lib/groupSortView/model";
import { hasPermission } from "@/lib/hasPermission";
import { notFound } from "next/navigation";
import { tryAsync } from "@schornio/aibox-package-utils/tryAsync";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ databaseId: string }>;
  searchParams: Promise<{ table?: string; view?: string }>;
}) {
  const [{ databaseId }, { table, view }, supabase] = await Promise.all([
    params,
    searchParams,
    createSupabaseServerClient(),
  ]);
  // Check before loading rows. A concurrent change is then picked up on
  // the next check even if it happens during the initial page load.
  const { data } = await tryAsync(async () => {
    const revision = await getDatabaseVisibleRevision(databaseId, { supabase });
    const [{ claims, user }, signed, database] = await Promise.all([
      getAuthorizationUser(),
      getCurrentUserClaims({ supabaseAuth: supabase.auth }),
      getDatabase(
        databaseId,
        { supabase },
        { view: { tableId: table, viewId: view } },
      ),
    ]);
    return { claims, database, revision, signed, user };
  });
  if (!data) notFound();
  const { claims, database, revision, signed, user } = data;
  const claim =
    claims === "admin"
      ? "admin"
      : claims.find(
          ({ organization_id }) => organization_id === database.workspaceId,
        )?.role;
  if (!hasPermission({ claim, permission: "user" })) notFound();
  // A promoted user may still see a redacted policy through the old session.
  const canConfigure =
    hasPermission({ claim, permission: "workspace-admin" }) &&
    getDatabaseRowAccess(database.workspaceId, signed).workspaceAdmin;
  const active =
    database.tables.find(({ id }) => id === table) ?? database.tables[0];
  const preferences =
    active &&
    (await getGroupSortViewPreferences(
      `/app/databases/${database.id}/${active.id}`,
    ));
  return (
    <DatabaseView
      database={database}
      revision={revision}
      tableId={active?.id}
      viewId={view}
      userId={user.id}
      canWrite={hasPermission({ claim, permission: "editor" })}
      canConfigure={canConfigure}
      preferences={preferences}
    />
  );
}
