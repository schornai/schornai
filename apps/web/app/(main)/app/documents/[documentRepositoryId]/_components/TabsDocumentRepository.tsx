"use client";

import { Eye, File, Info, Search } from "lucide-react";
import {
  TabsMainList,
  TabsMainTriggerBase,
} from "../../../../../_components/TabsMain";
import Link from "next/link";
import { useT } from "next-i18next/client";
import { useSearchParams } from "next/navigation";
import { storageViewQuery } from "@/lib/storageViewQuery";
import type { getRepositoryHtmlPreview } from "../../../../../_models/getRepositoryHtmlPreview";

export function TabsDocumentRepository({
  documentRepositoryId,
  hasFulltextSearch,
  pathSegment,
  preview,
}: {
  documentRepositoryId: string;
  hasFulltextSearch?: boolean;
  pathSegment: "files" | "search" | "info";
  preview?: ReturnType<typeof getRepositoryHtmlPreview>;
}) {
  const { t } = useT("documentRepository", {
    keyPrefix: "_components.TabsDocumentRepository",
  });
  const searchParams = useSearchParams();
  const { fileQuery, folderQuery } = storageViewQuery(
    pathSegment === "files" ? searchParams : undefined,
    true,
  );
  const folderHref =
    preview?.folderHref ?? `/app/documents/${documentRepositoryId}/files`;

  return (
    <TabsMainList className="mb-6" stickyTop>
      {preview && (
        <TabsMainTriggerBase
          nativeButton={false}
          render={
            <Link href={`${preview.fileHref}${fileQuery}`}>
              <Eye /> {t("tabPreview")}
            </Link>
          }
        />
      )}
      <TabsMainTriggerBase
        isCurrentView={pathSegment === "files"}
        nativeButton={false}
        render={
          <Link href={`${folderHref}${folderQuery}`}>
            <File /> {t("tabFiles")}
          </Link>
        }
      />

      {hasFulltextSearch ? (
        <TabsMainTriggerBase
          isCurrentView={pathSegment === "search"}
          nativeButton={false}
          render={
            <Link href={`/app/documents/${documentRepositoryId}/search`}>
              <Search /> {t("tabSearch")}
            </Link>
          }
        />
      ) : undefined}

      <TabsMainTriggerBase
        isCurrentView={pathSegment === "info"}
        nativeButton={false}
        render={
          <Link href={`/app/documents/${documentRepositoryId}/info`}>
            <Info /> {t("tabInfo")}
          </Link>
        }
      />
    </TabsMainList>
  );
}
