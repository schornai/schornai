"use client";

import {
  Alert,
  AlertDescription,
} from "@schornio/aibox-package-ui/components/alert";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@schornio/aibox-package-ui/components/alert-dialog";
import {
  ArrowRight,
  Bot,
  ChevronLeft,
  ChevronRight,
  History,
  Undo2,
} from "lucide-react";
import type {
  CellValue,
  DatabaseChange,
  DatabaseColumn,
  DatabaseTable,
} from "@schornio/aibox-package-database/database/_types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@schornio/aibox-package-ui/components/dialog";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
} from "@schornio/aibox-package-ui/components/empty";
import { Badge } from "@schornio/aibox-package-ui/components/badge";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { accessModesForTable } from "@schornio/aibox-package-database/database/rowAccess";
import { getDatabaseChanges } from "../_actions/getDatabaseChanges";
import { undoDatabaseChange } from "../_actions/undoDatabaseChange";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { useT } from "next-i18next/client";

const columnFields = {
  name: "labelName",
  type: "labelColumnType",
  description: "labelDescription",
  currency: "labelCurrency",
  defaultValue: "numeric.defaultValue",
  min: "numeric.min",
  max: "numeric.max",
  fixedDecimals: "labelDecimals",
  useGrouping: "labelUseGrouping",
  scale: "labelScale",
  halfStars: "labelHalfStars",
  imagesOnly: "labelImagesOnly",
  multiple: "labelMultiple",
  options: "labelChoices",
  targetTableId: "labelTargetTable",
  timeColumnId: "labelLinkTime",
} satisfies Record<Exclude<keyof DatabaseColumn, "id">, string>;

function ChangeSummary({ change }: { change: DatabaseChange }) {
  const { t, i18n } = useT("databaseTable");
  // Use the original values even if the current column is hidden, rounded or gone.
  const value = (item: CellValue | undefined) => {
    if (item == null || item === "") return t("labelEmpty");
    if (typeof item === "boolean") return t(item ? "labelYes" : "labelNo");
    if (typeof item === "number")
      return item.toLocaleString(i18n.language, {
        useGrouping: false,
        maximumSignificantDigits: 21,
      });
    if (Array.isArray(item))
      return (
        item.map((v) => (typeof v === "string" ? v : v.name)).join(", ") ||
        t("labelEmpty")
      );
    return String(item);
  };
  const diff = (id: string, name: string, before: string, after: string) => (
    <div key={id} className="flex flex-wrap items-baseline gap-x-2">
      <dt className="text-muted-foreground">{name}</dt>
      <dd className="flex flex-wrap items-center gap-x-2 whitespace-pre-wrap">
        <span className="text-muted-foreground max-h-32 overflow-y-auto">
          <span className="sr-only">{t("labelBefore")} </span>
          {before}
        </span>
        <ArrowRight className="size-3 shrink-0 rtl:rotate-180" aria-hidden />
        <span className="max-h-32 overflow-y-auto">
          <span className="sr-only">{t("labelAfter")} </span>
          {after}
        </span>
      </dd>
    </div>
  );
  const agent = change.agentName || change.agentId;
  return (
    <div className="flex min-w-0 flex-col gap-1.5 wrap-anywhere">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-medium">
          {t(`operations.${change.operation}`)}
        </span>
        {change.rowId && (
          <span title={change.rowId}>
            {change.rowLabel || change.rowId.slice(0, 8)}
          </span>
        )}
        {change.undoOf && <Badge variant="outline">{t("labelReversal")}</Badge>}
        {change.undoneBy && (
          <Badge variant="secondary">{t("labelUndone")}</Badge>
        )}
      </div>
      <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-xs">
        <span>{change.userName || change.userId}</span>
        {agent && (
          <span className="inline-flex items-center gap-1">
            <Bot className="size-3.5 shrink-0" aria-hidden />
            {t("labelWithAgent", { name: agent })}
          </span>
        )}
        <time dateTime={change.createdAt}>
          {new Date(change.createdAt).toLocaleString(i18n.language, {
            dateStyle: "medium",
            timeStyle: "medium",
          })}
        </time>
      </div>
      {change.cells.length > 0 && (
        <dl className="flex flex-col gap-1">
          {change.cells.map((cell) =>
            diff(
              cell.columnId,
              cell.name,
              value(cell.before),
              value(cell.after),
            ),
          )}
        </dl>
      )}
      {change.columns.map(({ before, after }) => {
        if (!before || !after) {
          const column = before ?? after!;
          return (
            <div key={column.id}>
              {t(before ? "labelColumnDeleted" : "labelColumnAdded", {
                name: column.name,
                type: t(`types.${column.type}`),
              })}
            </div>
          );
        }
        return (
          <div key={before.id}>
            <div className="font-medium">{before.name}</div>
            <dl>
              {(Object.keys(columnFields) as (keyof typeof columnFields)[]).map(
                (field) => {
                  if (
                    JSON.stringify(before[field]) ===
                    JSON.stringify(after[field])
                  )
                    return null;
                  const display = (column: DatabaseColumn) =>
                    field === "type"
                      ? t(`types.${column.type}`)
                      : field === "scale"
                        ? t(`scale.${column.scale ?? 0}`)
                        : value(column[field]);
                  return diff(
                    field,
                    t(columnFields[field]),
                    display(before),
                    display(after),
                  );
                },
              )}
            </dl>
          </div>
        );
      })}
    </div>
  );
}

export function DatabaseHistory({
  databaseId,
  table,
  canConfigure,
}: {
  databaseId: string;
  table: Pick<
    DatabaseTable,
    | "id"
    | "name"
    | "rowAccess"
    | "accessModes"
    | "ownRowsOnly"
    | "editorsReadOnly"
  >;
  canConfigure: boolean;
}) {
  const { t } = useT("databaseTable");
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<DatabaseChange>();
  const { editorRead, editorWrite } = accessModesForTable(table);
  const canUndo = canConfigure || editorWrite !== "none";
  const target = { databaseId, tableId: table.id };
  const history = useAction(getDatabaseChanges);
  const load = (offset = 0) => history.execute({ ...target, offset });
  const page = history.result.data;
  const undo = useAction(undoDatabaseChange, {
    onSuccess: () => {
      setSelected(undefined);
      load();
    },
  });
  const issue = undo.result.validationErrors?.changeId?._errors?.[0];
  if (!canConfigure && (editorRead === "none" || editorRead === "filter"))
    return null;
  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (undo.isPending) return;
          setOpen(next);
          if (next) {
            undo.reset();
            history.reset();
            load();
          }
        }}
      >
        <DialogTrigger
          render={<Button size="icon" variant="ghost" />}
          aria-label={t("labelHistory")}
          title={t("labelHistory")}
        >
          <History />
        </DialogTrigger>
        <DialogContent className="flex max-h-[85dvh] flex-col sm:max-w-2xl">
          <DialogHeader className="pe-8">
            <DialogTitle className="wrap-anywhere">
              {t("labelTableHistory", { name: table.name })}
            </DialogTitle>
            <DialogDescription>
              {t(canUndo ? "descriptionHistory" : "descriptionHistoryReadOnly")}
            </DialogDescription>
          </DialogHeader>
          {undo.hasSucceeded && <p role="status">{t("labelUndoSuccess")}</p>}
          {history.isPending && (
            <p role="status" className="text-muted-foreground">
              {t("labelLoadingHistory")}
            </p>
          )}
          {history.hasErrored && (
            <Alert variant="destructive">
              <AlertDescription>
                {t("errorHistory")}
                <ButtonAction
                  variant="outline"
                  isPending={history.isPending}
                  onClick={() => load()}
                >
                  {t("labelRetry")}
                </ButtonAction>
              </AlertDescription>
            </Alert>
          )}
          {page && !history.isPending && !history.hasErrored && (
            <>
              {!page.changes.length ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyTitle>{t("labelHistoryEmpty")}</EmptyTitle>
                  </EmptyHeader>
                </Empty>
              ) : (
                <ol className="min-h-0 divide-y overflow-y-auto overscroll-contain px-1">
                  {page.changes.map((change) => (
                    <li
                      key={change.id}
                      className="flex flex-col items-start justify-between gap-2 py-4 first:pt-1 last:pb-1 sm:flex-row"
                    >
                      <ChangeSummary change={change} />
                      {canUndo &&
                        !change.undoneBy &&
                        (canConfigure || change.operation !== "columns") && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              undo.reset();
                              setSelected(change);
                            }}
                          >
                            <Undo2 data-icon="inline-start" />
                            {t("labelUndo")}
                          </Button>
                        )}
                    </li>
                  ))}
                </ol>
              )}
              {(page.newer != null || page.older != null) && (
                <DialogFooter>
                  <ButtonAction
                    variant="outline"
                    disabled={page.newer == null}
                    isPending={history.isPending}
                    onClick={() => load(page.newer)}
                  >
                    <ChevronLeft data-icon="inline-start" />
                    {t("labelNewer")}
                  </ButtonAction>
                  <ButtonAction
                    variant="outline"
                    disabled={page.older == null}
                    isPending={history.isPending}
                    onClick={() => load(page.older)}
                  >
                    {t("labelOlder")}
                    <ChevronRight data-icon="inline-end" />
                  </ButtonAction>
                </DialogFooter>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
      {canUndo && selected && (
        <AlertDialog
          open
          onOpenChange={(next) => {
            if (!next && !undo.isPending) setSelected(undefined);
          }}
        >
          <AlertDialogContent className="flex max-h-[85dvh] flex-col">
            <AlertDialogHeader>
              <AlertDialogTitle>{t("labelConfirmUndo")}</AlertDialogTitle>
              <AlertDialogDescription>
                {t("descriptionUndo")}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="min-h-0 overflow-y-auto overscroll-contain text-sm">
              <ChangeSummary change={selected} />
            </div>
            {undo.hasErrored && (
              <p role="alert" className="text-destructive text-sm">
                {issue
                  ? t(`undoErrors.${issue}`, { defaultValue: t("errorUndo") })
                  : t("errorUndo")}
              </p>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={undo.isPending}>
                {t("labelCancel")}
              </AlertDialogCancel>
              <ButtonAction
                isPending={undo.isPending}
                hasErrored={undo.hasErrored}
                onClick={() =>
                  undo.execute({
                    ...target,
                    changeId: selected.id,
                    scope:
                      selected.operation === "columns" ? "columns" : "rows",
                  })
                }
              >
                <Undo2 data-icon="inline-start" />
                {t("labelUndo")}
              </ButtonAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}
