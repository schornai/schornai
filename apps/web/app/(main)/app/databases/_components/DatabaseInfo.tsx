"use client";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@schornio/aibox-package-ui/components/alert";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { DatabaseCard } from "./DatabaseCard";
import { DatabaseIconGroupActions } from "./DatabaseIconGroupActions";
import type { DatabaseSummary } from "@schornio/aibox-package-database/database/_types";
import { InfoWorkspace } from "../../../../_components/InfoWorkspace";
import { ResourceInfoLayout } from "../../../../_components/ResourceInfoLayout";
import type { SettingFavorites } from "../../../../_models/currentUserConfigFavorites";
import { Users } from "lucide-react";
import type { WorkspaceClaim } from "../../../../_models/getWorkspaceClaims";
import { XRAGObjectActions } from "../../../../_components/xrag/XRAGObjectActions";
import { hasPermission } from "@/lib/hasPermission";
import { useT } from "next-i18next/client";

export function DatabaseInfo({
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
    <ContainerMain>
      <ResourceInfoLayout
        card={
          <DatabaseCard database={database} workspace={workspace} preview />
        }
        actions={
          !preview && (
            <DatabaseIconGroupActions
              database={database}
              workspace={workspace}
              favorites={favorites}
              display="buttons"
              packageActions={
                hasPermission({
                  claim: workspace?.claim,
                  permission: "workspace-admin",
                }) && <XRAGObjectActions kind="database" id={database.id} />
              }
            />
          )
        }
      >
        <InfoWorkspace
          workspace={workspace}
          editable={preview && !database.id}
        />
        <Alert>
          <Users />
          <AlertTitle>{t("labelAccess")}</AlertTitle>
          <AlertDescription>{t("descriptionAccess")}</AlertDescription>
        </Alert>
      </ResourceInfoLayout>
    </ContainerMain>
  );
}
