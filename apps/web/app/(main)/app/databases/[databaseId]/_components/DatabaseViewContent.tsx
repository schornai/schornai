"use client";

import { Activity, useState } from "react";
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
  type DatabaseMoveValues,
  type SavedDatabaseView,
  resolveView,
} from "@schornio/aibox-package-database/database/views";
import type {
  DatabaseRow,
  DatabaseTable,
  WorkspaceDatabase,
} from "@schornio/aibox-package-database/database/_types";
import { LoaderCircle, Pencil, Table2, X } from "lucide-react";
import { editableTable, tableDisplay } from "./tableDisplay";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { DatabaseCalendar } from "./DatabaseCalendar";
import { DatabaseKanban } from "./DatabaseKanban";
import { DatabaseRowDetails } from "./DatabaseRowDetails";
import { DatabaseSchedule } from "./DatabaseSchedule";
import { DatabaseViewEditor } from "./DatabaseViewEditor";
import Link from "next/link";
import { databaseAppPath } from "@schornio/aibox-package-utils/appPaths";
import { deleteDatabaseView } from "../_actions/deleteDatabaseView";
import { linkLabelColumn } from "@schornio/aibox-package-database/database/linkLabelColumn";
import { moveDatabaseRow } from "../_actions/moveDatabaseRow";
import { previewCardMove } from "./kanbanOrder";
import { setDatabaseKanbanColumns } from "../_actions/setDatabaseKanbanColumns";
import { useAction } from "next-safe-action/hooks";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";

export function DatabaseViewContent({
  database,
  table,
  view,
  userId,
  canWrite,
  canConfigure,
  suspended,
  previewing,
  onPreview,
}: {
  database: WorkspaceDatabase;
  table: DatabaseTable;
  view: SavedDatabaseView;
  userId: string;
  canWrite: boolean;
  canConfigure: boolean;
  suspended?: "interrupted" | "refresh";
  previewing?: boolean;
  onPreview?: (table: DatabaseTable, saved: Promise<boolean>) => void;
}) {
  const { t, i18n } = useT("databaseTable");
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState<SavedDatabaseView>();
  const path = databaseAppPath(database.id, table.id);
  const target = { databaseId: database.id, tableId: table.id };
  const remove = useAction(deleteDatabaseView, {
    onSuccess: () => {
      setRemoving(undefined);
      router.replace(path);
    },
  });
  const move = useAction(moveDatabaseRow);
  const reorder = useAction(setDatabaseKanbanColumns);
  const fields = resolveView(table.columns, view, table.id);
  const { checkWrite, writableRows, rowNumbers } = editableTable(
    table,
    userId,
    canWrite,
    canConfigure,
  );
  const busy = move.isPending || reorder.isPending || !!previewing;
  const writable = (row: DatabaseRow) =>
    writableRows.has(row.id) && !writableRows.get(row.id)?.lock;
  const canMove = (row: DatabaseRow) => !busy && writable(row);
  const { preview, formatCell } = tableDisplay(
    table,
    database.tables,
    i18n.language,
    [t("labelNo"), t("labelYes")],
    undefined,
    t("labelUnavailable"),
  );
  const [openedId, setOpenedId] = useState<string>();
  const row = openedId
    ? table.rows.find((item) => item.id === openedId)
    : undefined;
  if (openedId && !row) setOpenedId(undefined);
  function openRow(item: DatabaseRow) {
    setOpenedId(item.id);
  }
  const titleId = view.titleColumnId ?? linkLabelColumn(table.columns)?.id;
  function label(row: DatabaseRow) {
    return (
      (titleId && preview(titleId, row).trim()) ||
      t("views.labelRow", { number: rowNumbers.get(row.id) })
    );
  }
  async function onMove(
    row: DatabaseRow,
    values: DatabaseRow["values"],
    beforeRowId: string | null = null,
  ) {
    if (!canMove(row)) return false;
    const keys = fields?.moveColumns ?? [];
    const expectedValues: DatabaseMoveValues = {};
    const patch: DatabaseMoveValues = {};
    for (const key of keys) {
      const previous = row.values[key];
      expectedValues[key] =
        typeof previous === "string" || typeof previous === "number"
          ? previous
          : null;
      const next = values[key];
      if (view.kind === "gantt" && previous === next) continue;
      if (next === null || typeof next === "string" || typeof next === "number")
        patch[key] = next;
    }
    if (reorder.hasErrored) reorder.reset();
    const saved = move
      .executeAsync({
        ...target,
        ...(view.kind === "kanban" && { beforeRowId }),
        expectedValues,
        rowId: row.id,
        values: patch,
        viewId: view.id,
      })
      .then(
        (result) => !!result?.data,
        () => false,
      );
    if (view.kind === "kanban")
      onPreview?.(previewCardMove(table, row.id, patch, beforeRowId), saved);
    if (view.kind === "gantt")
      onPreview?.(
        {
          ...table,
          rows: table.rows.map((item) =>
            item.id === row.id
              ? { ...item, values: { ...item.values, ...patch } }
              : item,
          ),
        },
        saved,
      );
    return saved;
  }
  function onReorder(
    expectedOrder: (string | null)[],
    order: (string | null)[],
  ) {
    if (busy || !canConfigure || view.kind !== "kanban") return;
    if (move.hasErrored) move.reset();
    const saved = reorder
      .executeAsync({
        ...target,
        expectedOrder,
        groupColumnId: view.groupColumnId,
        order,
        viewId: view.id,
      })
      .then(
        (result) => !!result?.data,
        () => false,
      );
    onPreview?.({ ...table, kanbanColumnOrder: order }, saved);
  }
  const detail =
    fields?.kind === "kanban"
      ? table.columns.find((c) => c.id !== titleId && c.type === "date")
      : undefined;
  const contents = (
    <ContainerMain className="flex max-w-none min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          render={<Link href={path} />}
        >
          <Table2 />
          {table.name}
        </Button>
        <span className="text-muted-foreground text-sm">
          {t(`views.${view.kind}`)}
        </span>
        {busy && (
          <LoaderCircle
            className="size-4 animate-spin"
            role="status"
            aria-label={t("views.labelSaving")}
          />
        )}
        {canConfigure && (
          <div className="ms-auto flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => setEditing(true)}
            >
              <Pencil />
              {t("views.labelEdit")}
            </Button>
            <Button
              size="icon-sm"
              variant="destructive"
              disabled={busy}
              aria-label={t("views.labelDelete")}
              title={t("views.labelDelete")}
              onClick={() => {
                remove.reset();
                setRemoving(view);
              }}
            >
              <X />
            </Button>
          </div>
        )}
      </div>
      {(move.hasErrored || reorder.hasErrored) && (
        <Alert variant="destructive">
          <AlertDescription role="alert">
            {t(reorder.hasErrored ? "views.errorReorder" : "views.errorMove")}
          </AlertDescription>
        </Alert>
      )}
      {!fields ? (
        <Alert>
          <AlertDescription>
            {t(
              canConfigure
                ? "views.descriptionRepair"
                : "views.descriptionUnavailable",
            )}
          </AlertDescription>
        </Alert>
      ) : fields.kind === "kanban" ? (
        <DatabaseKanban
          table={table}
          tables={database.tables}
          groupColumn={fields.groupColumn}
          label={label}
          onOpen={openRow}
          subtitle={detail ? (row) => preview(detail.id, row) : undefined}
          busy={busy}
          canMove={writable}
          onReorder={canConfigure ? onReorder : undefined}
          onMove={onMove}
        />
      ) : fields.kind === "calendar" ? (
        <DatabaseCalendar
          key={fields.dateColumn.id + ":" + fields.dateColumn.timeColumnId}
          table={table}
          dateColumn={fields.dateColumn}
          label={label}
          onOpen={openRow}
          canMove={canMove}
          onMove={onMove}
          isPending={move.isPending}
        />
      ) : (
        <DatabaseSchedule
          key={fields.moveColumns?.join(":")}
          table={table}
          {...fields}
          label={label}
          onOpen={openRow}
          canMove={writable}
          busy={busy}
          onMove={onMove}
        />
      )}
      {canConfigure && editing && (
        <DatabaseViewEditor
          database={database}
          table={table}
          view={view}
          onClose={() => setEditing(false)}
        />
      )}
      {canConfigure && removing && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open && !remove.isPending) setRemoving(undefined);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t("views.labelConfirmDelete", { name: removing.name })}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {t("views.descriptionDelete")}
              </AlertDialogDescription>
              {remove.hasErrored && (
                <p role="alert" className="text-destructive text-sm">
                  {t("views.errorDelete")}
                </p>
              )}
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={remove.isPending}>
                {t("labelCancel")}
              </AlertDialogCancel>
              <ButtonAction
                variant="destructive"
                isPending={remove.isPending}
                hasErrored={remove.hasErrored}
                onClick={() =>
                  remove.execute({ ...target, expectedView: removing })
                }
              >
                <X />
                {t("labelDelete")}
              </ButtonAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </ContainerMain>
  );
  return (
    <>
      <Activity mode={suspended ? "hidden" : "visible"}>{contents}</Activity>
      {row && (
        <DatabaseRowDetails
          key={row.id}
          database={database}
          table={table}
          row={row}
          title={label(row)}
          formatCell={formatCell}
          userId={userId}
          canEdit={writableRows.has(row.id)}
          checkWrite={checkWrite}
          busy={busy}
          suspended={suspended}
          onClose={() => setOpenedId(undefined)}
        />
      )}
    </>
  );
}
