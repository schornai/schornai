"use client";

import { type CellEdit, useLeaseRenewal } from "./useRowLease";
import type {
  CellValue,
  DatabaseAttachment,
  DatabaseColumn,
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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@schornio/aibox-package-ui/components/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@schornio/aibox-package-ui/components/input-group";
import {
  Paperclip,
  Plus,
  RotateCcw,
  Save,
  Star,
  StarHalf,
  X,
} from "lucide-react";
import {
  type RefObject,
  useActionState,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import { columnDisplay, isNumeric, linkOptions } from "./tableDisplay";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { Checkbox } from "@schornio/aibox-package-ui/components/checkbox";
import { DatabaseChoice } from "./DatabaseChoice";
import { Input } from "@schornio/aibox-package-ui/components/input";
import { Textarea } from "@schornio/aibox-package-ui/components/textarea";
import { addRow } from "../_actions/addRow";
import { attachmentSchema } from "@schornio/aibox-package-database/database/_schema";
import { cn } from "@schornio/aibox-package-ui/lib/utils";
import { updateRow } from "../_actions/updateRow";
import { useAction } from "next-safe-action/hooks";
import { useT } from "next-i18next/client";
import { validateCells } from "@schornio/aibox-package-database/database/_validation";

const images = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
];

function RatingField({
  value,
  halfStars,
  onChange,
}: {
  value: number;
  halfStars?: boolean;
  onChange: (value: number) => void;
}) {
  const { t, i18n } = useT("databaseTable");
  const name = useId();
  const [hovered, setHovered] = useState<number>();
  const preview = hovered ?? value;
  const label = (rating: number) =>
    t("labelRating", { rating: rating.toLocaleString(i18n.language) });

  return (
    <FieldSet className="gap-1">
      <FieldLegend variant="label">{label(preview)}</FieldLegend>
      <div className="flex items-center gap-2">
        <div
          className="flex min-w-0"
          dir="ltr"
          onPointerLeave={() => setHovered(undefined)}
        >
          {[1, 2, 3, 4, 5].map((star) => (
            <span
              key={star}
              className="has-[:focus-visible]:ring-ring relative flex size-12 items-center justify-center rounded-md has-[:focus-visible]:ring-2"
            >
              <Star
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute size-8",
                  preview >= star
                    ? "text-primary fill-current"
                    : "text-muted-foreground",
                )}
              />
              {preview === star - 0.5 && (
                <StarHalf
                  aria-hidden="true"
                  className="text-primary pointer-events-none absolute size-8 fill-current"
                />
              )}
              {(halfStars ? [star - 0.5, star] : [star]).map((rating) => (
                <input
                  key={rating}
                  type="radio"
                  name={name}
                  value={rating}
                  checked={value === rating}
                  aria-label={label(rating)}
                  className="h-full min-w-0 flex-1 cursor-pointer appearance-none outline-none"
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") setHovered(rating);
                  }}
                  onChange={() => {
                    setHovered(undefined);
                    onChange(rating);
                  }}
                />
              ))}
            </span>
          ))}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("labelReset")}
          title={t("labelReset")}
          disabled={!value}
          onClick={() => onChange(0)}
        >
          <RotateCcw />
        </Button>
      </div>
    </FieldSet>
  );
}

function CellField({
  database,
  tableId,
  column,
  value,
  draft,
  setDraft,
  time,
  setTime,
  busy,
  startUpload,
  label,
  autoFocus,
  focusTime,
  timeInput,
}: {
  database: WorkspaceDatabase;
  tableId: string;
  column: DatabaseColumn;
  value?: CellValue;
  draft: CellValue;
  setDraft: (value: CellValue) => void;
  time: string | null;
  setTime: (value: string | null) => void;
  busy: boolean;
  startUpload: ReturnType<typeof useTransition>[1];
  label?: string;
  autoFocus?: boolean;
  focusTime?: boolean;
  timeInput?: RefObject<HTMLInputElement | null>;
}) {
  const { t, i18n } = useT("databaseTable");
  const id = useId();
  const timeColumnId = column.type === "date" ? column.timeColumnId : undefined;
  const timeOnly = Boolean(timeColumnId && time && !draft);
  const url = `/api/databases/${database.id}/${tableId}/attachments`;
  const attachments = Array.isArray(draft)
    ? draft.filter(
        (file): file is DatabaseAttachment => typeof file !== "string",
      )
    : [];
  const [failedUpload, upload] = useActionState(
    async (_: boolean, files: File[]) => {
      const next = column.multiple ? [...attachments] : [];
      if (next.length + files.length > (column.multiple ? 10 : 1)) return true;
      try {
        for (const file of files) {
          if (
            !attachmentSchema.shape.size.safeParse(file.size).success ||
            (column.imagesOnly && !images.includes(file.type))
          )
            return true;
          const response = await fetch(
            url + "?" + new URLSearchParams({ name: file.name }).toString(),
            {
              body: file,
              headers: { "x-database-column": column.id },
              method: "POST",
            },
          );
          if (!response.ok) return true;
          next.push(attachmentSchema.parse(await response.json()));
          setDraft([...next]);
        }
        return false;
      } catch {
        return true;
      }
    },
    false,
  );
  const type = column.type;
  const numeric = isNumeric(type) || type === "duration";
  const options = column.options ?? [];
  const selected = Array.isArray(draft)
    ? draft.filter((item): item is string => typeof item === "string")
    : [];
  const scalar =
    typeof draft === "string" || typeof draft === "number" ? draft : "";
  const check = type === "checkbox";
  const field = () => {
    if (timeColumnId)
      return (
        <FieldGroup className="gap-3 sm:flex-row sm:items-end">
          <Field data-disabled={busy} className="min-w-0 sm:flex-1">
            <FieldLabel htmlFor={id}>{label ?? t("types.date")}</FieldLabel>
            <Input
              id={id}
              type="date"
              autoFocus={autoFocus && !focusTime}
              disabled={busy}
              defaultValue={scalar}
              aria-describedby={timeOnly ? id + "-hint" : undefined}
              onChange={(event) => setDraft(event.target.value || null)}
            />
          </Field>
          {time === null ? (
            <Button
              type="button"
              variant="outline"
              className="self-start sm:self-end"
              disabled={busy}
              onClick={() => setTime("")}
            >
              <Plus data-icon="inline-start" />
              {t("labelAddTime")}
            </Button>
          ) : (
            <Field data-disabled={busy} className="min-w-0 sm:flex-1">
              <FieldLabel htmlFor={id + "-time"}>{t("types.time")}</FieldLabel>
              <InputGroup>
                <InputGroupInput
                  id={id + "-time"}
                  ref={timeInput}
                  type="time"
                  step={1}
                  autoFocus={time === ""}
                  disabled={busy}
                  defaultValue={time}
                  onChange={(event) => setTime(event.target.value)}
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    variant="destructive"
                    size="icon-xs"
                    aria-label={t("labelRemoveTime")}
                    title={t("labelRemoveTime")}
                    disabled={busy}
                    onClick={() => setTime(null)}
                  >
                    <X />
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
            </Field>
          )}
        </FieldGroup>
      );
    if (type === "attachment")
      return (
        <Field>
          <FieldLabel htmlFor={id}>{label ?? t("labelAttachments")}</FieldLabel>
          {attachments.map((file) => (
            <div key={file.path} className="flex items-center gap-2">
              <Paperclip className="size-4 shrink-0" />
              {Array.isArray(value) &&
              value.some(
                (original) =>
                  typeof original !== "string" && original.path === file.path,
              ) ? (
                <a
                  className="flex-1 truncate underline"
                  href={
                    url +
                    "?" +
                    new URLSearchParams({ path: file.path }).toString()
                  }
                  download={file.name}
                >
                  {file.name}
                </a>
              ) : (
                <span className="flex-1 truncate">{file.name}</span>
              )}
              <Button
                type="button"
                size="icon-sm"
                variant="destructive"
                aria-label={t("labelRemoveAttachment", { name: file.name })}
                disabled={busy}
                onClick={() =>
                  setDraft(
                    attachments.filter((item) => item.path !== file.path),
                  )
                }
              >
                <X />
              </Button>
            </div>
          ))}
          <Input
            id={id}
            type="file"
            accept={column.imagesOnly ? images.join(",") : undefined}
            multiple={column.multiple}
            disabled={busy}
            onChange={(event) => {
              const files = Array.from(event.currentTarget.files ?? []);
              event.currentTarget.value = "";
              if (files.length) startUpload(() => upload(files));
            }}
          />
          <FieldDescription>
            {t(
              column.multiple
                ? "descriptionAttachments"
                : "descriptionAttachment",
            )}{" "}
            {column.imagesOnly && t("descriptionImagesOnly")}
          </FieldDescription>
          {failedUpload && <FieldError>{t("errorUpload")}</FieldError>}
        </Field>
      );
    if (type === "select" && column.multiple)
      return (
        <FieldSet>
          <FieldLegend>{label ?? t("labelChoices")}</FieldLegend>
          {options.map((choice, index) => (
            <Field key={choice} orientation="horizontal">
              <Checkbox
                id={id + index}
                checked={selected.includes(choice)}
                onCheckedChange={(enabled) =>
                  setDraft(
                    enabled
                      ? [...selected, choice]
                      : selected.filter((item) => item !== choice),
                  )
                }
              />
              <FieldLabel htmlFor={id + index}>{choice}</FieldLabel>
            </Field>
          ))}
        </FieldSet>
      );
    if (type === "select" || type === "link") {
      const choices =
        type === "select"
          ? options.map((option) => ({ label: option, value: option }))
          : linkOptions(
              database.tables.find(
                (table) => table.id === column.targetTableId,
              ),
              i18n.language,
              [t("labelNo"), t("labelYes")],
            );
      return (
        <DatabaseChoice
          value={String(scalar)}
          onChange={(next) => setDraft(next || null)}
          disabled={busy}
          label={label ?? t(type === "select" ? "labelChoice" : "labelRecord")}
          options={[{ label: t("labelEmpty"), value: "" }, ...choices]}
        />
      );
    }
    if (type === "rating")
      return (
        <RatingField
          value={Number(scalar)}
          halfStars={column.halfStars}
          onChange={setDraft}
        />
      );
    const inputType = numeric ? "number" : type === "phone" ? "tel" : type;
    return (
      <Field orientation={check ? "horizontal" : "vertical"}>
        <FieldLabel htmlFor={id}>
          {label ??
            t(
              type === "duration"
                ? "labelSeconds"
                : check
                  ? "labelChecked"
                  : "labelValue",
            )}
        </FieldLabel>
        {check ? (
          <Checkbox
            id={id}
            checked={draft === true}
            onCheckedChange={setDraft}
          />
        ) : type === "markdown" ? (
          <Textarea
            id={id}
            autoFocus={autoFocus}
            rows={8}
            maxLength={100000}
            className="min-h-40"
            value={scalar}
            placeholder={t("descriptionMarkdown")}
            onChange={(event) => setDraft(event.target.value || null)}
          />
        ) : (
          <Input
            id={id}
            autoFocus={autoFocus}
            type={inputType}
            step={
              type === "duration" || type === "time"
                ? 1
                : numeric
                  ? "any"
                  : undefined
            }
            min={type === "duration" ? 0 : column.min}
            max={column.max}
            maxLength={100000}
            defaultValue={scalar}
            onChange={(event) =>
              setDraft(
                event.target.value === ""
                  ? null
                  : numeric
                    ? event.target.valueAsNumber
                    : event.target.value,
              )
            }
          />
        )}
        {label && type === "duration" && (
          <FieldDescription>{t("labelSeconds")}</FieldDescription>
        )}
        {type === "percent" && (
          <FieldDescription>{t("descriptionPercent")}</FieldDescription>
        )}
        {type === "phone" && (
          <FieldDescription>{t("descriptionPhone")}</FieldDescription>
        )}
        {Boolean(column.scale) && (
          <FieldDescription>{t("descriptionUnscaled")}</FieldDescription>
        )}
      </Field>
    );
  };
  return (
    <>
      {field()}
      {timeOnly && (
        <FieldDescription role="status" id={id + "-hint"}>
          {t("descriptionTimeOnly")}
        </FieldDescription>
      )}
    </>
  );
}

export function DatabaseCellEditor({
  database,
  tableId,
  rowId,
  column,
  lockToken,
  value,
  timeValue,
  recovery,
  retry,
  columnChanged,
  conflict,
  focusTime = false,
  acceptsValues,
  onClose,
}: CellEdit & {
  database: WorkspaceDatabase;
  tableId: string;
  retry?: () => void;
  columnChanged?: boolean;
  acceptsValues?: (values: Record<string, CellValue>) => boolean;
  onClose: (saved: boolean) => void;
}) {
  const { t, i18n } = useT("databaseTable");
  const [uploading, startUpload] = useTransition();
  const [draft, setDraft] = useState(value);
  const [confirmed, setConfirmed] = useState(false);
  if (recovery && confirmed) setConfirmed(false);
  const confirmId = useId();
  const timeColumnId = column.type === "date" ? column.timeColumnId : undefined;
  const timeInput = useRef<HTMLInputElement>(null);
  // null hides the time field. An empty string keeps it open while typing.
  const [time, setTime] = useState(
    typeof timeValue === "string" ? timeValue : focusTime ? "" : null,
  );

  const lease = { databaseId: database.id, lockToken, rowId, tableId };
  const save = useAction(updateRow, { onSuccess: () => onClose(true) });
  const lockedOut = useLeaseRenewal(
    { ...lease, columnId: column.id },
    recovery,
    save.isPending,
    columnChanged,
  );
  const busy = save.isPending || uploading;
  const values = { [column.id]: draft };
  if (timeColumnId) values[timeColumnId] = time || null;
  const allowed = !acceptsValues || acceptsValues(values);
  const canSave =
    allowed &&
    !recovery &&
    !lockedOut &&
    !columnChanged &&
    (!conflict || confirmed);
  const currentValue =
    conflict && !columnChanged
      ? columnDisplay(
          column,
          database.tables,
          i18n.language,
          [t("labelNo"), t("labelYes")],
          t("labelUnavailable"),
        )(conflict.value)
      : undefined;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose(false);
      }}
    >
      <DialogContent
        initialFocus={focusTime ? timeInput : undefined}
        className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
      >
        <DialogHeader>
          <DialogTitle>{column.name}</DialogTitle>
          <DialogDescription className="whitespace-pre-wrap">
            {column.description ||
              t(timeColumnId ? "descriptionAllDay" : `types.${column.type}`)}
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (busy || !canSave) return;
            save.execute({ ...lease, values });
          }}
          className="flex flex-col gap-5"
        >
          <CellField
            database={database}
            tableId={tableId}
            column={column}
            value={value}
            draft={draft}
            setDraft={setDraft}
            time={time}
            setTime={setTime}
            timeInput={timeInput}
            focusTime={focusTime}
            autoFocus
            busy={busy}
            startUpload={startUpload}
          />
          {!allowed && <FieldError>{t("errorRowRule")}</FieldError>}
          {columnChanged ? (
            <FieldError>{t("errorCellColumnChanged")}</FieldError>
          ) : lockedOut ? (
            <Field>
              <FieldError>{t("errorLease")}</FieldError>
              {retry && (
                <ButtonAction
                  type="button"
                  variant="outline"
                  onClick={retry}
                  disabled={busy}
                >
                  <RotateCcw />
                  {t("labelRetry")}
                </ButtonAction>
              )}
            </Field>
          ) : recovery ? (
            <p role="status" className="text-muted-foreground text-sm">
              {t("descriptionCheckingLease")}
            </p>
          ) : (
            conflict && (
              <Field>
                <FieldError>{t("errorCellConflict")}</FieldError>
                <div className="bg-muted max-h-32 overflow-auto rounded-md p-3 text-sm wrap-anywhere whitespace-pre-wrap">
                  {currentValue || t("labelEmpty")}
                  {typeof conflict.timeValue === "string" &&
                    ` · ${conflict.timeValue}`}
                </div>
                <Field orientation="horizontal">
                  <Checkbox
                    id={confirmId}
                    checked={confirmed}
                    onCheckedChange={setConfirmed}
                  />
                  <FieldLabel htmlFor={confirmId}>
                    {t("labelOverwriteCell")}
                  </FieldLabel>
                </Field>
              </Field>
            )
          )}
          {save.hasErrored && <FieldError>{t("errorCell")}</FieldError>}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onClose(false)}
              disabled={busy}
            >
              {t("labelCancel")}
            </Button>
            <ButtonAction
              type="submit"
              isPending={busy}
              hasErrored={save.hasErrored}
              disabled={!canSave}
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

export function DatabaseRowFields({
  database,
  tableId,
  columns,
  values,
  original,
  change,
  busy,
  startUpload,
}: {
  database: WorkspaceDatabase;
  tableId: string;
  columns: DatabaseColumn[];
  values: Record<string, CellValue>;
  original?: Record<string, CellValue>;
  change: (id: string, next: CellValue) => void;
  busy: boolean;
  startUpload: ReturnType<typeof useTransition>[1];
}) {
  const fieldIds = new Set(columns.map(({ id }) => id));
  return (
    <FieldGroup className="wrap-anywhere [&_fieldset]:min-w-0">
      {columns.map((column, index) => {
        // Only fold the time into a date when it has no field of its own.
        const field =
          column.timeColumnId && fieldIds.has(column.timeColumnId)
            ? { ...column, timeColumnId: undefined }
            : column;
        const timeId = field.timeColumnId;
        const time = timeId && values[timeId];
        const rating = column.type === "rating";
        return (
          <FieldSet key={column.id} disabled={busy} className="gap-2">
            {rating && <FieldLegend variant="label">{column.name}</FieldLegend>}
            <CellField
              database={database}
              tableId={tableId}
              column={field}
              value={original?.[column.id]}
              label={column.name}
              draft={values[column.id] ?? null}
              setDraft={(value) => change(column.id, value)}
              time={typeof time === "string" ? time : null}
              setTime={(value) => {
                if (timeId) change(timeId, value);
              }}
              busy={busy}
              autoFocus={index === 0}
              startUpload={startUpload}
            />
            {column.description && (
              <FieldDescription>{column.description}</FieldDescription>
            )}
          </FieldSet>
        );
      })}
    </FieldGroup>
  );
}

/** A local draft has no row ID, lease or creation event until it is submitted. */
export function DatabaseNewRow({
  database,
  tableId,
  columns,
  columnChanged,
  acceptsValues,
  onClose,
}: {
  database: WorkspaceDatabase;
  tableId: string;
  columns: DatabaseColumn[];
  columnChanged?: boolean;
  acceptsValues?: (values: Record<string, CellValue>) => boolean;
  onClose: () => void;
}) {
  const { t } = useT("databaseTable");
  const [values, setValues] = useState<Record<string, CellValue>>(() =>
    validateCells(columns, {}, true),
  );
  const [uploading, startUpload] = useTransition();
  const create = useAction(addRow, { onSuccess: onClose });
  const busy = uploading || create.isPending;
  const allowed = !acceptsValues || acceptsValues(values);
  const canCreate =
    !columnChanged &&
    allowed &&
    Object.values(values).some((value) =>
      typeof value === "string"
        ? value.trim().length > 0
        : Array.isArray(value)
          ? value.length > 0
          : value !== null,
    );
  function change(id: string, next: CellValue) {
    setValues((current) => ({ ...current, [id]: next }));
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("labelNewRow")}</DialogTitle>
          <DialogDescription>{t("descriptionNewRow")}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (busy || !canCreate) return;
            const cells = { ...values };
            for (const { timeColumnId } of columns) {
              if (timeColumnId && cells[timeColumnId] === "")
                cells[timeColumnId] = null;
            }
            create.execute({ databaseId: database.id, tableId, values: cells });
          }}
        >
          <DatabaseRowFields
            database={database}
            tableId={tableId}
            columns={columns}
            values={values}
            change={change}
            busy={busy}
            startUpload={startUpload}
          />
          {columnChanged && (
            <FieldError>{t("errorRowColumnChanged")}</FieldError>
          )}
          {!allowed && <FieldError>{t("errorRowRule")}</FieldError>}
          {create.hasErrored && <FieldError>{t("errorRow")}</FieldError>}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={onClose}
            >
              {t("labelCancel")}
            </Button>
            <ButtonAction
              type="submit"
              isPending={busy}
              disabled={!canCreate || busy}
              hasErrored={create.hasErrored}
            >
              <Plus />
              {t("labelCreate")}
            </ButtonAction>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
