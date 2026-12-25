import { DatabaseEditor } from "../../_components/DatabaseEditor";
import { getDatabasePageData } from "../../_models/getDatabasePageData";
import { getSystemConfigTheme } from "../../../../../_models/systemConfigTheme";

export default async function Page({
  params,
}: {
  params: Promise<{ databaseId: string }>;
}) {
  const { databaseId } = await params;
  const [{ database, workspace }, theme] = await Promise.all([
    getDatabasePageData(databaseId, true),
    getSystemConfigTheme(),
  ]);
  return (
    <DatabaseEditor initial={database} workspaces={[workspace]} theme={theme} />
  );
}
