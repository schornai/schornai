"use client";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@schornio/aibox-package-ui/components/alert-dialog";
import type {
  deleteColumnSchema,
  deleteRowSchema,
} from "@schornio/aibox-package-database/database/_schema";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { X } from "lucide-react";
import { deleteColumn } from "../_actions/deleteColumn";
import { deleteRow } from "../_actions/deleteRow";
import { useAction } from "next-safe-action/hooks";
import { useT } from "next-i18next/client";
import type { z } from "zod";

export type DatabaseRemoval = z.infer<
  typeof deleteRowSchema | typeof deleteColumnSchema
>;

export function DatabaseDeleteDialog({
  target,
  onCancel,
  onDeleted,
}: {
  target: DatabaseRemoval;
  onCancel: () => void;
  onDeleted: () => void;
}) {
  const { t } = useT("databaseTable");
  const removeRow = useAction(deleteRow, { onSuccess: onDeleted });
  const removeColumn = useAction(deleteColumn, { onSuccess: onDeleted });
  const removingRow = "rowId" in target;
  const remove = removingRow ? removeRow : removeColumn;
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !remove.isPending) onCancel();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t(removingRow ? "labelDeleteRow" : "labelDeleteColumn")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t(
              removingRow ? "descriptionDeleteRow" : "descriptionDeleteColumn",
            )}
          </AlertDialogDescription>
          {remove.hasErrored && (
            <p role="alert" className="text-destructive text-sm">
              {t(
                removingRow
                  ? "errorDeleteRow"
                  : removeColumn.result.validationErrors?.expectedColumn?._errors?.includes(
                        "DATABASE_CHANGED",
                      )
                    ? "errorColumnChanged"
                    : "errorDeleteColumn",
              )}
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
            onClick={() => {
              if (removingRow) removeRow.execute(target);
              else removeColumn.execute(target);
            }}
          >
            <X />
            {t("labelDelete")}
          </ButtonAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
