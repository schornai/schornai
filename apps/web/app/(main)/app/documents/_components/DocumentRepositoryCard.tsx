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
import type {
  DocumentFavoriteTarget,
  SettingFavorites,
} from "@schornio/aibox-package-database/config/favoritesSchema";
import { File, FolderOpen } from "lucide-react";
import type { AIModel } from "@schornio/aibox-package-database/aiModel/_types";
import type { DocumentRepository } from "@schornio/aibox-package-database/documentRepositories/_types";
import { DocumentRepositoryIconGroupActions } from "./DocumentRepositoryIconGroupActions";
import { DocumentRepositoryIconGroupInfos } from "./DocumentRepositoryIconGroupInfos";
import type { Transcriber_new } from "@schornio/aibox-package-database/transcriber/_types";
import type { WorkspaceClaim } from "../../../../_models/getWorkspaceClaims";
import { documentAppPath } from "@schornio/aibox-package-utils/appPaths";
import { documentFavoriteLabel } from "@/lib/documentRepositoryFavorite";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";

export function DocumentRepositoryCard({
  preview = false,
  documentRepository,
  embeddingModel,
  favorites,
  target,
  transcriber,
  workspace,
}: {
  preview?: boolean;
  documentRepository?: Partial<DocumentRepository>;
  embeddingModel?: AIModel;
  favorites?: SettingFavorites;
  target?: DocumentFavoriteTarget;
  transcriber?: Transcriber_new;
  workspace?: WorkspaceClaim;
}) {
  const router = useRouter();
  const { t } = useT("documentRepository", {
    keyPrefix: "_components.DocumentRepositoryCard",
  });
  const id = documentRepository?.id;
  const path = target?.filePath ?? target?.folderPath;
  const pathLabel =
    path && documentRepository?.name
      ? documentFavoriteLabel(documentRepository.name, path, target?.fileTitle)
      : undefined;

  return (
    <CardApp appColor={documentRepository?.color}>
      <CardAppHeader>
        {target?.filePath ? <File /> : <FolderOpen />}
        {target?.filePath
          ? t("labelFile")
          : target?.folderPath
            ? t("labelFolder")
            : t("labelType")}
      </CardAppHeader>
      <CardAppMain
        render={
          id && !preview ? (
            <button
              title={pathLabel?.tooltip}
              onClick={() => router.push(documentAppPath(id, path))}
            />
          ) : undefined
        }
      >
        <CardAppAvatar
          fallback={documentRepository?.name}
          icon={documentRepository?.icon}
        />

        <CardAppContent>
          <CardAppName>
            {pathLabel?.name ?? documentRepository?.name}
          </CardAppName>
          <CardAppDescription>
            {pathLabel?.parent ?? documentRepository?.description}
          </CardAppDescription>
        </CardAppContent>
      </CardAppMain>
      <CardAppFooter>
        <DocumentRepositoryIconGroupInfos
          documentRepository={documentRepository}
          embeddingModel={embeddingModel}
          transcriber={transcriber}
          workspace={workspace}
        />
        {!preview && (
          <DocumentRepositoryIconGroupActions
            documentRepository={documentRepository}
            favorites={favorites}
            target={target}
            workspace={workspace}
          />
        )}
      </CardAppFooter>
    </CardApp>
  );
}
