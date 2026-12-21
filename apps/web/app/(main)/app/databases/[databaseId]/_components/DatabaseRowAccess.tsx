"use client";

import {
  DatabaseTableAccessFields,
  type TableAccess,
} from "./DatabaseTableAccessFields";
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
import { useId, useState } from "react";
import { Badge } from "@schornio/aibox-package-ui/components/badge";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { Checkbox } from "@schornio/aibox-package-ui/components/checkbox";
import type { DatabaseTable } from "@schornio/aibox-package-database/database/_types";
import { setTableRowAccess } from "../_actions/setTableRowAccess";
import { useAction } from "next-safe-action/hooks";
import { useT } from "next-i18next/client";

export function DatabaseRowAccess({
  databaseId,
  table,
  canConfigure,
}: {
  databaseId: string;
  table: Pick<DatabaseTable, "id" | "name" | keyof TableAccess>;
  canConfigure: boolean;
}) {
  const { t } = useT("databaseTable");
  const id = useId();
  const [draft, setDraft] = useState<TableAccess>();
  const [shareConfirmed, setShareConfirmed] = useState(false);
  const [writeConfirmed, setWriteConfirmed] = useState(false);
  const change = useAction(setTableRowAccess, {
    onSuccess: () => setDraft(undefined),
  });
  const { ownRowsOnly = false, editorsReadOnly = false } = table;
  const value = draft ?? { editorsReadOnly, ownRowsOnly };
  const visibilityChanged = ownRowsOnly !== value.ownRowsOnly;
  const writingChanged = editorsReadOnly !== value.editorsReadOnly;
  const share = visibilityChanged && ownRowsOnly;
  const grantWrite = writingChanged && editorsReadOnly;
  const canSave =
    (visibilityChanged || writingChanged) &&
    (!share || shareConfirmed) &&
    (!grantWrite || writeConfirmed);

  function updateDraft(next?: TableAccess) {
    setDraft(next);
    setShareConfirmed(false);
    setWriteConfirmed(false);
    if (change.hasErrored) change.reset();
  }

  return (
    <>
      {canConfigure && (
        <Dialog
          open={!!draft}
          onOpenChange={(open) => {
            if (!change.isPending)
              updateDraft(open ? { editorsReadOnly, ownRowsOnly } : undefined);
          }}
        >
          <DialogTrigger render={<Button variant="outline" size="sm" />}>
            <UsersRound aria-hidden />
            {t("labelRowAccess")}
          </DialogTrigger>
          <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
            <DialogHeader className="min-w-0 pe-8 wrap-anywhere">
              <DialogTitle>
                {t("labelTableRowAccess", { name: table.name })}
              </DialogTitle>
            </DialogHeader>
            <FieldGroup>
              <DatabaseTableAccessFields
                value={value}
                onChange={updateDraft}
                disabled={change.isPending}
              />
              {visibilityChanged && value.ownRowsOnly && (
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
                    tableId: table.id,
                    ...(visibilityChanged
                      ? { ownRowsOnly: value.ownRowsOnly }
                      : {}),
                    ...(writingChanged
                      ? { editorsReadOnly: value.editorsReadOnly }
                      : {}),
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
      {ownRowsOnly && (
        <Badge variant="secondary" title={t("descriptionOwnRowsOnly")}>
          <LockKeyhole aria-hidden />
          {t("labelOwnRowsOnly")}
        </Badge>
      )}
      {editorsReadOnly && (
        <Badge
          variant="secondary"
          className="h-auto max-w-full whitespace-normal"
          title={t("descriptionEditorsReadOnly")}
        >
          <PencilOff aria-hidden />
          {t("labelEditorsReadOnly")}
        </Badge>
      )}
    </>
  );
}
