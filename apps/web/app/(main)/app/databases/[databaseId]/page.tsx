import { DatabaseView } from "./_components/DatabaseView";
import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import { getDatabase } from "@schornio/aibox-package-database/database/getDatabase";
import { getGroupSortViewPreferences } from "@/lib/groupSortView/model";
import { getWorkspaceClaims } from "../../../../_models/getWorkspaceClaims";
import { hasPermission } from "@/lib/hasPermission";
import { notFound } from "next/navigation";
import { tryAsync } from "@schornio/aibox-package-utils/tryAsync";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ databaseId: string }>;
  searchParams: Promise<{ table?: string }>;
}) {
  const [{ databaseId }, { table }, supabase, workspaces] = await Promise.all([
    params,
    searchParams,
    createSupabaseServerClient(),
    getWorkspaceClaims(),
  ]);
  const { data: database } = await tryAsync(() =>
    getDatabase(databaseId, { supabase }, { view: { tableId: table } }),
  );
  if (!database) notFound();
  const claim = workspaces.isAdmin
    ? "admin"
    : workspaces.claims.find(({ id }) => id === database.workspaceId)?.claim;
  if (!hasPermission({ claim, permission: "user" })) notFound();
  const canConfigure = hasPermission({ claim, permission: "workspace-admin" });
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
      tableId={active?.id}
      canWrite={hasPermission({ claim, permission: "editor" })}
      canConfigure={canConfigure}
      preferences={preferences}
    />
  );
}
