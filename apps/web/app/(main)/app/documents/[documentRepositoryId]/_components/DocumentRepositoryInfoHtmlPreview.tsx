"use client";

import {
  Alert,
  AlertDescription,
} from "@schornio/aibox-package-ui/components/alert";
import { FileCode2, Pencil } from "lucide-react";
import { Button } from "@schornio/aibox-package-ui/components/button";
import type { DocumentRepository } from "@schornio/aibox-package-database/documentRepositories/_types";
import { InfoTitle } from "../../../../../_components/InfoTitle";
import Link from "next/link";
import { useT } from "next-i18next/client";

export function DocumentRepositoryInfoHtmlPreview({
  htmlPreview,
  editHref,
}: {
  htmlPreview: NonNullable<DocumentRepository["htmlPreview"]>;
  editHref?: string;
}) {
  const { t } = useT("documentRepository", {
    keyPrefix: "_components.DocumentRepositoryInfoHtmlPreview",
  });
  return (
    <Alert>
      <FileCode2 />
      <InfoTitle>
        <span className="flex-1">{t("labelTitle")}</span>
        {editHref && (
          <Button
            nativeButton={false}
            render={<Link href={editHref} />}
            aria-label={t("labelEditHtmlPreview")}
            size="icon-xs"
            variant="ghost"
          >
            <Pencil />
          </Button>
        )}
      </InfoTitle>
      <AlertDescription className="grid gap-1">
        <strong>
          {htmlPreview.autoOpen ? t("labelActive") : t("labelInactive")}
        </strong>
        <span className="font-mono break-all">
          {htmlPreview.startFiles.join(" → ")}
        </span>
      </AlertDescription>
    </Alert>
  );
}
