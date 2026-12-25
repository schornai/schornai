"use client";
import {
  Alert,
  AlertDescription,
} from "@schornio/aibox-package-ui/components/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@schornio/aibox-package-ui/components/alert-dialog";
import { useEffect, useRef, useState } from "react";
import { DatabaseRevisionRoom } from "@/lib/DatabaseRevisionRoom";
import { LoaderCircle } from "lucide-react";
import type { Storage } from "@schornio/aibox-package-database/storage/_types";
import { StorageHtmlSdkApproval } from "./StorageHtmlSdkApproval";
import { StorageHtmlSdkLog } from "./StorageHtmlSdkLog";
import { Subscriptions } from "@/lib/htmlSdk/Subscriptions";
import { createPortal } from "react-dom";
import { previewLinkPath } from "@/lib/htmlPreviewLink";
import { storageHtmlPreview } from "../_actions/storageHtmlPreview";
import { useAction } from "next-safe-action/hooks";
import { useHtmlSdk } from "@/lib/htmlSdk/useHtmlSdk";
import { useT } from "next-i18next/client";

type FrameProps = {
  storage: Extract<Storage, { type: "documentRepository" }>;
  path: string;
  className?: string;
  toolbar?: HTMLElement | null;
};

export function StorageHtmlFrame(props: FrameProps) {
  return <Frame key={JSON.stringify([props.storage, props.path])} {...props} />;
}

function Frame({ storage, path, className, toolbar }: FrameProps) {
  const { t } = useT("common", { keyPrefix: "_components.StorageHtmlFrame" });
  const { execute, result, hasErrored } = useAction(storageHtmlPreview);
  const started = useRef<string | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const loaded = useRef(false);
  const sdk = useHtmlSdk(frame, result.data);
  const [destination, setDestination] = useState<string>();
  useEffect(() => {
    function requestLink(event: MessageEvent) {
      if (
        event.origin !== "null" ||
        !frame.current?.contentWindow ||
        event.source !== frame.current.contentWindow ||
        !navigator.userActivation?.isActive
      )
        return;
      const href = previewLinkPath(event.data, window.location.origin);
      // The untrusted frame cannot replace a destination under review.
      if (href) setDestination((current) => current ?? href);
    }
    window.addEventListener("message", requestLink);
    return () => window.removeEventListener("message", requestLink);
  }, []);
  useEffect(() => {
    const key = JSON.stringify([storage, path]);
    if (started.current === key) return;
    started.current = key;
    execute({ path, storage });
  }, [storage, path, execute]);
  if (hasErrored || sdk.revoked)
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
    <>
      <iframe
        ref={frame}
        hidden={sdk.suspended}
        style={sdk.suspended ? { display: "none" } : undefined}
        title={t("labelPreview", { name: path.split("/").at(-1) })}
        className={className}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        src={result.data.url}
        onLoad={() => {
          if (loaded.current) sdk.disable();
          loaded.current = true;
        }}
      />
      {sdk.suspended && (
        <LoaderCircle
          className="m-auto animate-spin"
          aria-label={t("labelLoading")}
        />
      )}
      {!sdk.suspended &&
        toolbar &&
        (result.data.sdk || sdk.entries.length > 0) &&
        createPortal(<StorageHtmlSdkLog entries={sdk.entries} />, toolbar)}
      {sdk.snapshots.map((snapshot) => (
        <DatabaseRevisionRoom
          key={snapshot.tableId}
          databaseId={snapshot.databaseId}
          tableId={snapshot.tableId}
          onDenied={() => sdk.onDenied(snapshot.tableId)}
          onRevision={(next) => sdk.onRevision(snapshot, next)}
        />
      ))}
      {sdk.subscriptions.length > 0 && (
        <Subscriptions subscriptions={sdk.subscriptions} />
      )}
      {!sdk.suspended && sdk.pending && (
        <StorageHtmlSdkApproval
          {...sdk.pending}
          path={path}
          isPending={sdk.isPending}
        />
      )}
      <AlertDialog
        open={!sdk.suspended && !!destination && !sdk.pending}
        onOpenChange={(open) => {
          if (!open) setDestination(undefined);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("labelOpenLink")}</AlertDialogTitle>
            <AlertDialogDescription className="max-h-48 overflow-auto font-mono break-all">
              {destination}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("labelCancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (destination)
                  window.open(destination, "_blank", "noopener,noreferrer");
                setDestination(undefined);
              }}
            >
              {t("labelOpenTab")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
