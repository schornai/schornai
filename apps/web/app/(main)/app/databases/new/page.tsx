import { DatabaseEditor } from "../_components/DatabaseEditor";
import { getSystemConfigTheme } from "../../../../_models/systemConfigTheme";
import { getWorkspaceClaims } from "../../../../_models/getWorkspaceClaims";
import { hasPermission } from "@/lib/hasPermission";
import { initialAppColor } from "@/lib/defaultColors";
import { notFound } from "next/navigation";
export default async function Page() {
  const [{ claims }, theme] = await Promise.all([
    getWorkspaceClaims(),
    getSystemConfigTheme(),
  ]);
  const workspaces = claims.filter((item) =>
    hasPermission({ claim: item.claim, permission: "workspace-admin" }),
  );
  if (!workspaces.length) notFound();
  return (
    <DatabaseEditor
      workspaces={workspaces}
      defaultColor={initialAppColor(theme.colors)}
      theme={theme}
    />
  );
}
