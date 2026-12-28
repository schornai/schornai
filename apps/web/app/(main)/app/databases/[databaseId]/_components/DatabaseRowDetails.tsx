"use client";

import { Activity, useRef, useState, useTransition } from "react";
import { DatabaseCellPreview, columnIcons } from "./DatabaseCellPreview";
import type {
  DatabaseRow,
  DatabaseTable,
  WorkspaceDatabase,
} from "@schornio/aibox-package-database/database/_types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@schornio/aibox-package-ui/components/dialog";
import { Lock, Pencil, RotateCcw, Save, UserRound, X } from "lucide-react";
import { type RowEdit, useLeaseRenewal, useRowLease } from "./useRowLease";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { DatabaseDeleteDialog } from "./DatabaseDeleteDialog";
import { DatabaseRowFields } from "./DatabaseCellEditor";
import { FieldError } from "@schornio/aibox-package-ui/components/field";
import { lockRow } from "../_actions/lockRow";
import { updateRow } from "../_actions/updateRow";
import { useAction } from "next-safe-action/hooks";
import { useT } from "next-i18next/client";
import { usesRowOwner } from "@schornio/aibox-package-database/database/rowAccess";

type RecordProps = {
  database: WorkspaceDatabase;
  table: DatabaseTable;
  row: DatabaseRow;
  formatCell: (columnId: string, row: DatabaseRow) => string;
};

function RowValues({ database, table, row, formatCell }: RecordProps) {
  const { t } = useT("databaseTable");
  const pair =
    "grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-4";
  const label =
    "text-muted-foreground flex min-w-0 items-start gap-2 font-medium";
  return (
    <dl className="divide-y wrap-anywhere">
      {usesRowOwner(table) && (
        <div className={pair}>
          <dt className={label}>
            <UserRound className="mt-0.5 size-4 shrink-0" />
            {t("labelOwner")}
          </dt>
          <dd>
            <bdi>
              {row.owner?.name && row.owner.name !== row.owner.userId
                ? row.owner.name
                : t(row.owner ? "labelUnknownOwner" : "labelNoOwner")}
            </bdi>
          </dd>
        </div>
      )}
      {table.columns.map((column) => {
        const Icon = columnIcons[column.type];
        const value = row.values[column.id];
        const text = formatCell(column.id, row);
        return (
          <div key={column.id} className={pair}>
            <dt className={label} title={column.description}>
              <Icon className="mt-0.5 size-4 shrink-0" />
              <bdi>{column.name}</bdi>
            </dt>
            <dd className="min-w-0 whitespace-pre-wrap">
              {value == null ||
              value === "" ||
              (Array.isArray(value) && !value.length) ? (
                <span className="text-muted-foreground">{t("labelEmpty")}</span>
              ) : (
                <DatabaseCellPreview
                  column={column}
                  value={value}
                  text={text}
                  attachmentsUrl={`/api/databases/${database.id}/${table.id}/attachments`}
                />
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export function DatabaseRowDetails({
  database,
  table,
  row,
  title,
  formatCell,
  userId,
  canEdit,
  checkWrite,
  busy,
  suspended,
  onClose,
}: RecordProps & {
  title: string;
  userId: string;
  canEdit: boolean;
  checkWrite?: (row: DatabaseRow) => boolean;
  busy?: boolean;
  suspended?: "interrupted" | "refresh";
  onClose: () => void;
}) {
  const { t } = useT("databaseTable");
  const target = { databaseId: database.id, rowId: row.id, tableId: table.id };
  const schemaChanged = (edit: RowEdit) =>
    JSON.stringify(edit.columns) !== JSON.stringify(table.columns);
  const { edit, open, close, release, retry } = useRowLease<RowEdit>(
    target,
    userId,
    schemaChanged,
    suspended,
  );
  const [changes, setChanges] = useState<DatabaseRow["values"]>({});
  const [uploading, startUpload] = useTransition();
  const closeButton = useRef<HTMLButtonElement>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const canChange = canEdit && !row.lock;
  if (confirmDelete && !canChange) setConfirmDelete(false);
  if (edit && !canEdit) close(false);
  const save = useAction(updateRow, {
    onSuccess: () => {
      close(true);
      onClose();
    },
  });
  const columnChanged = edit && schemaChanged(edit);
  const lease = edit ? { ...target, lockToken: edit.lockToken } : undefined;
  const lockedOut = useLeaseRenewal(
    suspended ? undefined : lease,
    edit?.recovery,
    save.isPending,
    columnChanged,
  );
  const lock = useAction(lockRow, {
    onSuccess: ({ data }) => {
      if (!canEdit || !("values" in data) || !data.values) {
        release.execute({ ...target, lockToken: data.lockToken });
        return;
      }
      setChanges({});
      open({
        columns: table.columns,
        lockToken: data.lockToken,
        rowId: row.id,
        values: data.values,
      });
    },
  });
  const pending = lock.isPending || save.isPending || uploading;
  const values = { ...edit?.values, ...changes };
  const allowed = !edit || !checkWrite || checkWrite({ ...row, values });
  const canSave =
    edit &&
    canEdit &&
    !pending &&
    !busy &&
    !suspended &&
    !edit.recovery &&
    !lockedOut &&
    !columnChanged &&
    !edit.conflict &&
    allowed &&
    Object.keys(changes).length > 0;
  return (
    <Activity mode={suspended ? "hidden" : "visible"}>
      <Dialog
        open
        onOpenChange={(open) => {
          if (!open && !pending && !confirmDelete) onClose();
        }}
      >
        <DialogContent
          initialFocus={closeButton}
          className="flex max-h-[90dvh] flex-col sm:max-w-xl"
          showCloseButton={!pending}
        >
          <DialogHeader className="shrink-0 pe-7">
            <DialogTitle className="line-clamp-2 leading-snug wrap-anywhere">
              {title}
            </DialogTitle>
            <DialogDescription className="truncate">
              {table.name}
            </DialogDescription>
          </DialogHeader>
          {edit ? (
            <form
              className="flex min-h-0 flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (canSave && lease)
                  save.execute({ ...lease, values: changes });
              }}
            >
              <div className="-mx-3 min-h-0 overflow-y-auto px-3 py-1">
                <DatabaseRowFields
                  database={database}
                  tableId={table.id}
                  columns={edit.columns}
                  original={edit.values}
                  values={values}
                  busy={pending}
                  startUpload={startUpload}
                  change={(id, next) => {
                    // Untouched fields (including hidden link targets) must never be written back.
                    const original = edit.values[id] ?? null;
                    setChanges((current) => {
                      const patch = { ...current };
                      if (JSON.stringify(original) === JSON.stringify(next))
                        delete patch[id];
                      else patch[id] = next;
                      return patch;
                    });
                  }}
                />
              </div>
              {columnChanged ? (
                <FieldError>{t("errorRowColumnChanged")}</FieldError>
              ) : lockedOut ? (
                <div className="flex items-center justify-between gap-2">
                  <FieldError>{t("errorLease")}</FieldError>
                  <ButtonAction
                    type="button"
                    variant="outline"
                    disabled={pending}
                    onClick={retry}
                  >
                    <RotateCcw />
                    {t("labelRetry")}
                  </ButtonAction>
                </div>
              ) : edit.recovery ? (
                <p role="status" className="text-muted-foreground text-sm">
                  {t("descriptionCheckingLease")}
                </p>
              ) : edit.conflict ? (
                <FieldError>{t("errorRowConflict")}</FieldError>
              ) : !allowed ? (
                <FieldError>{t("errorRowRule")}</FieldError>
              ) : (
                save.hasErrored && (
                  <FieldError>{t("errorUpdateRow")}</FieldError>
                )
              )}
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  disabled={pending}
                >
                  {t("labelCancel")}
                </Button>
                <ButtonAction
                  type="submit"
                  isPending={save.isPending}
                  hasErrored={save.hasErrored}
                  disabled={!canSave}
                >
                  <Save />
                  {t("labelSave")}
                </ButtonAction>
              </DialogFooter>
            </form>
          ) : (
            <>
              <div className="-mx-1 overflow-y-auto px-1 py-1">
                <RowValues
                  database={database}
                  table={table}
                  row={row}
                  formatCell={formatCell}
                />
              </div>
              {canEdit && row.lock && (
                <p className="text-muted-foreground flex items-center gap-2 text-sm">
                  <Lock className="size-4 shrink-0" />
                  {t("labelLocked", { name: row.lock.name })}
                </p>
              )}
              {(lock.hasErrored || release.hasErrored) && (
                <FieldError>{t("errorLock")}</FieldError>
              )}
              <DialogFooter>
                {canChange && (
                  <Button
                    type="button"
                    variant="destructive"
                    className="sm:me-auto"
                    disabled={busy || pending}
                    onClick={() => setConfirmDelete(true)}
                  >
                    <X data-icon="inline-start" />
                    {t("labelDeleteRow")}
                  </Button>
                )}
                <Button
                  ref={closeButton}
                  type="button"
                  variant="outline"
                  disabled={pending}
                  onClick={onClose}
                >
                  {t("labelClose")}
                </Button>
                {canChange && (
                  <ButtonAction
                    type="button"
                    isPending={lock.isPending}
                    hasErrored={lock.hasErrored}
                    disabled={busy || pending}
                    onClick={() => lock.execute(target)}
                  >
                    <Pencil />
                    {t("labelEditRow")}
                  </ButtonAction>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
      {confirmDelete && (
        <DatabaseDeleteDialog
          target={target}
          onCancel={() => setConfirmDelete(false)}
          onDeleted={onClose}
        />
      )}
    </Activity>
  );
}
