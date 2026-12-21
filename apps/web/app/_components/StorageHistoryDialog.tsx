"use client";

import {
  Alert,
  AlertDescription,
} from "@schornio/aibox-package-ui/components/alert";
import {
  Bot,
  GitCompareArrows,
  History,
  Info,
  RotateCcw,
  Trash2,
} from "lucide-react";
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
import type {
  Storage,
  StorageHistoryEntry,
} from "@schornio/aibox-package-database/storage/_types";
import { useEffect, useEffectEvent, useState } from "react";
import { Badge } from "@schornio/aibox-package-ui/components/badge";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { Input } from "@schornio/aibox-package-ui/components/input";
import { Skeleton } from "@schornio/aibox-package-ui/components/skeleton";
import { StorageVersionDiff } from "./StorageVersionDiff";
import { formatFileSize } from "@schornio/aibox-package-utils/formatFileSize";
import { storageHistory } from "../_actions/storageHistory";
import { storageRestore } from "../_actions/storageRestore";
import { useAction } from "next-safe-action/hooks";
import { useFilter } from "@/lib/useFilter";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";

const searchOptions = {
  ignoreLocation: true,
  keys: ["path", "userName", "agentName"],
};

type Repository = Extract<Storage, { type: "documentRepository" }>;
type TrashProps = { storage: Repository; onClose: () => void };
type FileHistoryProps = {
  storage: Repository;
  path: string;
  dirty: boolean;
  onRestored: () => void;
};

export function StorageHistoryDialog(props: TrashProps) {
  return <HistoryEntries {...props} />;
}

export function StorageFileHistory(props: FileHistoryProps) {
  return <HistoryEntries key={props.path} {...props} />;
}

function HistoryEntries(props: TrashProps | FileHistoryProps) {
  const { storage } = props;
  const trash = "onClose" in props;
  const path = trash ? undefined : props.path;
  const dirty = !trash && props.dirty;
  const { t, i18n } = useT("common", {
    keyPrefix: "_components.StorageHistoryDialog",
  });
  const router = useRouter();
  const date = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: "medium",
    timeStyle: "medium",
  });
  const history = useAction(storageHistory);
  const reload = () => history.execute({ path, storage });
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
  const [comparisonId, setComparisonId] = useState<string>();
  const selected = dirty
    ? undefined
    : entries.find((entry) => entry.id === selectedId);
  const restore = useAction(storageRestore, {
    onSuccess: ({ data }) => {
      if (!data?.path || data.conflict) return;
      setSelectedId(undefined);
      if (!trash) props.onRestored();
      reload();
      router.refresh();
    },
  });
  const result = restore.result.data;
  const select = (id?: string) => {
    restore.reset();
    setSelectedId(id);
  };
  if (!trash && comparisonId && entries.length > 1) {
    const from = entries.find((entry) => entry.id === comparisonId);
    const to =
      entries.find((entry) => entry.current) ??
      entries.find((entry) => entry.id !== comparisonId);
    if (from && to && from !== to)
      return (
        <StorageVersionDiff
          storage={storage}
          entries={entries}
          initialFrom={from}
          initialTo={to}
          dirty={dirty}
          onBack={() => setComparisonId(undefined)}
          onReload={() => {
            setComparisonId(undefined);
            reload();
          }}
        />
      );
  }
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

  const actions = selected && (
    <>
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
            id: selected.id,
            path: selected.path,
            storage,
          })
        }
      >
        {t("labelRestore")}
      </ButtonAction>
    </>
  );
  const content = (
    <>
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
          {!selected && (entries.length > 8 || filter) && (
            <Input
              type="search"
              aria-label={t(trash ? "labelSearch" : "labelSearchHistory")}
              placeholder={t(trash ? "labelSearch" : "labelSearchHistory")}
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
            <ol
              className={
                trash ? "max-h-[55dvh] divide-y overflow-y-auto" : "divide-y"
              }
            >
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
                      <div className="flex flex-wrap items-center gap-2">
                        {!trash && entries.length > 1 && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setComparisonId(entry.id)}
                          >
                            <GitCompareArrows data-icon="inline-start" />
                            {t("labelCompare")}
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={dirty}
                          onClick={() => select(entry.id)}
                        >
                          <RotateCcw data-icon="inline-start" />
                          {t("labelRestore")}
                        </Button>
                      </div>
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
          {trash ? (
            <DialogFooter>{actions}</DialogFooter>
          ) : (
            <div className="flex flex-wrap justify-end gap-2">{actions}</div>
          )}
        </>
      )}
    </>
  );
  if (!trash)
    return (
      <section
        aria-label={t("labelHistory")}
        className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 text-sm"
      >
        <header className="flex flex-col gap-1">
          <h2 className="font-medium">{t(title)}</h2>
          <p className="text-muted-foreground wrap-anywhere">
            {t(description, { path })}
          </p>
        </header>
        {dirty && (
          <Alert role="status">
            <Info />
            <AlertDescription>{t("descriptionDirty")}</AlertDescription>
          </Alert>
        )}
        {content}
      </section>
    );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !restore.isPending) props.onClose();
      }}
    >
      <DialogContent
        className="max-h-[90dvh] grid-cols-1 overflow-y-auto sm:max-w-xl"
        showCloseButton={!restore.isPending}
      >
        <DialogHeader className="pe-6">
          <DialogTitle className="flex items-center gap-2">
            <Trash2 className="size-4" />
            {t(title)}
          </DialogTitle>
          <DialogDescription className="wrap-anywhere">
            {t(description)}
          </DialogDescription>
        </DialogHeader>
        {content}
      </DialogContent>
    </Dialog>
  );
}
