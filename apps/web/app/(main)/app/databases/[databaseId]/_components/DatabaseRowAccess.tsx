"use client";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@schornio/aibox-package-ui/components/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@schornio/aibox-package-ui/components/field";
import { LockKeyhole, PencilOff, Save, UsersRound } from "lucide-react";
import {
  type RowAccess,
  type RowAccessRule,
  accessForTable,
  accessModesForTable,
  usesRowOwner,
} from "@schornio/aibox-package-database/database/rowAccess";
import { useId, useState } from "react";
import { Badge } from "@schornio/aibox-package-ui/components/badge";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { Checkbox } from "@schornio/aibox-package-ui/components/checkbox";
import type { DatabaseTable } from "@schornio/aibox-package-database/database/_types";
import { DatabaseTableAccessFields } from "./DatabaseTableAccessFields";
import { setTableRowAccess } from "../_actions/setTableRowAccess";
import { useAction } from "next-safe-action/hooks";
import { useT } from "next-i18next/client";

// Custom comparisons can widen access even if the mode stays the same.
function expanded(before: RowAccessRule, after: RowAccessRule) {
  return (
    before.mode !== "all" &&
    after.mode !== "none" &&
    JSON.stringify(before) !== JSON.stringify(after)
  );
}

export function DatabaseRowAccess({
  databaseId,
  table,
  tables,
  canConfigure,
}: {
  databaseId: string;
  table: DatabaseTable;
  tables: DatabaseTable[];
  canConfigure: boolean;
}) {
  const { t } = useT("databaseTable");
  const id = useId();
  const [draft, setDraft] = useState<RowAccess>();
  const [shareConfirmed, setShareConfirmed] = useState(false);
  const [writeConfirmed, setWriteConfirmed] = useState(false);
  const change = useAction(setTableRowAccess, {
    onSuccess: () => setDraft(undefined),
  });
  const saved = accessForTable(table);
  const modes = accessModesForTable(table);
  const value = draft ?? saved;
  const ownRowsOnly = modes.editorRead === "own" && modes.userRead === "own";
  const restricted = modes.editorRead !== "all" || modes.userRead !== "all";
  const share =
    expanded(saved.userRead, value.userRead) ||
    expanded(saved.editorRead, value.editorRead);
  const grantWrite = expanded(saved.editorWrite, value.editorWrite);
  const canSave =
    JSON.stringify(saved) !== JSON.stringify(value) &&
    (!share || shareConfirmed) &&
    (!grantWrite || writeConfirmed);

  function updateDraft(next?: RowAccess) {
    setDraft(next);
    setShareConfirmed(false);
    setWriteConfirmed(false);
    if (change.hasErrored) change.reset();
  }

  return (
    <>
      {canConfigure && !table.accessModes && (
        <Dialog
          open={!!draft}
          onOpenChange={(open) => {
            if (!change.isPending) updateDraft(open ? saved : undefined);
          }}
        >
          <DialogTrigger render={<Button variant="outline" size="sm" />}>
            <UsersRound aria-hidden />
            {t("labelRowAccess")}
          </DialogTrigger>
          <DialogContent className="max-h-[90dvh] overflow-y-auto data-nested-dialog-open:opacity-40 data-nested-dialog-open:blur-xs sm:max-w-md">
            <DialogHeader className="min-w-0 pe-8 wrap-anywhere">
              <DialogTitle>
                {t("labelTableRowAccess", { name: table.name })}
              </DialogTitle>
            </DialogHeader>
            <FieldGroup>
              <DatabaseTableAccessFields
                value={value}
                columns={table.columns}
                tables={tables}
                onChange={updateDraft}
                disabled={change.isPending}
              />
              {!usesRowOwner(table) &&
                usesRowOwner({ ...table, rowAccess: value }) && (
                  <p className="text-muted-foreground text-sm">
                    {t("descriptionExistingRows")}
                  </p>
                )}
              {share && (
                <Field
                  orientation="horizontal"
                  data-disabled={change.isPending}
                >
                  <Checkbox
                    id={id + "-share"}
                    checked={shareConfirmed}
                    onCheckedChange={setShareConfirmed}
                    disabled={change.isPending}
                  />
                  <FieldLabel htmlFor={id + "-share"}>
                    {t("labelConfirmVisibility")}
                  </FieldLabel>
                </Field>
              )}
              {grantWrite && (
                <Field
                  orientation="horizontal"
                  data-disabled={change.isPending}
                >
                  <Checkbox
                    id={id + "-write"}
                    checked={writeConfirmed}
                    onCheckedChange={setWriteConfirmed}
                    disabled={change.isPending}
                  />
                  <FieldLabel htmlFor={id + "-write"}>
                    {t("labelConfirmWrites")}
                  </FieldLabel>
                </Field>
              )}
              {change.hasErrored && (
                <FieldError>{t("errorRowAccess")}</FieldError>
              )}
            </FieldGroup>
            <DialogFooter>
              <DialogClose
                disabled={change.isPending}
                render={<Button variant="outline" />}
              >
                {t("labelCancel")}
              </DialogClose>
              <ButtonAction
                disabled={!canSave}
                isPending={change.isPending}
                hasErrored={change.hasErrored}
                onClick={() =>
                  change.execute({
                    databaseId,
                    rowAccess: value,
                    tableId: table.id,
                  })
                }
              >
                <Save aria-hidden />
                {t("labelSave")}
              </ButtonAction>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      {restricted && (
        <Badge
          variant="secondary"
          title={t(
            ownRowsOnly ? "descriptionOwnRowsOnly" : "descriptionReadRules",
          )}
        >
          <LockKeyhole aria-hidden />
          {t(ownRowsOnly ? "labelOwnRowsOnly" : "labelReadRules")}
        </Badge>
      )}
      {modes.editorWrite !== "all" &&
        !(ownRowsOnly && modes.editorWrite === "own") && (
          <Badge
            variant="secondary"
            className="h-auto max-w-full whitespace-normal"
            title={t(
              modes.editorWrite === "none"
                ? "descriptionEditorsReadOnly"
                : "descriptionWriteRules",
            )}
          >
            <PencilOff aria-hidden />
            {t(
              modes.editorWrite === "none"
                ? "labelEditorsReadOnly"
                : "labelWriteRules",
            )}
          </Badge>
        )}
    </>
  );
}
