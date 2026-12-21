"use client";

import type {
  DatabaseColumn,
  DatabaseTable,
  WorkspaceDatabase,
} from "@schornio/aibox-package-database/database/_types";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@schornio/aibox-package-ui/components/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@schornio/aibox-package-ui/components/field";
import { Save, X } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { DatabaseChoice } from "./DatabaseChoice";
import { Input } from "@schornio/aibox-package-ui/components/input";
import { Switch } from "@schornio/aibox-package-ui/components/switch";
import { Textarea } from "@schornio/aibox-package-ui/components/textarea";
import { columnTypeSchema } from "@schornio/aibox-package-database/database/_schema";
import { isNumeric } from "./tableDisplay";
import { saveColumn } from "../_actions/saveColumn";
import { useAction } from "next-safe-action/hooks";
import { useT } from "next-i18next/client";

function Toggle({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked?: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <Field orientation="horizontal">
      <Switch
        id={id}
        checked={checked ?? false}
        onCheckedChange={onChange}
        disabled={disabled}
      />
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
    </Field>
  );
}

type ColumnDraft = Omit<DatabaseColumn, "id"> & {
  id?: string;
  newTimeColumnName?: string;
};

function suggestTimeName(
  date: string,
  time: string,
  columns: DatabaseColumn[],
) {
  const names = new Set(columns.map((item) => item.name));
  names.add(date.trim());
  const combined = [date.trim(), time].filter(Boolean).join(" · ");
  if (combined.length <= 200 && !names.has(combined)) return combined;
  let name = time;
  for (let n = 2; names.has(name); n++) name = `${time} ${n}`;
  return name;
}

function availableTimes(columns: DatabaseColumn[], dateId?: string) {
  const used = new Set(
    columns
      .filter((item) => item.id !== dateId)
      .map((item) => item.timeColumnId),
  );
  return columns
    .filter(({ type, id }) => type === "time" && id !== dateId && !used.has(id))
    .map(({ id, name }) => ({ label: name, value: id }));
}

export function DatabaseColumnEditor({
  database,
  table,
  column,
  onClose,
  onRemove,
}: {
  database: WorkspaceDatabase;
  table: DatabaseTable;
  column?: DatabaseColumn;
  onClose: () => void;
  onRemove: () => void;
}) {
  const id = useId();
  const { t } = useT("databaseTable");
  const [draft, setDraft] = useState<ColumnDraft>(
    column ?? { name: "", type: "text" },
  );
  const [options, setOptions] = useState(column?.options?.join("\n") ?? "");
  const [invalid, setInvalid] = useState(false);
  const save = useAction(saveColumn, { onSuccess: onClose });
  const hasValues = Boolean(
    column && table.rows.some((row) => row.values[column.id] != null),
  );
  const linkedDate =
    column?.type === "time"
      ? table.columns.find((item) => item.timeColumnId === column.id)
      : undefined;
  const timeName = draft.newTimeColumnName?.trim();
  const invalidTimeName =
    timeName !== undefined &&
    (!timeName ||
      timeName === draft.name.trim() ||
      table.columns.some(
        (item) => item.id !== column?.id && item.name === timeName,
      ));
  const change = (patch: Partial<ColumnDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setInvalid(false);
    if (save.hasErrored) save.reset();
  };
  const changeTime = (value: string) => {
    change({
      newTimeColumnName:
        value === "new"
          ? suggestTimeName(draft.name, t("types.time"), table.columns)
          : undefined,
      timeColumnId: value === "none" || value === "new" ? undefined : value,
    });
  };
  const changeType = (value: string) => {
    const type = columnTypeSchema.parse(value);
    setDraft({
      description: draft.description,
      id: draft.id,
      name: draft.name,
      type,
      ...(type === "currency" ? { currency: "EUR", fixedDecimals: 2 } : {}),
      ...(type === "link"
        ? {
            targetTableId:
              database.tables.find((item) => item.id !== table.id)?.id ??
              table.id,
          }
        : {}),
    });
    setInvalid(false);
    if (save.hasErrored) save.reset();
  };
  const submit = () => {
    const choices = options
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (
      !draft.name.trim() ||
      invalidTimeName ||
      (draft.type === "select" &&
        (choices.length === 0 || new Set(choices).size !== choices.length)) ||
      (isNumeric(draft.type) &&
        ((draft.min ?? -Infinity) > (draft.max ?? Infinity) ||
          (draft.defaultValue !== undefined &&
            (draft.defaultValue < (draft.min ?? -Infinity) ||
              draft.defaultValue > (draft.max ?? Infinity)))))
    ) {
      setInvalid(true);
      return;
    }
    const { newTimeColumnName, ...input } = draft;
    save.execute({
      column: input.type === "select" ? { ...input, options: choices } : input,
      expectedColumn: column,
      ...(newTimeColumnName !== undefined
        ? { newTimeColumnName: timeName }
        : {}),
      databaseId: database.id,
      tableId: table.id,
    });
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !save.isPending) onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {t(column ? "labelEditColumn" : "labelNewColumn")}
          </DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!save.isPending) submit();
          }}
          className="flex flex-col gap-5"
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={id}>{t("labelName")}</FieldLabel>
              <Input
                id={id}
                autoFocus
                required
                maxLength={200}
                value={draft.name}
                onChange={(event) => change({ name: event.target.value })}
              />
            </Field>
            <DatabaseChoice
              label={t("labelColumnType")}
              value={draft.type}
              onChange={changeType}
              disabled={hasValues || Boolean(linkedDate)}
              options={columnTypeSchema.options.map((value) => ({
                label: t(`types.${value}`),
                value,
              }))}
            />
            {linkedDate && (
              <FieldDescription>
                {t("descriptionLinkedDate", { name: linkedDate.name })}
              </FieldDescription>
            )}
            {draft.type === "date" && (
              <>
                <Field>
                  <DatabaseChoice
                    label={t("labelLinkTime")}
                    value={
                      timeName !== undefined
                        ? "new"
                        : (draft.timeColumnId ?? "none")
                    }
                    onChange={changeTime}
                    options={[
                      { label: t("labelNoTime"), value: "none" },
                      { label: t("labelCreateTimeColumn"), value: "new" },
                      ...availableTimes(table.columns, column?.id),
                    ]}
                  />
                  <FieldDescription>
                    {t("descriptionLinkTime")}
                  </FieldDescription>
                </Field>
                {draft.newTimeColumnName !== undefined && (
                  <Field data-invalid={invalid && invalidTimeName}>
                    <FieldLabel htmlFor={id + "-time-name"}>
                      {t("labelTimeColumnName")}
                    </FieldLabel>
                    <Input
                      id={id + "-time-name"}
                      required
                      maxLength={200}
                      value={draft.newTimeColumnName}
                      aria-invalid={invalid && invalidTimeName}
                      onChange={(event) =>
                        change({ newTimeColumnName: event.target.value })
                      }
                    />
                    {invalid && invalidTimeName && (
                      <FieldError>{t("errorTimeColumnName")}</FieldError>
                    )}
                  </Field>
                )}
              </>
            )}
            {isNumeric(draft.type) && (
              <>
                {draft.type === "currency" && (
                  <DatabaseChoice
                    label={t("labelCurrency")}
                    value={draft.currency ?? "EUR"}
                    onChange={(currency) => change({ currency })}
                    options={Intl.supportedValuesOf("currency").map(
                      (value) => ({ label: value, value }),
                    )}
                  />
                )}
                <Toggle
                  label={t("labelUseGrouping")}
                  checked={draft.useGrouping ?? true}
                  onChange={(useGrouping) => change({ useGrouping })}
                />
                <Toggle
                  label={t("labelFixed")}
                  checked={draft.fixedDecimals !== undefined}
                  onChange={(enabled) =>
                    change({ fixedDecimals: enabled ? 2 : undefined })
                  }
                />
                <div className="flex gap-3">
                  {draft.fixedDecimals !== undefined && (
                    <Field>
                      <FieldLabel htmlFor={id + "-decimals"}>
                        {t("labelDecimals")}
                      </FieldLabel>
                      <Input
                        id={id + "-decimals"}
                        type="number"
                        min={0}
                        max={20}
                        required
                        defaultValue={draft.fixedDecimals}
                        onChange={(event) =>
                          change({ fixedDecimals: event.target.valueAsNumber })
                        }
                      />
                    </Field>
                  )}
                  <DatabaseChoice
                    label={t("labelScale")}
                    value={String(draft.scale ?? 0)}
                    onChange={(scale) =>
                      change({
                        scale: Number(scale) as DatabaseColumn["scale"],
                      })
                    }
                    options={["0", "3", "6", "9"].map((value) => ({
                      label: t(`scale.${value}`),
                      value,
                    }))}
                  />
                </div>
                <div className="flex gap-3">
                  {(["defaultValue", "min", "max"] as const).map((key) => (
                    <Field key={draft.type + key}>
                      <FieldLabel htmlFor={id + "-" + key}>
                        {t("numeric." + key)}
                      </FieldLabel>
                      <Input
                        id={id + "-" + key}
                        type="number"
                        step="any"
                        defaultValue={draft[key]}
                        onChange={(event) =>
                          change({
                            [key]:
                              event.target.value === ""
                                ? undefined
                                : event.target.valueAsNumber,
                          })
                        }
                      />
                    </Field>
                  ))}
                </div>
              </>
            )}
            {draft.type === "select" && (
              <Field>
                <FieldLabel htmlFor={id + "-options"}>
                  {t("labelChoices")}
                </FieldLabel>
                <Textarea
                  id={id + "-options"}
                  required
                  rows={4}
                  value={options}
                  onChange={(event) => {
                    setOptions(event.target.value);
                    setInvalid(false);
                    if (save.hasErrored) save.reset();
                  }}
                />
                <FieldDescription>{t("descriptionChoices")}</FieldDescription>
              </Field>
            )}
            {(draft.type === "select" || draft.type === "attachment") && (
              <Toggle
                label={t(
                  draft.type === "select"
                    ? "labelMultiple"
                    : "labelMultipleAttachments",
                )}
                checked={draft.multiple}
                disabled={hasValues && draft.type === "select"}
                onChange={(multiple) => change({ multiple })}
              />
            )}
            {draft.type === "attachment" && (
              <Toggle
                label={t("labelImagesOnly")}
                checked={draft.imagesOnly}
                onChange={(imagesOnly) => change({ imagesOnly })}
              />
            )}
            {draft.type === "rating" && (
              <Toggle
                label={t("labelHalfStars")}
                checked={draft.halfStars}
                onChange={(halfStars) => change({ halfStars })}
              />
            )}
            {draft.type === "link" && (
              <DatabaseChoice
                disabled={hasValues}
                label={t("labelTargetTable")}
                value={draft.targetTableId ?? ""}
                onChange={(targetTableId) => change({ targetTableId })}
                options={database.tables.map(({ id, name }) => ({
                  label: name,
                  value: id,
                }))}
              />
            )}
            <Field>
              <FieldLabel htmlFor={id + "-description"}>
                {t("labelDescription")}
              </FieldLabel>
              <Textarea
                id={id + "-description"}
                maxLength={10000}
                rows={2}
                value={draft.description ?? ""}
                onChange={(event) =>
                  change({ description: event.target.value })
                }
              />
            </Field>
            {invalid && !invalidTimeName && (
              <FieldError>
                {t(draft.type === "select" ? "errorChoices" : "errorColumn")}
              </FieldError>
            )}
            {save.hasErrored && (
              <FieldError>
                {t(
                  save.result.validationErrors?.expectedColumn?._errors?.includes(
                    "DATABASE_CHANGED",
                  )
                    ? "errorColumnChanged"
                    : "errorColumn",
                )}
              </FieldError>
            )}
          </FieldGroup>
          <DialogFooter>
            {column && (
              <Button
                variant="destructive"
                className="sm:me-auto"
                type="button"
                disabled={save.isPending}
                onClick={onRemove}
              >
                <X />
                {t("labelDeleteColumn")}
              </Button>
            )}
            <Button
              variant="outline"
              type="button"
              disabled={save.isPending}
              onClick={onClose}
            >
              {t("labelCancel")}
            </Button>
            <ButtonAction
              type="submit"
              isPending={save.isPending}
              hasErrored={save.hasErrored}
            >
              <Save />
              {t("labelSave")}
            </ButtonAction>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
