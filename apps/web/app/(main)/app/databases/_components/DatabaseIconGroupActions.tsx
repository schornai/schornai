"use client";
import { Database, Info, Pencil } from "lucide-react";
import {
  ResourceActionButton,
  type ResourceActionDisplay,
  ResourceActions,
  ResourceFavorite,
} from "../../../_components/ResourceActions";
import type { DatabaseSummary } from "@schornio/aibox-package-database/database/_types";
import type { ReactNode } from "react";
import type { SettingFavorites } from "../../../../_models/currentUserConfigFavorites";
import type { WorkspaceClaim } from "../../../../_models/getWorkspaceClaims";
import { hasPermission } from "@/lib/hasPermission";
import { useT } from "next-i18next/client";

export function DatabaseIconGroupActions({
  database,
  display = "icons",
  favorites,
  packageActions,
  workspace,
}: {
  database: DatabaseSummary;
  display?: ResourceActionDisplay;
  favorites?: SettingFavorites;
  packageActions?: ReactNode;
  workspace?: WorkspaceClaim;
}) {
  const { t } = useT("database");
  const path = `/app/databases/${database.id}`;
  return (
    <ResourceActions
      display={display}
      packageActions={packageActions}
      primary={
        display === "buttons" && (
          <ResourceActionButton
            display={display}
            href={path}
            label={t("labelOpen")}
          >
            <Database />
          </ResourceActionButton>
        )
      }
      edit={
        hasPermission({
          claim: workspace?.claim,
          permission: "workspace-admin",
        }) && (
          <ResourceActionButton
            display={display}
            href={`${path}/edit`}
            label={t("labelEdit")}
          >
            <Pencil />
          </ResourceActionButton>
        )
      }
      info={
        <ResourceActionButton
          display={display}
          href={`${path}/info`}
          label={t("labelInfo")}
        >
          <Info />
        </ResourceActionButton>
      }
      favorite={
        <ResourceFavorite
          display={display}
          type="database"
          id={database.id}
          favorites={favorites}
          addLabel={t("labelAddFavorite")}
          removeLabel={t("labelRemoveFavorite")}
        />
      }
    />
  );
}
