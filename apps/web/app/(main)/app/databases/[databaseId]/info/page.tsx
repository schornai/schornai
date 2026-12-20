import {
  HeaderMain,
  HeaderMainContent,
} from "@schornio/aibox-package-ui/components/header-main";
import { Database } from "lucide-react";
import { DatabaseInfo } from "../../_components/DatabaseInfo";
import { getCurrentUserConfigFavorites } from "../../../../../_models/currentUserConfigFavorites";
import { getDatabasePageData } from "../../_models/getDatabasePageData";

export default async function Page({
  params,
}: {
  params: Promise<{ databaseId: string }>;
}) {
  const { databaseId } = await params;
  const [{ database, workspace }, { version, favorites, showInSidebar }] =
    await Promise.all([
      getDatabasePageData(databaseId),
      getCurrentUserConfigFavorites(),
    ]);
  return (
    <>
      <HeaderMain appColor={database.color}>
        <HeaderMainContent>
          <Database />
          {database.name}
        </HeaderMainContent>
      </HeaderMain>
      <DatabaseInfo
        database={database}
        workspace={workspace}
        favorites={{ favorites, showInSidebar, version }}
      />
    </>
  );
}
