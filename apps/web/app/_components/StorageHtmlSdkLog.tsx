"use client";

import { ChevronDown, ListChecks } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@schornio/aibox-package-ui/components/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@schornio/aibox-package-ui/components/dialog";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@schornio/aibox-package-ui/components/empty";
import { Badge } from "@schornio/aibox-package-ui/components/badge";
import { Button } from "@schornio/aibox-package-ui/components/button";
import type { SdkLogEntry } from "@/lib/htmlSdk/log";
import { StorageHtmlSdkRow } from "./StorageHtmlSdkRow";
import { useT } from "next-i18next/client";

const statusLabel = {
  approved: "labelApproved",
  changed: "labelChanged",
  denied: "labelDenied",
  expired: "labelExpired",
  failed: "labelFailed",
  pending: "labelPending",
  subscribed: "labelSubscribed",
  success: "labelSuccess",
  unsubscribed: "labelUnsubscribed",
} as const;

// Show only the known metadata fields, even if an event gains more properties.
const detailLabels = [
  ["access", "labelAccess"],
  ["workspaceId", "labelWorkspaceId"],
  ["documentRepositoryId", "labelDocumentRepositoryId"],
  ["folder", "labelFolder"],
  ["path", "labelPath"],
  ["fields", "labelFields"],
  ["format", "labelFormat"],
  ["mimeType", "labelMimeType"],
  ["bytes", "labelBytes"],
  ["offset", "labelOffset"],
  ["limit", "labelLimit"],
  ["count", "labelCount"],
  ["nextOffset", "labelNextOffset"],
  ["resultBytes", "labelResultBytes"],
  ["status", "labelStatus"],
  ["segments", "labelSegments"],
  ["indexQueued", "labelIndexQueued"],
] as const;

function EventDetails({ entry }: { entry: SdkLogEntry }) {
  const { t } = useT("common", { keyPrefix: "_components.StorageHtmlSdkLog" });
  const { details, durationMs, error, requestId, table } = entry;
  const isTable = entry.operation.startsWith("table.");
  const rows: [string, string | number][] = [];
  if (!isTable) rows.push(["labelRequestId", requestId ?? "–"]);
  if (table?.columns?.length && !table.row)
    rows.push(["labelColumns", table.columns.join(", ")]);
  if (durationMs !== undefined)
    rows.push(["labelDuration", `${durationMs} ms`]);
  if (error) rows.push(["labelError", error]);
  for (const [field, label] of detailLabels) {
    let value = details?.[field];
    if (value === undefined) continue;
    if (typeof value === "boolean") value = t(value ? "labelYes" : "labelNo");
    if (Array.isArray(value)) value = value.join(", ") || "–";
    if ((field === "path" || field === "folder") && value === "") value = "/";
    rows.push([label, value]);
  }
  return (
    <div className="my-2 flex min-w-0 flex-col gap-2 wrap-anywhere">
      {table?.row && (
        <div className="flex flex-col gap-2 px-2">
          <h3 className="text-sm font-medium">
            {t(
              entry.status === "success"
                ? "labelSavedChange"
                : "labelProposedChange",
            )}
          </h3>
          <StorageHtmlSdkRow
            row={table.row}
            update={entry.operation === "table.update"}
          />
        </div>
      )}
      <div className="bg-muted/50 rounded-md p-3 text-xs">
        <dl className="grid gap-2">
          {rows.map(([label, value]) => (
            <div
              key={label}
              className="grid gap-1 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-3"
            >
              <dt className="text-muted-foreground">{t(label)}</dt>
              <dd
                className={label === "labelColumns" ? undefined : "font-mono"}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>
        {isTable && (
          <Collapsible className="mt-2 border-t pt-2">
            <CollapsibleTrigger className="group text-muted-foreground hover:text-foreground flex w-full items-center gap-1">
              {t("labelTechnical")}
              <ChevronDown
                aria-hidden
                className="size-3.5 transition-transform group-data-panel-open:rotate-180"
              />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <dl className="mt-2 grid gap-x-3 gap-y-1 sm:grid-cols-[10rem_minmax(0,1fr)]">
                <dt className="text-muted-foreground">{t("labelRequestId")}</dt>
                <dd className="font-mono">{requestId ?? "–"}</dd>
                {entry.resource && (
                  <>
                    <dt className="text-muted-foreground">{t("labelAlias")}</dt>
                    <dd className="font-mono">{entry.resource}</dd>
                  </>
                )}
              </dl>
            </CollapsibleContent>
          </Collapsible>
        )}
      </div>
    </div>
  );
}

export function StorageHtmlSdkLog({ entries }: { entries: SdkLogEntry[] }) {
  const { t } = useT("common", { keyPrefix: "_components.StorageHtmlSdkLog" });
  return (
    <Dialog>
      <DialogTrigger
        render={<Button size="icon-sm" variant="ghost" />}
        aria-label={t("labelLog")}
        title={t("labelLog")}
      >
        <ListChecks />
      </DialogTrigger>
      <DialogContent className="flex max-h-[85dvh] flex-col sm:max-w-2xl">
        <DialogHeader className="pe-8">
          <DialogTitle>{t("labelLog")}</DialogTitle>
          <DialogDescription>{t("descriptionLog")}</DialogDescription>
        </DialogHeader>
        {entries.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ListChecks />
              </EmptyMedia>
              <EmptyTitle>{t("labelEmpty")}</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          <ol className="min-h-0 divide-y overflow-y-auto overscroll-contain p-1">
            {entries.map((entry) => {
              const { id, operation, resource, status, table, time } = entry;
              const isTable = operation.startsWith("table.");
              const target = isTable
                ? table?.row && table.columns?.join(", ")
                : entry.target;
              return (
                <li key={id} className="py-1 first:pt-0 last:pb-0">
                  <Collapsible>
                    <CollapsibleTrigger className="group hover:bg-muted focus-visible:ring-ring grid w-full grid-cols-[1fr_auto] items-baseline gap-x-3 gap-y-1 rounded-md p-2 text-start focus-visible:ring-2 sm:grid-cols-[auto_1fr_auto]">
                      <span className="sr-only">{t("labelDetails")}</span>
                      <time className="text-muted-foreground text-xs tabular-nums">
                        {time}
                      </time>
                      <span className="col-span-2 row-start-2 min-w-0 wrap-anywhere sm:col-span-1 sm:row-start-auto">
                        <code className="font-medium">{operation}</code>
                        {table && (
                          <span className="ms-2 font-medium">
                            {table.database} / {table.name}
                          </span>
                        )}
                        {!isTable && resource && (
                          <code className="text-muted-foreground ms-2">
                            {resource}
                          </code>
                        )}
                        {target && (
                          <span className="text-muted-foreground mt-1 line-clamp-2 text-xs">
                            {target}
                          </span>
                        )}
                      </span>
                      <span className="col-end-[-1] row-start-1 inline-flex items-center gap-2">
                        <Badge
                          variant={
                            status === "denied" ||
                            status === "failed" ||
                            status === "expired"
                              ? "destructive"
                              : "secondary"
                          }
                        >
                          {t(statusLabel[status])}
                        </Badge>
                        <ChevronDown className="text-muted-foreground size-4 transition-transform group-data-panel-open:rotate-180" />
                      </span>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <EventDetails entry={entry} />
                    </CollapsibleContent>
                  </Collapsible>
                </li>
              );
            })}
          </ol>
        )}
      </DialogContent>
    </Dialog>
  );
}
