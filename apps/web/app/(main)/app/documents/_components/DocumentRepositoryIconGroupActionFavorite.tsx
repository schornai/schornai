"use client";

import type {
  DocumentFavoriteTarget,
  SettingFavorites,
} from "@schornio/aibox-package-database/config/favoritesSchema";
import {
  type ResourceActionDisplay,
  ResourceFavorite,
} from "../../../_components/ResourceActions";
import type { DocumentRepository } from "@schornio/aibox-package-database/documentRepositories/_types";
import { useT } from "next-i18next/client";

export function DocumentRepositoryIconGroupActionFavorite({
  documentRepository,
  favorites,
  target,
  display,
}: {
  documentRepository?: Partial<DocumentRepository>;
  display?: ResourceActionDisplay;
  favorites?: SettingFavorites;
  target?: DocumentFavoriteTarget;
}) {
  const { t } = useT("documentRepository", {
    keyPrefix: "_components.DocumentRepositoryIconGroupActionFavorite",
  });
  const kind = target?.filePath
    ? "File"
    : target?.folderPath !== undefined
      ? "Folder"
      : "";

  return (
    <ResourceFavorite
      display={display}
      type="documentRepository"
      id={documentRepository?.id}
      target={target}
      favorites={favorites}
      addLabel={t(`tooltipAdd${kind}Favorite`)}
      removeLabel={t(`tooltipRemove${kind}Favorite`)}
    />
  );
}
