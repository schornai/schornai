"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { useAction } from "next-safe-action/hooks";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";
import { Bot, History, RotateCcw, Trash2 } from "lucide-react";
import type {
  Storage,
  StorageHistoryEntry,
} from "@schornio/aibox-package-database/storage/_types";
import { Badge } from "@schornio/aibox-package-ui/components/badge";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@schornio/aibox-package-ui/components/dialog";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@schornio/aibox-package-ui/components/empty";
import { Input } from "@schornio/aibox-package-ui/components/input";
import { Skeleton } from "@schornio/aibox-package-ui/components/skeleton";
import { formatFileSize } from "@schornio/aibox-package-utils/formatFileSize";
import { useFilter } from "@/lib/useFilter";
import { storageHistory } from "../_actions/storageHistory";
import { storageRestore } from "../_actions/storageRestore";

const searchOptions = {
  keys: ["path", "userName", "agentName"],
  ignoreLocation: true,
};

/** Mount on demand. A path opens one file's versions, omitting it opens the repository trash. */
export function StorageHistoryDialog({
  storage,
  path,
  onClose,
}: {
  storage: Extract<Storage, { type: "documentRepository" }>;
  path?: string;
  onClose: () => void;
}) {
  const { t, i18n } = useT("common", {
    keyPrefix: "_components.StorageHistoryDialog",
  });
  const router = useRouter();
  const trash = path === undefined;
  const date = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: "medium",
    timeStyle: "medium",
  });
  const history = useAction(storageHistory);
  const reload = () => history.execute({ storage, path });
  const loadHistory = useEffectEvent(reload);
  useEffect(() => {
    loadHistory();
  }, [storage.documentRepositoryId, storage.workspaceId, path]);

  const entries = history.result.data?.entries ?? [];
  const { filter, setFilter, filteredData } = useFilter<StorageHistoryEntry>(
    entries,
    searchOptions,
  );
  const [selectedId, setSelectedId] = useState<string>();
  const selected = entries.find((entry) => entry.id === selectedId);
  const restore = useAction(storageRestore, {
    onSuccess: ({ data }) => {
      if (!data || data.conflict) return;
      setSelectedId(undefined);
      reload();
      router.refresh();
    },
  });
  const result = restore.result.data;
  const select = (id?: string) => {
    restore.reset();
    setSelectedId(id);
  };
  const title = selected
    ? "labelConfirm"
    : trash
      ? "labelTrash"
      : "labelHistory";
  const description = selected
    ? trash
      ? "descriptionConfirmTrash"
      : "descriptionConfirmVersion"
    : trash
      ? "descriptionTrash"
      : "descriptionHistory";

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !restore.isPending) onClose();
      }}
    >
      <DialogContent
        className="max-h-[90dvh] grid-cols-1 overflow-y-auto sm:max-w-xl"
        showCloseButton={!restore.isPending}
      >
        <DialogHeader className="pe-6">
          <DialogTitle className="flex items-center gap-2">
            {trash ? (
              <Trash2 className="size-4" />
            ) : (
              <History className="size-4" />
            )}
            {t(title)}
          </DialogTitle>
          <DialogDescription className="wrap-anywhere">
            {t(description, { path })}
          </DialogDescription>
        </DialogHeader>
        {!selected && result?.path && !result.conflict && (
          <p role="status" className="wrap-anywhere">
            {t(
              result.indexQueued === false
                ? "descriptionIndexFailed"
                : "descriptionRestored",
              { path: result.path },
            )}
          </p>
        )}
        {history.hasErrored ? (
          <div className="flex flex-col items-start gap-3">
            <p role="alert">{t("errorLoad")}</p>
            <ButtonAction
              variant="outline"
              isPending={history.isPending}
              onClick={reload}
            >
              {t("labelRetry")}
            </ButtonAction>
          </div>
        ) : history.isPending || !history.result.data ? (
          <div
            role="status"
            aria-label={t("labelLoading")}
            className="flex flex-col gap-3"
          >
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
          </div>
        ) : (
          <>
            {trash && !selected && (entries.length > 8 || filter) && (
              <Input
                type="search"
                aria-label={t("labelSearch")}
                placeholder={t("labelSearch")}
                value={filter}
                onChange={(event) => setFilter(event.currentTarget.value)}
              />
            )}
            {!selected && !filteredData.length ? (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    {trash ? <Trash2 /> : <History />}
                  </EmptyMedia>
                  <EmptyTitle>
                    {t(
                      entries.length
                        ? "labelNoResults"
                        : trash
                          ? "labelTrashEmpty"
                          : "labelHistoryEmpty",
                    )}
                  </EmptyTitle>
                </EmptyHeader>
              </Empty>
            ) : (
              <ol className="max-h-[55dvh] divide-y overflow-y-auto">
                {(selected ? [selected] : filteredData).map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1 wrap-anywhere">
                      {trash && <p className="font-medium">{entry.path}</p>}
                      <p className="tabular-nums">
                        <time dateTime={entry.createdAtISO}>
                          {date.format(new Date(entry.createdAtISO))}
                        </time>
                        <span className="text-muted-foreground">
                          {" "}
                          · {formatFileSize(entry.size)}
                        </span>
                      </p>
                      <p className="text-muted-foreground flex flex-wrap items-center gap-x-2">
                        <span>{entry.userName ?? t("labelUnknownUser")}</span>
                        {entry.agentName && (
                          <span className="inline-flex items-center gap-1">
                            <Bot className="size-4 shrink-0" />
                            <span className="sr-only">{t("labelAgent")}</span>
                            {entry.agentName}
                          </span>
                        )}
                      </p>
                      {trash && entry.expiresAtISO && (
                        <p className="text-muted-foreground text-xs">
                          {t("descriptionExpires", {
                            date: date.format(new Date(entry.expiresAtISO)),
                          })}
                        </p>
                      )}
                    </div>
                    {!selected &&
                      (entry.current && !trash ? (
                        <Badge variant="secondary">{t("labelCurrent")}</Badge>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => select(entry.id)}
                        >
                          <RotateCcw data-icon="inline-start" />
                          {t("labelRestore")}
                        </Button>
                      ))}
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
        {selected && (
          <>
            {(restore.hasErrored || result?.conflict) && (
              <p role="alert" className="text-destructive">
                {t(
                  result?.conflict
                    ? trash
                      ? "errorCollision"
                      : "errorConflict"
                    : "errorRestore",
                )}
              </p>
            )}
            <DialogFooter>
              <Button
                variant="outline"
                disabled={restore.isPending}
                onClick={() => select()}
              >
                {t("labelCancel")}
              </Button>
              <ButtonAction
                isPending={restore.isPending}
                hasErrored={restore.hasErrored || result?.conflict}
                onClick={() =>
                  restore.execute({
                    storage,
                    path: selected.path,
                    id: selected.id,
                  })
                }
              >
                {t("labelRestore")}
              </ButtonAction>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
