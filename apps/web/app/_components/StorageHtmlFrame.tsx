"use client";
import { useEffect, useRef } from "react";
import { useT } from "next-i18next/client";
import { useAction } from "next-safe-action/hooks";
import type { Storage } from "@schornio/aibox-package-database/storage/_types";
import {
  Alert,
  AlertDescription,
} from "@schornio/aibox-package-ui/components/alert";
import { LoaderCircle } from "lucide-react";
import { storageHtmlPreview } from "../_actions/storageHtmlPreview";

export function StorageHtmlFrame({
  storage,
  path,
  className,
}: {
  storage: Extract<Storage, { type: "documentRepository" }>;
  path: string;
  className?: string;
}) {
  const { t } = useT("common", { keyPrefix: "_components.StorageHtmlFrame" });
  const { execute, result, hasErrored } = useAction(storageHtmlPreview);
  const started = useRef<string | null>(null);
  useEffect(() => {
    const key = JSON.stringify([storage, path]);
    if (started.current === key) return;
    started.current = key;
    execute({ storage, path });
  }, [storage, path, execute]);
  if (hasErrored)
    return (
      <Alert variant="destructive">
        <AlertDescription>{t("errorLoad")}</AlertDescription>
      </Alert>
    );
  if (!result.data)
    return (
      <LoaderCircle
        className="m-auto animate-spin"
        aria-label={t("labelLoading")}
      />
    );
  return (
    <iframe
      title={t("labelPreview", { name: path.split("/").at(-1) })}
      className={className}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      src={result.data.url}
    />
  );
}
