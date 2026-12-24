"use client";

import { AlertCircle, LoaderCircle, RotateCw } from "lucide-react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@schornio/aibox-package-ui/components/empty";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { useT } from "next-i18next/client";

export function DatabaseLoadState({ onRetry }: { onRetry?: () => void }) {
  const { t } = useT("databaseTable");
  return (
    <Empty className="min-h-64">
      {onRetry ? (
        <>
          <EmptyHeader role="alert">
            <EmptyMedia variant="icon">
              <AlertCircle aria-hidden />
            </EmptyMedia>
            <EmptyTitle>{t("errorLoadingTable")}</EmptyTitle>
          </EmptyHeader>
          <Button variant="outline" onClick={onRetry}>
            <RotateCw aria-hidden />
            {t("labelRetry")}
          </Button>
        </>
      ) : (
        <EmptyHeader role="status" className="text-muted-foreground">
          <LoaderCircle
            aria-hidden
            className="size-5 motion-safe:animate-spin"
          />
          <EmptyDescription>{t("descriptionConnecting")}</EmptyDescription>
        </EmptyHeader>
      )}
    </Empty>
  );
}
