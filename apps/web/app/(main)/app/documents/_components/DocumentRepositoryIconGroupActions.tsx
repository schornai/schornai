"use client";

import type {
  DocumentFavoriteTarget,
  SettingFavorites,
} from "@schornio/aibox-package-database/config/favoritesSchema";
import { File, FolderOpen, Info, Pencil } from "lucide-react";
import {
  ResourceActionButton,
  type ResourceActionDisplay,
  ResourceActions,
} from "../../../_components/ResourceActions";
import type { DocumentRepository } from "@schornio/aibox-package-database/documentRepositories/_types";
import { DocumentRepositoryIconGroupActionFavorite } from "./DocumentRepositoryIconGroupActionFavorite";
import type { ReactNode } from "react";
import type { WorkspaceClaim } from "../../../../_models/getWorkspaceClaims";
import { documentAppPath } from "@schornio/aibox-package-utils/appPaths";
import { hasPermission } from "@/lib/hasPermission";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";

export function DocumentRepositoryIconGroupActions({
  documentRepository,
  favorites,
  target,
  display = "icons",
  packageActions,
  remove,
  workspace,
}: {
  documentRepository?: Partial<DocumentRepository>;
  display?: ResourceActionDisplay;
  packageActions?: ReactNode;
  remove?: ReactNode;
  favorites?: SettingFavorites;
  target?: DocumentFavoriteTarget;
  workspace?: WorkspaceClaim;
}) {
  const router = useRouter();
  const { t } = useT("documentRepository", {
    keyPrefix: "_components.DocumentRepositoryIconGroupActions",
  });
  const path = target?.filePath ?? target?.folderPath;

  return (
    <ResourceActions
      display={display}
      primary={
        <ResourceActionButton
          display={display}
          disabled={!documentRepository?.id}
          onClick={() => {
            if (documentRepository?.id)
              router.push(documentAppPath(documentRepository.id, path));
          }}
          label={
            target?.filePath
              ? t("tooltipFile")
              : target?.folderPath
                ? t("tooltipFolder")
                : t("tooltipFiles")
          }
        >
          {target?.folderPath ? <FolderOpen /> : <File />}
        </ResourceActionButton>
      }
      favorite={
        <DocumentRepositoryIconGroupActionFavorite
          display={display}
          documentRepository={documentRepository}
          favorites={favorites}
          target={target}
        />
      }
      info={
        <ResourceActionButton
          display={display}
          disabled={!documentRepository?.id}
          onClick={() =>
            router.push(`/app/documents/${documentRepository?.id}/info`)
          }
          label={t("tooltipInfo")}
        >
          <Info />
        </ResourceActionButton>
      }
      edit={
        hasPermission({
          claim: workspace?.claim,
          permission: "workspace-admin",
        }) && (
          <ResourceActionButton
            display={display}
            disabled={!documentRepository?.id}
            onClick={() =>
              router.push(`/app/documents/${documentRepository?.id}/edit`)
            }
            label={t("tooltipEdit")}
          >
            <Pencil />
          </ResourceActionButton>
        )
      }
      packageActions={packageActions}
      remove={remove}
    />
  );
}
