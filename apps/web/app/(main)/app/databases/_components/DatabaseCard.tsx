"use client";
import {
  CardApp,
  CardAppAvatar,
  CardAppContent,
  CardAppDescription,
  CardAppFooter,
  CardAppHeader,
  CardAppMain,
  CardAppName,
} from "@schornio/aibox-package-ui/components/card-app";
import { Database, Library } from "lucide-react";
import {
  IconGroup,
  IconGroupInfo,
} from "@schornio/aibox-package-ui/components/icon-group";
import { DatabaseIconGroupActions } from "./DatabaseIconGroupActions";
import type { DatabaseSummary } from "@schornio/aibox-package-database/database/_types";
import Link from "next/link";
import type { SettingFavorites } from "../../../../_models/currentUserConfigFavorites";
import { UserRoleText } from "../../../../_components/UserRoleText";
import type { WorkspaceClaim } from "../../../../_models/getWorkspaceClaims";
import { useT } from "next-i18next/client";

export function DatabaseCard({
  database,
  workspace,
  favorites,
  preview = false,
}: {
  database: DatabaseSummary;
  workspace?: WorkspaceClaim;
  favorites?: SettingFavorites;
  preview?: boolean;
}) {
  const { t } = useT("database");
  return (
    <CardApp appColor={database.color}>
      <CardAppHeader>
        <Database />
        {t("labelType")}
      </CardAppHeader>
      <CardAppMain
        render={
          preview ? undefined : <Link href={`/app/databases/${database.id}`} />
        }
      >
        <CardAppAvatar
          fallback={database.name}
          icon={database.icon ?? { iconName: "database", type: "icon-lucide" }}
        />
        <CardAppContent>
          <CardAppName>{database.name || t("labelNew")}</CardAppName>
          <CardAppDescription>{database.description}</CardAppDescription>
        </CardAppContent>
      </CardAppMain>
      <CardAppFooter>
        <IconGroup>
          <IconGroupInfo
            tooltip={
              workspace ? (
                <>
                  {workspace.name}, <UserRoleText role={workspace.claim} />
                </>
              ) : (
                t("labelPickWorkspace")
              )
            }
          >
            <Library />
          </IconGroupInfo>
        </IconGroup>
        {!preview && (
          <DatabaseIconGroupActions
            database={database}
            workspace={workspace}
            favorites={favorites}
          />
        )}
      </CardAppFooter>
    </CardApp>
  );
}
