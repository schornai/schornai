import { DatabaseList } from "./_components/DatabaseList";
import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import { getCurrentUserConfigFavorites } from "../../../_models/currentUserConfigFavorites";
import { getDatabases } from "@schornio/aibox-package-database/database/getDatabases";
import { getGroupSortViewPreferences } from "@/lib/groupSortView/model";
import { getWorkspaceClaims } from "../../../_models/getWorkspaceClaims";

export default async function Page() {
  const supabase = await createSupabaseServerClient();
  const [
    databases,
    { favorites, showInSidebar, version },
    preferences,
    { claims },
  ] = await Promise.all([
    getDatabases({ supabase }),
    getCurrentUserConfigFavorites(),
    getGroupSortViewPreferences("/app/databases"),
    getWorkspaceClaims(),
  ]);
  return (
    <DatabaseList
      databases={databases}
      favorites={{ favorites, showInSidebar, version }}
      preferences={preferences}
      workspaces={claims}
    />
  );
}
