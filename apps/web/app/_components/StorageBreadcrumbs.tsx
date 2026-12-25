"use client";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@schornio/aibox-package-ui/components/breadcrumb";
import { isStorageListView, storageViewQuery } from "@/lib/storageViewQuery";
import type { ComponentProps } from "react";
import { FolderOpen } from "lucide-react";
import { Fragment } from "react/jsx-runtime";
import Link from "next/link";
import { resolvePath } from "@schornio/aibox-package-utils/resolvePath";
import { useSearchParams } from "next/navigation";
import { useT } from "next-i18next/client";

function toBreadcrumbs(path: string) {
  const resolvedPath = resolvePath(path);

  if (resolvedPath === "") {
    return [];
  }

  const breadcrumbs: { path: string; segment: string }[] = [];
  const currentPathSegments: string[] = [];
  for (const segment of resolvedPath.split("/")) {
    currentPathSegments.push(encodeURIComponent(segment));
    breadcrumbs.push({ path: currentPathSegments.join("/"), segment });
  }

  return breadcrumbs;
}

export function StorageBreadcrumbs({
  basePathApp,
  path,
  view,
  folder,
  filesOnly,
  compact,
  onNavigate,
}: {
  basePathApp: string;
  path: string;
  view?: string;
  folder?: boolean;
  filesOnly?: boolean;
  compact?: boolean;
  onNavigate?: ComponentProps<typeof Link>["onNavigate"];
}) {
  const { t } = useT("common", {
    keyPrefix: "_components.StorageBreadcrumbs",
  });

  const breadcrumbs = toBreadcrumbs(path);
  const searchParams = useSearchParams();
  const effectiveView = view ?? searchParams.get("view");
  const keepView =
    effectiveView === "columns" ||
    (filesOnly && isStorageListView(effectiveView));
  const { fileQuery, folderQuery } = storageViewQuery(
    keepView ? searchParams : undefined,
    filesOnly,
  );

  return (
    <Breadcrumb className={compact ? "min-w-0 overflow-x-auto" : "mx-auto"}>
      <BreadcrumbList
        className={
          compact
            ? "flex-nowrap gap-1 text-xs [&_a]:truncate [&_li]:min-w-0"
            : undefined
        }
      >
        <BreadcrumbItem className={compact ? "shrink-0" : undefined}>
          <BreadcrumbLink
            title={compact ? t("labelRoot") : undefined}
            render={
              <Link
                onNavigate={onNavigate}
                href={`${basePathApp}${folderQuery}`}
              />
            }
          >
            {compact ? (
              <>
                <FolderOpen className="size-4 @[1080px]/file:hidden" />
                <span className="sr-only @[1080px]/file:not-sr-only">
                  {t("labelRoot")}
                </span>
              </>
            ) : (
              t("labelRoot")
            )}
          </BreadcrumbLink>
        </BreadcrumbItem>
        {breadcrumbs.map(({ path, segment }, index) => (
          <Fragment key={path}>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink
                title={compact ? segment : undefined}
                render={
                  <Link
                    onNavigate={onNavigate}
                    href={`${basePathApp}/${path}${folder || index < breadcrumbs.length - 1 ? folderQuery : fileQuery}`}
                  />
                }
              >
                {segment}
              </BreadcrumbLink>
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
