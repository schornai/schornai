"use client";

import type {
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
} from "@schornio/aibox-package-ui/components/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@schornio/aibox-package-ui/components/field";
import { Parentheses, Plus, X } from "lucide-react";
import {
  type RowFilter,
  filterOperators,
  maxFilterText,
  maxRowFilters,
  needsFilterValue,
  ownerColumn,
  retainRowFilters,
  validRowFilter,
} from "@schornio/aibox-package-database/database/rowFilters";
import { isNumeric, linkOptions } from "./tableDisplay";
import { useId, useRef, useState } from "react";
import { Badge } from "@schornio/aibox-package-ui/components/badge";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { DatabaseChoice } from "./DatabaseChoice";
import { Input } from "@schornio/aibox-package-ui/components/input";
import { useT } from "next-i18next/client";

function newCondition(column: DatabaseColumn): RowFilter {
  return {
    columnId: column.id,
    operator:
      column.id === ownerColumn.id
        ? "isCurrentUser"
        : filterOperators(column.type)[0]!,
    value: column.type === "checkbox" ? true : undefined,
  };
}

function operatorLabel(
  column: DatabaseColumn,
  operator: RowFilter["operator"],
) {
  if (column.type === "select" && column.multiple) {
    if (operator === "equals") return "contains";
    if (operator === "notEquals") return "notContains";
  }
  return operator;
}

function FilterValue({
  column,
  tables,
  filter,
  onChange,
}: {
  column: DatabaseColumn;
  tables: DatabaseTable[];
  filter: RowFilter;
  onChange: (value: RowFilter["value"]) => void;
}) {
  const { t, i18n } = useT("databaseTable");
  const id = useId();
  const { type } = column;
  const { value } = filter;
  if (type === "checkbox")
    return (
      <DatabaseChoice
        label={t("labelValue")}
        options={[
          { label: t("labelYes"), value: "true" },
          { label: t("labelNo"), value: "false" },
        ]}
        value={String(value)}
        onChange={(next) => onChange(next === "true")}
      />
    );
  if (type === "link" || type === "select") {
    const options =
      type === "link"
        ? linkOptions(
            tables.find(({ id }) => id === column.targetTableId),
            i18n.language,
            [t("labelNo"), t("labelYes")],
          )
        : (column.options ?? []).map((item) => ({ label: item, value: item }));
    return (
      <DatabaseChoice
        label={t("labelValue")}
        options={[{ label: t("labelChooseValue"), value: "" }, ...options]}
        value={String(value ?? "")}
        onChange={(next) => onChange(next || undefined)}
      />
    );
  }
  const numeric = isNumeric(type) || type === "duration" || type === "rating";
  const invalid = value !== undefined && !validRowFilter(column, filter);
  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id}>
        {t(
          type === "duration"
            ? "labelSeconds"
            : type === "attachment"
              ? "labelFilename"
              : "labelValue",
        )}
      </FieldLabel>
      <Input
        id={id}
        type={
          numeric
            ? "number"
            : type === "date" || type === "time"
              ? type
              : "text"
        }
        value={typeof value === "boolean" ? "" : (value ?? "")}
        step={type === "time" ? 1 : numeric ? "any" : undefined}
        maxLength={maxFilterText}
        aria-invalid={invalid}
        onChange={({ currentTarget }) =>
          onChange(
            !currentTarget.value
              ? undefined
              : numeric
                ? currentTarget.valueAsNumber
                : currentTarget.value,
          )
        }
      />
      {invalid && <FieldError>{t("errorFilterValue")}</FieldError>}
    </Field>
  );
}

type Range = { from: number; to: number };

function groupRanges(filters: RowFilter[]) {
  const starts: number[] = [];
  const groups: Range[] = [];
  const depths = filters.map(({ open = 0, close = 0 }, index) => {
    for (let i = 0; i < open; i++) starts.push(index);
    const depth = starts.length;
    for (let i = 0; i < close; i++)
      groups.push({ from: starts.pop()!, to: index });
    return depth;
  });
  // Adding a pair must leave every existing pair intact, including nested groups.
  const available: Range[] = [];
  for (let from = 0; from < filters.length; from++) {
    for (let to = from + 1; to < filters.length; to++) {
      if (depths.slice(from, to + 1).includes(maxRowFilters)) break;
      if (
        groups.every(
          ({ from: start, to: end }) =>
            (from !== start || to !== end) &&
            (to < start ||
              from > end ||
              (from <= start && to >= end) ||
              (from >= start && to <= end)),
        )
      )
        available.push({ from, to });
    }
  }
  return { available, groups };
}

function FilterGroups({
  filters,
  byId,
  preview,
  onChange,
  onClose,
}: {
  filters: RowFilter[];
  byId: Map<string, DatabaseColumn>;
  preview: string;
  onChange: (filters: RowFilter[]) => void;
  onClose: () => void;
}) {
  const { t } = useT("databaseTable");
  const { available, groups } = groupRanges(filters);
  const popup = useRef<HTMLDivElement>(null);
  const [from, setFrom] = useState(available[0]?.from);
  const [end, setEnd] = useState<number>();
  const ends = available
    .filter((pair) => pair.from === from)
    .map(({ to }) => to);
  const to = end ?? ends.at(-1);
  function option(index: number) {
    const column = byId.get(filters[index]!.columnId);
    return {
      label: `${index + 1} · ${column?.name ?? t("labelUnavailable")}`,
      value: String(index),
    };
  }
  function change({ from, to }: Range, delta: 1 | -1) {
    const next = filters.slice();
    next[from] = {
      ...next[from]!,
      open: (next[from]!.open ?? 0) + delta || undefined,
    };
    next[to] = {
      ...next[to]!,
      close: (next[to]!.close ?? 0) + delta || undefined,
    };
    onChange(next);
    onClose();
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        ref={popup}
        initialFocus={popup}
        className="max-h-[85dvh] overflow-y-auto sm:max-w-md"
      >
        <DialogHeader>
          <DialogTitle>{t("labelParentheses")}</DialogTitle>
          <DialogDescription>{t("descriptionParentheses")}</DialogDescription>
        </DialogHeader>
        <div
          className="bg-muted rounded-md p-2 text-center font-medium wrap-anywhere"
          dir="ltr"
        >
          {preview}
        </div>
        {groups.length > 0 && (
          <ul className="divide-y">
            {groups.map((range, index) => {
              const labels = { from: range.from + 1, to: range.to + 1 };
              return (
                <li
                  key={index}
                  className="flex items-center justify-between gap-2 py-1"
                >
                  {t("labelGroupRange", labels)}
                  <Button
                    type="button"
                    variant="destructive"
                    size="icon-sm"
                    aria-label={t("labelRemoveGroup", labels)}
                    onClick={() => change(range, -1)}
                  >
                    <X />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
        {from !== undefined && to !== undefined && (
          <FieldGroup className="grid grid-cols-2 gap-3">
            <DatabaseChoice
              label={t("labelFromCondition")}
              options={Array.from(
                new Set(available.map((pair) => pair.from)),
                option,
              )}
              value={String(from)}
              onChange={(value) => {
                setFrom(Number(value));
                setEnd(undefined);
              }}
            />
            <DatabaseChoice
              label={t("labelToCondition")}
              options={ends.map(option)}
              value={String(to)}
              onChange={(value) => setEnd(Number(value))}
            />
          </FieldGroup>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("labelCancel")}
          </Button>
          {from !== undefined && to !== undefined && (
            <Button type="button" onClick={() => change({ from, to }, 1)}>
              {t("labelAddGroup")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DatabaseFilters({
  columns: tableColumns,
  tables,
  filters,
  accessLabel,
  addColumn,
  onApply,
  onClose,
}: {
  columns: DatabaseColumn[];
  tables: DatabaseTable[];
  filters: RowFilter[];
  accessLabel?: string;
  addColumn?: DatabaseColumn;
  onApply: (filters: RowFilter[]) => void;
  onClose: () => void;
}) {
  const { t } = useT("databaseTable");
  const access = accessLabel !== undefined;
  const columns = access
    ? [...tableColumns, { ...ownerColumn, name: t("labelOwner") }]
    : tableColumns;
  const [draft, setDraft] = useState(() => {
    const first = addColumn ?? (!filters.length && columns[0]);
    return first ? [...filters, newCondition(first)] : filters;
  });
  const added = useRef(false);
  const [editingGroups, setEditingGroups] = useState(false);
  const byId = new Map(columns.map((column) => [column.id, column]));
  const choices = columns.map(({ id, name }) => ({ label: name, value: id }));
  const joins = [
    { label: t("labelAnd"), value: "and" },
    { label: t("labelOr"), value: "or" },
  ];
  const preview = draft
    .map(({ join, open = 0, close = 0 }, index) => {
      const before = index
        ? (join === "or" ? t("labelOr") : t("labelAnd")) + " "
        : "";
      return before + "(".repeat(open) + (index + 1) + ")".repeat(close);
    })
    .join(" ");
  const complete =
    (!access || draft.length > 0) &&
    draft.every((filter) =>
      validRowFilter(byId.get(filter.columnId), filter, access),
    );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="flex max-h-[85dvh] flex-col data-nested-dialog-open:opacity-40 data-nested-dialog-open:blur-xs sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{accessLabel ?? t("labelFilterRows")}</DialogTitle>
          <DialogDescription>
            {t(access ? "descriptionAccessFilters" : "descriptionFilters")}
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex min-h-0 flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            // The access editor can open from the new table form.
            event.stopPropagation();
            if (complete) onApply(draft);
          }}
        >
          {draft.length > 1 && (
            <div
              role="status"
              dir="ltr"
              className="bg-muted max-h-20 overflow-y-auto rounded-md p-2 text-center font-medium wrap-anywhere"
            >
              {preview}
            </div>
          )}
          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain p-1">
            {draft.map((filter, index) => {
              const column = byId.get(filter.columnId);
              const update = (next: RowFilter) =>
                setDraft(draft.with(index, next));
              const operators: readonly RowFilter["operator"][] =
                column?.id === ownerColumn.id
                  ? ["isCurrentUser", "isNotCurrentUser"]
                  : column
                    ? filterOperators(column.type, access)
                    : [];
              return (
                <div
                  key={index}
                  role="group"
                  aria-label={t("labelConditionNumber", { index: index + 1 })}
                  ref={(node) => {
                    if (node && added.current && index === draft.length - 1) {
                      added.current = false;
                      node.scrollIntoView({ block: "nearest" });
                      node
                        .querySelector<HTMLElement>('[role="combobox"]')
                        ?.focus();
                    }
                  }}
                  className="flex items-start gap-2 sm:items-end"
                >
                  <Badge
                    variant="secondary"
                    className="mt-7 size-6 px-0 sm:mt-0 sm:mb-1"
                  >
                    {index + 1}
                  </Badge>
                  <FieldGroup className="min-w-0 flex-1 gap-2 sm:grid sm:grid-cols-[7rem_repeat(3,minmax(0,1fr))]">
                    {index > 0 ? (
                      <DatabaseChoice
                        label={t("labelJoin")}
                        options={joins}
                        value={filter.join ?? "and"}
                        onChange={(join) =>
                          update({
                            ...filter,
                            join: join === "or" ? "or" : undefined,
                          })
                        }
                      />
                    ) : (
                      <div className="hidden sm:block" />
                    )}
                    <DatabaseChoice
                      label={t("labelColumn")}
                      options={choices}
                      value={filter.columnId}
                      onChange={(id) =>
                        update({ ...filter, ...newCondition(byId.get(id)!) })
                      }
                    />
                    {column && (
                      <DatabaseChoice
                        label={t("labelCondition")}
                        options={operators.map((value) => ({
                          label: t(
                            `filterOperators.${operatorLabel(column, value)}`,
                          ),
                          value,
                        }))}
                        value={filter.operator}
                        onChange={(next) => {
                          const operator = operators.find(
                            (item) => item === next,
                          )!;
                          update({
                            ...filter,
                            operator,
                            value: needsFilterValue(operator)
                              ? (filter.value ?? newCondition(column).value)
                              : undefined,
                          });
                        }}
                      />
                    )}
                    {column && needsFilterValue(filter.operator) && (
                      <FilterValue
                        column={column}
                        filter={filter}
                        tables={tables}
                        onChange={(value) => update({ ...filter, value })}
                      />
                    )}
                  </FieldGroup>
                  <Button
                    type="button"
                    variant="destructive"
                    size="icon-sm"
                    className="mt-6 shrink-0 sm:mt-0"
                    aria-label={t("labelRemoveCondition", { index: index + 1 })}
                    onClick={() =>
                      setDraft(retainRowFilters(draft, (_, i) => i !== index))
                    }
                  >
                    <X />
                  </Button>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-start"
              disabled={!columns.length || draft.length >= maxRowFilters}
              onClick={() => {
                added.current = true;
                setDraft([...draft, newCondition(columns[0]!)]);
              }}
            >
              <Plus data-icon="inline-start" />
              {t("labelAddCondition")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={draft.length < 2 && !draft[0]?.open}
              onClick={() => setEditingGroups(true)}
            >
              <Parentheses data-icon="inline-start" />
              {t("labelParentheses")}
            </Button>
          </div>
          <DialogFooter>
            <Button
              type="button"
              className="sm:me-auto"
              variant="ghost"
              disabled={!draft.length}
              onClick={() => setDraft([])}
            >
              {t("labelClearFilters")}
            </Button>
            <Button type="button" variant="outline" onClick={onClose}>
              {t("labelCancel")}
            </Button>
            <Button type="submit" disabled={!complete}>
              {t("labelApply")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
      {editingGroups && (
        <FilterGroups
          filters={draft}
          byId={byId}
          preview={preview}
          onChange={setDraft}
          onClose={() => setEditingGroups(false)}
        />
      )}
    </Dialog>
  );
}
