"use client";

import { Activity, Fragment, useState } from "react";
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
  ArrowDown,
  ArrowUp,
  Calendar,
  CalendarClock,
  CheckSquare,
  ChevronDown,
  Clock,
  Coins,
  FileText,
  Funnel,
  Globe,
  Group,
  Hash,
  Link2,
  List,
  Lock,
  Mail,
  Paperclip,
  Pencil,
  Percent,
  Phone,
  Plus,
  Square,
  Star,
  StarHalf,
  Timer,
  Type,
  UserRound,
  X,
} from "lucide-react";
import type {
  CellValue,
  DatabaseColumn,
  DatabaseRow,
  DatabaseTable,
  WorkspaceDatabase,
} from "@schornio/aibox-package-database/database/_types";
import { DatabaseCellEditor, DatabaseNewRow } from "./DatabaseCellEditor";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@schornio/aibox-package-ui/components/dropdown-menu";
import {
  NO_GROUP_KEY,
  toKey,
  useGroupSortView,
} from "@/lib/groupSortView/hook";
import {
  type RowFilter,
  createRowFilter,
  maxRowFilters,
  retainRowFilters,
  validRowFilter,
} from "@schornio/aibox-package-database/database/rowFilters";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@schornio/aibox-package-ui/components/table";
import {
  accessModesForTable,
  createRowWriter,
  usesRowOwner,
} from "@schornio/aibox-package-database/database/rowAccess";
import {
  canGroupColumn,
  columnLayout,
  isNumeric,
  tableDisplay,
} from "./tableDisplay";
import { AvatarUser } from "@schornio/aibox-package-ui/components/avatar-user";
import { Badge } from "@schornio/aibox-package-ui/components/badge";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import type { ColumnLayout } from "@schornio/aibox-package-database/config/viewPreferences";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { ContainerTable } from "@schornio/aibox-package-ui/components/container-table";
import { DatabaseColumnEditor } from "./DatabaseColumnEditor";
import { DatabaseColumnView } from "./DatabaseColumnView";
import { DatabaseFilters } from "./DatabaseFilters";
import { DatabaseRowAccess } from "./DatabaseRowAccess";
import { MarkdownProse } from "@schornio/aibox-package-ui/components/markdown-prose";
import type { Preferences } from "@/lib/groupSortView/types";
import { cn } from "@schornio/aibox-package-ui/lib/utils";
import { deleteColumn } from "../_actions/deleteColumn";
import { deleteRow } from "../_actions/deleteRow";
import { lockRow } from "../_actions/lockRow";
import { useAction } from "next-safe-action/hooks";
import { useCellLease } from "./useCellLease";
import { useT } from "next-i18next/client";
import { validateCells } from "@schornio/aibox-package-database/database/_validation";

const icons = {
  attachment: Paperclip,
  checkbox: CheckSquare,
  currency: Coins,
  date: Calendar,
  duration: Timer,
  email: Mail,
  link: Link2,
  markdown: FileText,
  number: Hash,
  percent: Percent,
  phone: Phone,
  rating: Star,
  select: List,
  text: Type,
  time: Clock,
  url: Globe,
};

function ColumnHeader({
  column,
  sort,
  group,
  setSort,
  setGroup,
  filtered,
  onFilter,
  onEdit,
}: {
  column: DatabaseColumn;
  sort?: string;
  group?: string;
  setSort: (value: string) => void;
  setGroup: (value: string) => void;
  filtered: boolean;
  onFilter?: () => void;
  onEdit?: () => void;
}) {
  const { t } = useT("databaseTable");
  const Icon = column.timeColumnId ? CalendarClock : icons[column.type];
  const ascending = column.id + ":asc";
  const descending = column.id + ":desc";
  const sorted = sort === ascending || sort === descending;
  const grouped = group === column.id;
  return (
    <TableHead
      className="border-s p-0"
      aria-sort={
        sorted ? (sort === descending ? "descending" : "ascending") : undefined
      }
    >
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              className="h-10 w-full justify-start rounded-none px-3"
            />
          }
          title={column.description ?? t(`types.${column.type}`)}
        >
          <Icon className="size-4 shrink-0" />
          <span className="max-w-64 truncate">{column.name}</span>
          {sorted && (sort === descending ? <ArrowDown /> : <ArrowUp />)}
          {grouped && <Group aria-label={t("labelGrouped")} />}
          {filtered && <Funnel aria-label={t("labelFiltered")} />}
          <ChevronDown className="text-muted-foreground ms-auto" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{t("labelSort")}</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={sorted ? sort : ""}
              onValueChange={(value) => setSort(String(value))}
            >
              <DropdownMenuRadioItem value={ascending}>
                <ArrowUp />
                {t("labelAscending")}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value={descending}>
                <ArrowDown />
                {t("labelDescending")}
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            {sorted && (
              <DropdownMenuItem onClick={() => setSort("none:asc")}>
                <X />
                {t("labelNoSort")}
              </DropdownMenuItem>
            )}
            {canGroupColumn(column.type) && (
              <DropdownMenuItem
                onClick={() => setGroup(grouped ? "none" : column.id)}
              >
                <Group />
                {t(grouped ? "labelNoGroup" : "labelGroup")}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem disabled={!onFilter} onClick={onFilter}>
              <Funnel />
              {t("labelFilterColumn")}
            </DropdownMenuItem>
          </DropdownMenuGroup>
          {onEdit && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onEdit}>
                <Pencil />
                {t("labelEditColumn")}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </TableHead>
  );
}

function Preview({
  column,
  value,
  text,
  attachmentsUrl,
}: {
  column: DatabaseColumn;
  value?: CellValue;
  text: string;
  attachmentsUrl: string;
}) {
  if (value == null && !text) return null;
  if (column.type === "markdown")
    return (
      <MarkdownProse
        images="alt"
        className="max-h-40 overflow-auto text-sm break-words whitespace-normal"
      >
        {text}
      </MarkdownProse>
    );
  if (column.type === "checkbox")
    return value ? (
      <CheckSquare className="size-4" aria-label={text} />
    ) : (
      <Square className="size-4" aria-label={text} />
    );
  if (column.type === "rating" && typeof value === "number")
    return (
      <span aria-label={text} className="inline-flex" dir="ltr">
        {[1, 2, 3, 4, 5].map((i) => (
          <span className="relative" key={i}>
            <Star
              className={cn(
                "size-4",
                value >= i ? "fill-current" : "text-muted-foreground",
              )}
            />
            {value === i - 0.5 && (
              <StarHalf className="absolute inset-0 size-4 fill-current" />
            )}
          </span>
        ))}
      </span>
    );
  if (column.type === "select")
    return (
      <div className="flex flex-wrap gap-1">
        {(Array.isArray(value) ? value : [value]).map(
          (choice) =>
            typeof choice === "string" && (
              <Badge variant="secondary" key={choice}>
                {choice}
              </Badge>
            ),
        )}
      </div>
    );
  if (column.type === "attachment" && Array.isArray(value))
    return (
      <div className="flex flex-col gap-1">
        {value.map(
          (file) =>
            typeof file !== "string" && (
              <a
                key={file.path}
                className="relative z-10 inline-flex w-fit max-w-full items-center gap-1 underline"
                download={file.name}
                href={
                  attachmentsUrl +
                  "?" +
                  new URLSearchParams({ path: file.path }).toString()
                }
              >
                <Paperclip className="size-4 shrink-0" />
                <span className="truncate">{file.name}</span>
              </a>
            ),
        )}
      </div>
    );
  return <span dir="auto">{text}</span>;
}

type Removal =
  { rowId: string } | { columnId: string; expectedColumn: DatabaseColumn };

const defaultView = { group: "none", sort: "none:asc" };

export function DatabaseGrid({
  database,
  table,
  userId,
  canWrite: canEditWorkspace,
  canConfigure,
  preferences,
  suspended,
}: {
  database: WorkspaceDatabase;
  table: DatabaseTable;
  userId: string;
  canWrite: boolean;
  canConfigure: boolean;
  preferences?: Preferences;
  suspended?: "interrupted" | "refresh";
}) {
  const { t, i18n } = useT("databaseTable");
  const access = accessModesForTable(table);
  const showOwner = usesRowOwner(table);
  const canWrite =
    canConfigure ||
    (canEditWorkspace &&
      access.editorRead !== "none" &&
      access.editorWrite !== "none");
  const checkWrite =
    canWrite && !canConfigure && !table.accessModes
      ? createRowWriter(table, userId)
      : undefined;
  const writableRows = new Map<string, DatabaseRow>();
  const rowNumbers = new Map<string, number>();
  for (const [index, row] of table.rows.entries()) {
    rowNumbers.set(row.id, index + 1);
    if (
      canWrite &&
      (row.canWrite ?? (checkWrite ? checkWrite(row) : !table.accessModes))
    )
      writableRows.set(row.id, row);
  }
  const [draft, setDraft] = useState<ColumnLayout>();
  const saved = columnLayout(table.columns, preferences?.columns);
  const layout = draft ? columnLayout(table.columns, draft) : saved;
  const layoutChanged = layout.some(
    ({ id, hidden, separateTime }, i) =>
      id !== saved[i]?.id ||
      hidden !== saved[i]?.hidden ||
      !!separateTime !== !!saved[i]?.separateTime,
  );
  // Once saved, follow future preference changes from the server again.
  if (draft && !layoutChanged) setDraft(undefined);
  const { byId, columns, preview, functions, headerId, headerSort } =
    tableDisplay(
      table,
      database.tables,
      i18n.language,
      [t("labelNo"), t("labelYes")],
      layout,
      t("labelUnavailable"),
    );
  const allHidden = !columns.length && table.columns.length > 0;
  const [filterEditor, setFilterEditor] = useState<{
    addColumn?: DatabaseColumn;
  }>();
  const [filterDraft, setFilterDraft] = useState<RowFilter[]>();
  const applicable = (rule: RowFilter) =>
    validRowFilter(byId.get(rule.columnId), rule);
  const savedFilters = retainRowFilters(preferences?.filters ?? [], applicable);
  const filters = filterDraft
    ? retainRowFilters(filterDraft, applicable)
    : savedFilters;
  const filteredHeaders = new Set(
    filters.map(({ columnId }) => headerId(columnId)),
  );
  const filtersChanged =
    filters.length !== savedFilters.length ||
    filters.some(
      ({ columnId, operator, value, join, open, close }, i) =>
        columnId !== savedFilters[i]?.columnId ||
        operator !== savedFilters[i]?.operator ||
        value !== savedFilters[i]?.value ||
        (join ?? "and") !== (savedFilters[i]?.join ?? "and") ||
        open !== savedFilters[i]?.open ||
        close !== savedFilters[i]?.close,
    );
  if (filterDraft && !filtersChanged) setFilterDraft(undefined);
  const rows = filters.length
    ? table.rows.filter(createRowFilter(table.columns, filters))
    : table.rows;
  const list = useGroupSortView(
    `/app/databases/${database.id}/${table.id}`,
    rows,
    functions,
    { ...defaultView, ...preferences },
    defaultView,
    { tablePreferences: { columns: layout, filters } },
  );
  const itemGroups = allHidden ? [] : list.itemGroups;
  const sort = headerSort(list.sort);
  const grouped = table.columns.find(
    ({ id, type }) => id === list.group && canGroupColumn(type),
  );
  const [column, setColumn] = useState<DatabaseColumn | "new">();
  const [removal, setRemoval] = useState<Removal>();
  const target = { databaseId: database.id, tableId: table.id };
  const [newRow, setNewRow] = useState<DatabaseColumn[]>();
  const removeRow = useAction(deleteRow, {
    onSuccess: () => setRemoval(undefined),
  });
  const removeColumn = useAction(deleteColumn, {
    onSuccess: () => {
      setRemoval(undefined);
      setColumn(undefined);
    },
  });
  const removingRow = removal && "rowId" in removal;
  const remove = removingRow ? removeRow : removeColumn;
  const columnChanged = (original: DatabaseColumn) =>
    JSON.stringify(byId.get(original.id)) !== JSON.stringify(original);
  const { edit, open, close, retry, release } = useCellLease(
    target,
    userId,
    columnChanged,
    suspended,
  );
  const [clickedColumn, setClickedColumn] = useState<string>();
  const lock = useAction(lockRow, {
    onSuccess: ({ input, data }) => {
      const current = byId.get(input.columnId);
      if (
        current &&
        current.timeColumnId === input.timeColumnId &&
        writableRows.has(input.rowId)
      )
        open({
          column: current,
          focusTime:
            !!current.timeColumnId && clickedColumn === current.timeColumnId,
          rowId: input.rowId,
          ...data,
        });
      else
        release.execute({
          ...target,
          lockToken: data.lockToken,
          rowId: input.rowId,
        });
    },
  });
  const pending = lock.isPending ? lock.input : undefined;
  const editingRow = edit && writableRows.get(edit.rowId);
  if (edit && !editingRow) close(false);
  if (removingRow && !writableRows.has(removal.rowId)) setRemoval(undefined);
  const canEditRow = (row: DatabaseRow) =>
    writableRows.has(row.id) && !row.lock;
  const showActions =
    canConfigure || itemGroups.some(([, items]) => items.some(canEditRow));
  const width = 1 + Number(showOwner) + columns.length + Number(showActions);
  const attachmentsUrl = `/api/databases/${database.id}/${table.id}/attachments`;
  const contents = (
    <ContainerMain className="flex max-w-none flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <DatabaseColumnView
          columns={table.columns}
          layout={layout}
          onApply={setDraft}
        />
        <Button
          variant={filters.length ? "secondary" : "outline"}
          size="sm"
          disabled={!table.columns.length}
          onClick={() => setFilterEditor({})}
        >
          <Funnel data-icon="inline-start" />
          {t("labelFilter")}
          {filters.length > 0 && <Badge>{filters.length}</Badge>}
        </Button>
        <DatabaseRowAccess
          databaseId={database.id}
          table={table}
          tables={database.tables}
          canConfigure={canConfigure}
        />
        {canConfigure &&
          (access.editorRead !== "all" || access.userRead !== "all") && (
            <span className="text-muted-foreground text-sm">
              {t("descriptionAdminRowAccess")}
            </span>
          )}
        {(!list.isUserPreferences || layoutChanged || filtersChanged) && (
          <>
            <ButtonAction
              size="sm"
              onClick={() => list.savePreferences()}
              isPending={list.savePreferencesIsPending}
              hasErrored={list.savePreferencesHasErrored}
              hasSucceeded={list.savePreferencesHasSucceeded}
            >
              {t("labelSaveView")}
            </ButtonAction>
            <Button
              variant="ghost"
              size="sm"
              disabled={list.savePreferencesIsPending}
              onClick={() => {
                setDraft(undefined);
                setFilterDraft(undefined);
                list.resetPreferences();
              }}
            >
              {t("labelReset")}
            </Button>
          </>
        )}
        <span
          role="status"
          className="text-muted-foreground ms-auto text-sm tabular-nums"
        >
          {filters.length
            ? t("labelFilteredRows", {
                count: table.rows.length,
                matches: rows.length,
              })
            : t("labelRows", { count: table.rows.length })}
        </span>
      </div>
      {filterEditor && (
        <DatabaseFilters
          columns={table.columns}
          tables={database.tables}
          filters={filters}
          addColumn={filterEditor.addColumn}
          onApply={(next) => {
            setFilterDraft(next);
            setFilterEditor(undefined);
          }}
          onClose={() => setFilterEditor(undefined)}
        />
      )}
      {(lock.hasErrored || release.hasErrored) && (
        <Alert variant="destructive">
          <AlertDescription>{t("errorLock")}</AlertDescription>
        </Alert>
      )}
      <ContainerTable>
        <Table aria-label={table.name}>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="w-14 text-center">#</TableHead>
              {showOwner && (
                <TableHead
                  className="border-s px-3"
                  title={t("descriptionOwner")}
                >
                  <span className="inline-flex items-center gap-2">
                    <UserRound className="size-4" aria-hidden />
                    {t("labelOwner")}
                  </span>
                </TableHead>
              )}
              {columns.map(({ column: item }) => (
                <ColumnHeader
                  key={item.id}
                  column={item}
                  sort={sort}
                  group={list.group}
                  setSort={list.setSort}
                  setGroup={list.setGroup}
                  filtered={filteredHeaders.has(item.id)}
                  onFilter={
                    filters.length < maxRowFilters
                      ? () => setFilterEditor({ addColumn: item })
                      : undefined
                  }
                  onEdit={canConfigure ? () => setColumn(item) : undefined}
                />
              ))}
              {showActions && (
                <TableHead className="w-12 border-s text-center">
                  {canConfigure && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("labelNewColumn")}
                      title={t("labelNewColumn")}
                      onClick={() => setColumn("new")}
                    >
                      <Plus />
                    </Button>
                  )}
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {!allHidden && !!table.rows.length && !rows.length && (
              <TableRow>
                <TableCell
                  className="h-24 text-center whitespace-normal"
                  colSpan={width}
                >
                  {t("descriptionNoMatches")}{" "}
                  <Button
                    variant="link"
                    size="sm"
                    onClick={() => setFilterDraft([])}
                  >
                    {t("labelShowAllRows")}
                  </Button>
                </TableCell>
              </TableRow>
            )}
            {(allHidden || !table.rows.length) && (
              <TableRow>
                <TableCell
                  className="text-muted-foreground h-24 text-center whitespace-normal"
                  colSpan={width}
                >
                  {t(
                    allHidden
                      ? "descriptionAllHidden"
                      : !columns.length && canConfigure
                        ? "descriptionFirstColumn"
                        : canWrite
                          ? "descriptionFirstRow"
                          : "descriptionEmptyTable",
                  )}
                </TableCell>
              </TableRow>
            )}
            {itemGroups.map(([key, rows]) => (
              <Fragment key={toKey(key)}>
                {grouped && (
                  <TableRow>
                    <TableCell className="bg-muted font-medium" colSpan={width}>
                      {key === NO_GROUP_KEY ? t("labelEmpty") : String(key)}{" "}
                      <span className="text-muted-foreground ms-1 tabular-nums">
                        {rows.length}
                      </span>
                    </TableCell>
                  </TableRow>
                )}
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="text-muted-foreground text-center text-xs tabular-nums">
                      {row.lock ? (
                        <span
                          className="inline-flex items-center gap-1"
                          title={t("labelLocked", { name: row.lock.name })}
                        >
                          <Lock
                            className="size-3"
                            aria-label={t("labelLocked", {
                              name: row.lock.name,
                            })}
                          />
                          <AvatarUser
                            className="size-5"
                            avatarUrl={row.lock.avatarUrl}
                            firstName={row.lock.name}
                          />
                        </span>
                      ) : (
                        rowNumbers.get(row.id)
                      )}
                    </TableCell>
                    {showOwner && (
                      <TableCell className="max-w-56 border-s px-3 py-2.5 wrap-anywhere whitespace-normal">
                        {row.owner?.name &&
                        row.owner.name !== row.owner.userId ? (
                          <bdi>{row.owner.name}</bdi>
                        ) : (
                          <span className="text-muted-foreground">
                            {t(
                              row.owner ? "labelUnknownOwner" : "labelNoOwner",
                            )}
                          </span>
                        )}
                      </TableCell>
                    )}
                    {columns.map(({ column: item, editor }) => {
                      const text = preview(item.id, row);
                      const active =
                        pending?.rowId === row.id && clickedColumn === item.id;
                      return (
                        <TableCell
                          key={item.id}
                          className={cn(
                            "relative max-w-96 min-w-32 border-s px-3 py-2.5 wrap-anywhere whitespace-normal",
                            (isNumeric(item.type) ||
                              item.type === "duration") &&
                              "text-end tabular-nums",
                          )}
                        >
                          <Preview
                            column={item}
                            value={row.values[item.id]}
                            text={text}
                            attachmentsUrl={attachmentsUrl}
                          />
                          {canEditRow(row) && (
                            <ButtonAction
                              variant="ghost"
                              className="hover:bg-muted/30 absolute inset-0 h-full w-full rounded-none"
                              aria-label={t("labelEditCell", {
                                name: item.name,
                                row: rowNumbers.get(row.id),
                              })}
                              disabled={lock.isPending}
                              isPending={active}
                              onClick={() => {
                                setClickedColumn(item.id);
                                lock.execute({
                                  ...target,
                                  columnId: editor.id,
                                  rowId: row.id,
                                  timeColumnId: editor.timeColumnId,
                                });
                              }}
                            />
                          )}
                        </TableCell>
                      );
                    })}
                    {showActions && (
                      <TableCell className="border-s text-center">
                        {canEditRow(row) && (
                          <Button
                            size="icon-xs"
                            variant="destructive"
                            title={t("labelDeleteRow")}
                            aria-label={t("labelDeleteRow")}
                            onClick={() => {
                              removeRow.reset();
                              setRemoval({ rowId: row.id });
                            }}
                          >
                            <X />
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </Fragment>
            ))}
          </TableBody>
          {canWrite && !allHidden && (
            <TableFooter>
              <TableRow>
                <TableCell colSpan={width} className="p-1">
                  <ButtonAction
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start"
                    disabled={!columns.length || lock.isPending}
                    onClick={() =>
                      setNewRow([
                        ...new Set(columns.map(({ editor }) => editor)),
                      ])
                    }
                  >
                    <Plus />
                    {t("labelNewRow")}
                  </ButtonAction>
                </TableCell>
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </ContainerTable>
      {canWrite && newRow && (
        <DatabaseNewRow
          database={database}
          tableId={table.id}
          columns={newRow}
          columnChanged={newRow.some(columnChanged)}
          acceptsValues={
            checkWrite &&
            ((values) =>
              checkWrite({
                id: "",
                owner: { name: "", userId },
                // Hidden numeric columns also receive their defaults on creation.
                values: {
                  ...validateCells(table.columns, {}, true),
                  ...values,
                },
              }))
          }
          onClose={() => setNewRow(undefined)}
        />
      )}
      {canConfigure && column && (
        <DatabaseColumnEditor
          database={database}
          table={table}
          column={column === "new" ? undefined : column}
          onClose={() => setColumn(undefined)}
          onRemove={() => {
            if (column !== "new") {
              removeColumn.reset();
              setRemoval({ columnId: column.id, expectedColumn: column });
            }
          }}
        />
      )}
      {edit && editingRow && (
        <DatabaseCellEditor
          {...edit}
          retry={retry}
          columnChanged={columnChanged(edit.column)}
          acceptsValues={
            checkWrite &&
            ((values) =>
              checkWrite({
                ...editingRow,
                values: { ...editingRow.values, ...values },
              }))
          }
          database={database}
          tableId={table.id}
          onClose={close}
        />
      )}
      {canWrite && removal && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open && !remove.isPending) setRemoval(undefined);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t(removingRow ? "labelDeleteRow" : "labelDeleteColumn")}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {t(
                  removingRow
                    ? "descriptionDeleteRow"
                    : "descriptionDeleteColumn",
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
                  if ("rowId" in removal)
                    removeRow.execute({ ...target, ...removal });
                  else removeColumn.execute({ ...target, ...removal });
                }}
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
  // Keep the row lease in this component while the protected surface and
  // its dialogs are hidden during an authorized data refresh.
  return (
    <Activity mode={suspended ? "hidden" : "visible"}>{contents}</Activity>
  );
}
