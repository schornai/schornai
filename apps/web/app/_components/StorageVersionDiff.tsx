"use client";

import {
  ArrowLeft,
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Columns2,
  Equal,
  FileQuestion,
  Rows2,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@schornio/aibox-package-ui/components/select";
import type {
  Storage,
  StorageHistoryEntry,
  StorageVersionComparison,
} from "@schornio/aibox-package-database/storage/_types";
import { useEffect, useEffectEvent, useState } from "react";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { Skeleton } from "@schornio/aibox-package-ui/components/skeleton";
import { storageCompareVersions } from "../_actions/storageCompareVersions";
import { useAction } from "next-safe-action/hooks";
import { useFileViewPreference } from "./useFileViewPreferences";
import { useT } from "next-i18next/client";
import { useVersionDiffEditor } from "./useVersionDiffEditor";

type Version = StorageHistoryEntry;
type Pair = { from: Version; to: Version };
type Props = {
  storage: Extract<Storage, { type: "documentRepository" }>;
  entries: Version[];
  initialFrom: Version;
  initialTo: Version;
  dirty: boolean;
  onBack: () => void;
  onReload: () => void;
};

const keyPrefix = "_components.StorageVersionDiff";

export function StorageVersionDiff({
  storage,
  entries,
  initialFrom,
  initialTo,
  dirty,
  onBack,
  onReload,
}: Props) {
  const { t, i18n } = useT("common", { keyPrefix });
  const [{ from, to }, setPair] = useState<Pair>({
    from: initialFrom,
    to: initialTo,
  });
  const [inline, setInline] = useFileViewPreference("inlineDiff");
  const date = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: "medium",
    timeStyle: "medium",
  });
  const items = entries.map((entry) => ({
    label: [
      entry.current && t("labelCurrent"),
      date.format(new Date(entry.createdAtISO)),
      entry.userName,
      entry.agentName,
    ]
      .filter(Boolean)
      .join(" · "),
    value: entry.id,
  }));
  const picker = (side: keyof Pair) => {
    const before = side === "from";
    const other = before ? to : from;
    const label = t(before ? "labelBefore" : "labelAfter");
    return (
      <Select
        items={items}
        value={before ? from.id : to.id}
        onValueChange={(id) => {
          const entry = entries.find((item) => item.id === id);
          if (entry && entry.id !== other.id)
            setPair(before ? { from: entry, to } : { from, to: entry });
        }}
      >
        <SelectTrigger
          aria-label={label}
          className="w-full min-w-0 *:data-[slot=select-value]:block"
        >
          <span className="text-muted-foreground text-xs">{label}</span>
          <SelectValue className="min-w-0 truncate" />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {items.map((item) => (
            <SelectItem
              key={item.value}
              value={item.value}
              disabled={item.value === other.id}
            >
              <span className="wrap-anywhere whitespace-normal">
                {item.label}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  };
  const layoutLabel = t(inline ? "labelSplit" : "labelInline");
  return (
    <section
      aria-label={t("labelComparison")}
      className="@container/diff flex h-full min-h-80 flex-col gap-2 text-sm"
    >
      <header className="flex items-center gap-2 px-2 pt-2">
        <Button size="sm" variant="ghost" onClick={onBack}>
          <ArrowLeft data-icon="inline-start" />
          {t("labelBack")}
        </Button>
        <span
          className="text-muted-foreground min-w-0 flex-1 truncate"
          title={from.path}
        >
          {from.path}
        </span>
        <Button
          variant="outline"
          size="sm"
          className="hidden @[800px]/diff:inline-flex"
          aria-label={layoutLabel}
          title={layoutLabel}
          onClick={() => setInline(!inline)}
        >
          {inline ? <Columns2 /> : <Rows2 />}
          {layoutLabel}
        </Button>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 @[800px]/diff:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        {picker("from")}
        <Button
          variant="ghost"
          size="icon-sm"
          className="col-start-2 row-span-2 row-start-1 @[800px]/diff:row-span-1"
          aria-label={t("labelSwap")}
          title={t("labelSwap")}
          onClick={() => setPair({ from: to, to: from })}
        >
          <ArrowLeftRight />
        </Button>
        {picker("to")}
      </div>
      {dirty && (
        <p className="text-muted-foreground px-3 text-xs">
          {t("descriptionSavedOnly")}
        </p>
      )}
      <Comparison
        key={JSON.stringify([
          from.id,
          from.createdAtISO,
          to.id,
          to.createdAtISO,
        ])}
        storage={storage}
        from={from}
        to={to}
        inline={inline}
        onReload={onReload}
      />
    </section>
  );
}

// Each pair owns its request. A late reply for an earlier selection cannot
// appear under the labels of the newly selected versions.
function Comparison({
  storage,
  from,
  to,
  inline,
  onReload,
}: Pick<Props, "storage" | "onReload"> & Pair & { inline: boolean }) {
  const { t } = useT("common", { keyPrefix });
  const { execute, result, isPending, hasErrored } = useAction(
    storageCompareVersions,
  );
  const load = () =>
    execute({
      currentCreatedAtISO: from.current
        ? from.createdAtISO
        : to.current
          ? to.createdAtISO
          : undefined,
      fromId: from.id,
      path: from.path,
      storage,
      toId: to.id,
    });
  const start = useEffectEvent(load);
  useEffect(() => {
    start();
  }, []);
  const data = result.data;
  if (hasErrored)
    return (
      <div className="flex flex-col items-center gap-3 p-6">
        <p role="alert">{t("errorLoad")}</p>
        <ButtonAction variant="outline" isPending={isPending} onClick={load}>
          {t("labelRetry")}
        </ButtonAction>
      </div>
    );
  if (!data || isPending)
    return (
      <Skeleton
        role="status"
        aria-label={t("labelLoading")}
        className="mx-3 h-32"
      />
    );
  if (!("before" in data))
    return (
      <div className="text-muted-foreground flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <FileQuestion />
        <p role="status">
          {t(
            data.kind === "stale"
              ? "descriptionStale"
              : data.kind === "tooLarge"
                ? "descriptionTooLarge"
                : "descriptionUnavailable",
          )}
        </p>
        {data.kind === "stale" && (
          <Button variant="outline" onClick={onReload}>
            {t("labelReloadHistory")}
          </Button>
        )}
      </div>
    );
  return <TextDiff path={from.path} data={data} inline={inline} />;
}

function TextDiff({
  data: { kind, before, after },
  path,
  inline,
}: {
  data: Extract<StorageVersionComparison, { before: string }>;
  path: string;
  inline: boolean;
}) {
  const { t } = useT("common", { keyPrefix });
  const languagePath =
    kind === "source"
      ? path
      : kind === "markdown"
        ? "extract.md"
        : "transcript.txt";
  const { element, failed, identical, jump, stats } = useVersionDiffEditor(
    languagePath,
    before,
    after,
    inline,
  );
  return (
    <>
      <div className="bg-muted/50 flex min-h-9 flex-wrap items-center gap-2 border-y px-3 text-xs">
        <span className="text-muted-foreground mr-auto">
          {t(
            kind === "source"
              ? "labelSource"
              : kind === "markdown"
                ? "labelMarkdown"
                : "labelTranscript",
          )}
        </span>
        {!!stats?.changes && (
          <>
            <span
              className="font-mono font-medium text-emerald-700 dark:text-emerald-400"
              title={t("labelAdded")}
            >
              <span className="sr-only">{t("labelAdded")} </span>+{stats.added}
            </span>
            <span
              className="font-mono font-medium text-red-700 dark:text-red-400"
              title={t("labelRemoved")}
            >
              <span className="sr-only">{t("labelRemoved")} </span>−
              {stats.removed}
            </span>
            <Button
              size="icon-sm"
              variant="ghost"
              title={t("labelPrevious")}
              aria-label={t("labelPrevious")}
              onClick={() => jump("previous")}
            >
              <ChevronUp />
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              title={t("labelNext")}
              aria-label={t("labelNext")}
              onClick={() => jump("next")}
            >
              <ChevronDown />
            </Button>
          </>
        )}
      </div>
      {identical ? (
        <p
          role="status"
          className="text-muted-foreground flex flex-1 flex-col items-center justify-center gap-2 p-6"
        >
          <Equal />
          {t("descriptionEqual")}
        </p>
      ) : failed ? (
        <p role="alert" className="p-3">
          {t("errorEditor")}
        </p>
      ) : (
        <>
          {stats?.changes === 0 && (
            <p role="status" className="px-3 text-sm">
              {t("descriptionEncoding")}
            </p>
          )}
          <div className="relative min-h-0 flex-1">
            {!stats && (
              <Skeleton
                role="status"
                aria-label={t("labelLoading")}
                className="absolute inset-3"
              />
            )}
            <div ref={element} className="absolute inset-0 overflow-hidden" />
          </div>
        </>
      )}
    </>
  );
}
