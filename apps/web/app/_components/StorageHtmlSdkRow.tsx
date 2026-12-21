"use client";
import { ArrowRight, ChevronDown } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@schornio/aibox-package-ui/components/collapsible";
import type { SdkRowPreview } from "@/lib/htmlSdk/log";
import { cn } from "@schornio/aibox-package-ui/lib/utils";
import { useT } from "next-i18next/client";

type PreviewCell = SdkRowPreview[number];

export function StorageHtmlSdkRow({
  row,
  update,
}: {
  row: SdkRowPreview;
  update: boolean;
}) {
  const { t, i18n } = useT("common", {
    keyPrefix: "_components.StorageHtmlSdkRow",
  });
  function display(cell: PreviewCell, value: PreviewCell["value"]) {
    if (
      value == null ||
      value === "" ||
      (Array.isArray(value) && !value.length)
    )
      return t("labelEmpty");
    if (cell.type === "link")
      return t(
        cell.value && cell.value !== value ? "labelOtherRow" : "labelLinkedRow",
      );
    if (typeof value === "boolean") return t(value ? "labelYes" : "labelNo");
    if (Array.isArray(value))
      return value
        .map((item) => (typeof item === "string" ? item : item.name))
        .join(", ");
    if (typeof value === "number")
      return value.toLocaleString(i18n.language, {
        maximumSignificantDigits: 21,
        useGrouping: false,
      });
    return value;
  }

  function field(cell: PreviewCell) {
    const { name, value, next } = cell;
    const compare = update && next !== undefined;
    return (
      <div
        key={name}
        className={cn(
          "grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-baseline gap-3 px-3 py-2",
          compare && "bg-primary/5",
        )}
      >
        <dt className={compare ? "font-medium" : "text-muted-foreground"}>
          {name}
        </dt>
        <dd className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 whitespace-pre-wrap">
          {compare && (
            <>
              <span className="text-muted-foreground max-h-32 overflow-y-auto">
                <span className="sr-only">{t("labelBefore")} </span>
                {display(cell, value)}
              </span>
              <ArrowRight
                aria-hidden
                className="text-muted-foreground size-3.5 shrink-0 rtl:rotate-180"
              />
            </>
          )}
          <span
            className={cn(
              "max-h-32 overflow-y-auto",
              compare && "text-primary font-semibold",
            )}
          >
            {compare && <span className="sr-only">{t("labelAfter")} </span>}
            {display(cell, next === undefined ? value : next)}
          </span>
        </dd>
      </div>
    );
  }

  if (!row.length)
    return (
      <p className="text-muted-foreground text-sm">{t("labelEmptyRow")}</p>
    );
  // Keep the first text field (usually a title) and the proposed changes
  // visible together, even when the changed column is far to the right.
  const context = row.filter((cell) => cell.next === undefined);
  const changes = row.filter((cell) => cell.next !== undefined);
  const compact = update && context.length > 2;
  if (compact) {
    const title = context.findIndex((cell) => cell.type === "text");
    if (title > 1) context.unshift(...context.splice(title, 1));
  }
  const more = compact ? context.splice(2) : [];
  return (
    <div className="max-h-[45dvh] overflow-y-auto rounded-lg border text-sm wrap-anywhere">
      <dl className="divide-y">
        {context.map(field)}
        {changes.map(field)}
      </dl>
      {more.length > 0 && (
        <Collapsible>
          <CollapsibleTrigger className="group text-muted-foreground hover:bg-muted flex w-full items-center justify-between gap-2 border-t px-3 py-2 text-xs focus-visible:-outline-offset-2">
            {t("labelMoreFields")}
            <ChevronDown
              className="size-4 transition-transform group-data-panel-open:rotate-180"
              aria-hidden
            />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <dl className="divide-y border-t">{more.map(field)}</dl>
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}
