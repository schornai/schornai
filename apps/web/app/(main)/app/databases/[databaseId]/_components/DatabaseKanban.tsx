"use client";

import {
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  GripVertical,
  LockKeyhole,
} from "lucide-react";
import type {
  DatabaseColumn,
  DatabaseRow,
  DatabaseTable,
} from "@schornio/aibox-package-database/database/_types";
import {
  DragDropProvider,
  DragOverlay,
  PointerSensor,
  useDroppable,
} from "@dnd-kit/react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@schornio/aibox-package-ui/components/dropdown-menu";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import { Badge } from "@schornio/aibox-package-ui/components/badge";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ContainerStyled } from "@schornio/aibox-package-ui/components/container-styled";
import { arrayMove } from "@dnd-kit/helpers";
import { cn } from "@schornio/aibox-package-ui/lib/utils";
import { inBoardOrder } from "./kanbanOrder";
import { linkOptions } from "./tableDisplay";
import { useDragClickGuard } from "./useDragClickGuard";
import { useState } from "react";
import { useT } from "next-i18next/client";

const laneId = (lane: Lane) => "lane:" + (lane.value ?? "");
const columnId = (lane: Lane) => "column:" + (lane.value ?? "");
const columnGroup = "columns";
type Lane = { value: string | null; label: string };
type Position = { id: string; group: string; index: number };
function LaneEnd({ lane }: { lane: Lane }) {
  const { ref } = useDroppable({ accept: "card", id: laneId(lane) });
  return <div ref={ref} aria-hidden="true" className="-mt-2 min-h-2 grow" />;
}

function BoardColumn({
  lane,
  index,
  count,
  draggable,
  busy,
  highlighted,
  children,
}: {
  lane: Lane;
  index: number;
  count: number;
  draggable: boolean;
  busy: boolean;
  highlighted: boolean;
  children: React.ReactNode;
}) {
  const { t } = useT("databaseTable");
  const { ref, handleRef, isDragging } = useSortable({
    accept: "column",
    disabled: !draggable || busy,
    group: columnGroup,
    id: columnId(lane),
    index,
    type: "column",
  });
  const heading = (
    <>
      <span className="line-clamp-3 wrap-anywhere" title={lane.label}>
        {lane.label}
      </span>
      <Badge className="ms-auto" variant="outline">
        {count}
      </Badge>
    </>
  );
  // Without a handle dnd-kit would turn the whole read-only lane into a
  // disabled button, including the records that can still be opened.
  return (
    <section
      ref={draggable ? ref : undefined}
      aria-label={lane.label}
      className={cn(
        "bg-muted/50 flex min-h-56 w-64 max-w-80 shrink-0 grow flex-col gap-2 rounded-xl border border-transparent p-2 transition-colors",
        highlighted && "bg-accent border-ring",
        isDragging && "bg-muted border-ring shadow-lg",
      )}
    >
      <h3
        className={cn(
          "flex items-center gap-2 text-sm font-medium",
          !draggable && "p-1",
        )}
      >
        {draggable ? (
          <Button
            ref={handleRef}
            variant="ghost"
            className="h-auto min-h-8 w-full cursor-grab touch-none justify-start p-1 text-start whitespace-normal active:cursor-grabbing"
            aria-label={t("labelMoveColumn", { name: lane.label })}
            aria-disabled={busy}
          >
            <GripVertical className="text-muted-foreground" />
            {heading}
          </Button>
        ) : (
          heading
        )}
      </h3>
      {children}
      <LaneEnd lane={lane} />
    </section>
  );
}

// Keep dnd-kit's protection for the move menu, but allow dragging from
// the card's main button with the same activation thresholds as the grip.
const cardSensor = {
  options: {
    preventActivation(event, source) {
      if (
        event.target instanceof Element &&
        event.target.closest("[data-open-card]")
      )
        return false;
      return PointerSensor.defaults.preventActivation?.(event, source) ?? false;
    },
  } satisfies Parameters<typeof PointerSensor.configure>[0],
  plugin: PointerSensor,
};

function SortableCard({
  id,
  group,
  index,
  disabled,
  children,
}: Position & { disabled: boolean; children: React.ReactNode }) {
  const { ref, targetRef, isDragSource } = useSortable({
    accept: "card",
    disabled: { draggable: disabled },
    group,
    id,
    index,
    sensors: [cardSensor],
    type: "card",
  });
  // A locked record remains a drop target and its details stay accessible.
  return (
    <div
      ref={disabled ? targetRef : ref}
      role="group"
      tabIndex={-1}
      className={cn(
        "rounded-xl",
        !disabled && "cursor-grab select-none active:cursor-grabbing",
        isDragSource &&
          "bg-primary/10 outline-primary/50 outline-1 outline-dashed *:invisible",
      )}
    >
      {children}
    </div>
  );
}

function BoardCard({
  title,
  subtitle,
  draggable,
  onOpen,
  children,
}: {
  title: string;
  subtitle?: string;
  draggable: boolean;
  onOpen?: () => void;
  children: React.ReactNode;
}) {
  const { t } = useT("databaseTable");
  const Content = onOpen ? "button" : "div";
  return (
    <ContainerStyled
      variant="card"
      interactive={!!onOpen}
      className={cn(
        "relative flex items-start gap-2",
        draggable && "cursor-grab active:cursor-grabbing",
      )}
    >
      {draggable && (
        <GripVertical
          aria-hidden
          className="text-muted-foreground z-10 mt-0.5 size-4 shrink-0 touch-none"
        />
      )}
      <Content
        type={onOpen ? "button" : undefined}
        data-open-card={onOpen ? "" : undefined}
        aria-label={onOpen && t("views.labelOpen", { name: title })}
        className={cn(
          "flex min-w-0 flex-1 flex-col gap-1 text-start",
          onOpen &&
            "cursor-inherit focus-visible:before:ring-ring outline-none before:absolute before:inset-0 before:rounded-xl focus-visible:before:ring-2",
        )}
        onClick={(event) => {
          if (!event.defaultPrevented) onOpen?.();
        }}
      >
        <span
          className="line-clamp-3 text-sm font-medium wrap-anywhere"
          title={title}
        >
          {title}
        </span>
        {subtitle && (
          <span
            className="text-muted-foreground line-clamp-2 text-xs wrap-anywhere"
            title={subtitle}
          >
            {subtitle}
          </span>
        )}
      </Content>
      {children}
    </ContainerStyled>
  );
}

// For linked boards there can be as many destinations as records. Only
// create the menu items when the user actually opens a card's menu.
function CardDestinations({
  lanes,
  current,
  move,
}: {
  lanes: Lane[];
  current: Lane;
  move: (lane: Lane) => void;
}) {
  return lanes.map((lane) =>
    lane === current ? null : (
      <DropdownMenuItem key={lane.value ?? ""} onClick={() => move(lane)}>
        <span className="line-clamp-3 wrap-anywhere" title={lane.label}>
          {lane.label}
        </span>
      </DropdownMenuItem>
    ),
  );
}

function CardActions({
  row,
  title,
  lanes,
  current,
  index,
  count,
  busy,
  move,
}: {
  row: DatabaseRow;
  title: string;
  lanes: Lane[];
  current: Lane;
  index: number;
  count: number;
  busy: boolean;
  move?: (target: Lane, index?: number) => void;
}) {
  const { t } = useT("databaseTable");
  return row.lock ? (
    <LockKeyhole
      className="text-muted-foreground size-4 shrink-0"
      aria-label={t("labelLocked", { name: row.lock.name })}
    />
  ) : (
    move && (
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={busy}
          render={
            <Button
              className="relative"
              size="icon-xs"
              variant="ghost"
              aria-label={t("views.labelMove", { name: title })}
            />
          }
        >
          <ArrowRightLeft />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuGroup>
            {index > 0 && (
              <DropdownMenuItem onClick={() => move(current, index - 1)}>
                <ArrowUp />
                {t("views.labelMoveUp")}
              </DropdownMenuItem>
            )}
            {index < count - 1 && (
              <DropdownMenuItem onClick={() => move(current, index + 1)}>
                <ArrowDown />
                {t("views.labelMoveDown")}
              </DropdownMenuItem>
            )}
            <CardDestinations lanes={lanes} current={current} move={move} />
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    )
  );
}

export function DatabaseKanban({
  table,
  tables,
  groupColumn,
  label,
  subtitle,
  busy = false,
  canMove,
  onOpen,
  onMove,
  onReorder,
}: {
  table: DatabaseTable;
  tables: DatabaseTable[];
  groupColumn: DatabaseColumn;
  label: (row: DatabaseRow) => string;
  subtitle?: (row: DatabaseRow) => string;
  busy?: boolean;
  canMove: (row: DatabaseRow) => boolean;
  onOpen?: (row: DatabaseRow) => void;
  onReorder?: (
    expectedOrder: (string | null)[],
    order: (string | null)[],
  ) => void;
  onMove: (
    row: DatabaseRow,
    values: DatabaseRow["values"],
    beforeRowId: string | null,
  ) => Promise<boolean>;
}) {
  const { t, i18n } = useT("databaseTable");
  const choices =
    groupColumn.type === "link"
      ? linkOptions(
          tables.find((item) => item.id === groupColumn.targetTableId),
          i18n.language,
          [t("labelNo"), t("labelYes")],
        )
      : (groupColumn.options ?? []).map((value) => ({ label: value, value }));
  const savedLanes = inBoardOrder<Lane>(
    [...choices, { label: t("views.labelUnassigned"), value: null }],
    table.kanbanColumnOrder,
    (lane) => lane.value,
  );
  const available = new Set(choices.map(({ value }) => value));
  function laneValue(row: DatabaseRow) {
    const value = row.values[groupColumn.id];
    return typeof value === "string" && available.has(value) ? value : null;
  }
  const [slot, setSlot] = useState<Position>();
  const { clickGuard, onDragStart, onDragEnd } = useDragClickGuard();
  const columnIndex =
    slot?.group === columnGroup
      ? savedLanes.findIndex((lane) => columnId(lane) === slot.id)
      : -1;
  const lanes =
    slot && columnIndex >= 0
      ? arrayMove(savedLanes, columnIndex, slot.index)
      : savedLanes;
  const ordered = inBoardOrder(table.rows, table.kanbanOrder, (row) => row.id);
  const groups = Map.groupBy(ordered, laneValue);
  const active = slot && ordered.find((row) => row.id === slot.id);
  const projected = new Map(groups);
  const destination = slot && lanes.find((item) => laneId(item) === slot.group);
  if (active && destination) {
    const current = laneValue(active);
    projected.set(
      current,
      (groups.get(current) ?? []).filter((row) => row !== active),
    );
    const cards = [...(projected.get(destination.value) ?? [])];
    cards.splice(slot.index, 0, active);
    projected.set(destination.value, cards);
  }

  function move(row: DatabaseRow, lane: Lane, index?: number) {
    if (busy || !canMove(row)) return;
    const rows = groups.get(lane.value) ?? [];
    const others = rows.filter((item) => item.id !== row.id);
    const position = Math.min(index ?? others.length, others.length);
    if (rows[position]?.id === row.id) return;
    void onMove(
      row,
      { [groupColumn.id]: lane.value },
      others[position]?.id ?? null,
    );
  }
  return (
    <DragDropProvider
      onDragStart={onDragStart}
      onDragOver={(event) => {
        // Keep the preview in React so dropping outside the board also
        // restores the saved order, even after crossing several columns.
        event.preventDefault();
        const { source, target, position } = event.operation;
        if (!source || !target) return setSlot(undefined);
        if (source.id === target.id) return;
        const id = String(source.id);
        if (source.type === "column") {
          if (!busy && onReorder && isSortable(target))
            setSlot({ group: columnGroup, id, index: target.index });
          return;
        }
        if (isSortable(target)) {
          const group = String(target.group);
          const below =
            target.shape && position.current.y > target.shape.center.y;
          const cross = !isSortable(source) || source.group !== group;
          setSlot({
            group,
            id,
            index: target.index + (cross && below ? 1 : 0),
          });
        } else {
          const lane = lanes.find((item) => laneId(item) === target.id);
          if (lane)
            setSlot({
              group: laneId(lane),
              id,
              index: groups.get(lane.value)?.length ?? 0,
            });
        }
      }}
      onDragEnd={({ operation: { source, target }, canceled }) => {
        onDragEnd();
        if (source?.type === "column") {
          setSlot(undefined);
          if (
            !busy &&
            !canceled &&
            target &&
            slot?.id === source.id &&
            lanes !== savedLanes
          )
            onReorder?.(
              savedLanes.map((lane) => lane.value),
              lanes.map((lane) => lane.value),
            );
          return;
        }
        // Apply the preview outside dnd-kit's transition, before the server replies.
        queueMicrotask(() => {
          setSlot(undefined);
          if (
            !canceled &&
            target &&
            slot &&
            active &&
            destination &&
            source?.id === active.id
          )
            move(active, destination, slot.index);
        });
      }}
    >
      <div
        aria-busy={busy}
        className="flex min-w-0 gap-3 overflow-x-auto pb-3"
        {...clickGuard}
      >
        {lanes.map((lane, index) => {
          const rows = projected.get(lane.value) ?? [];
          return (
            <BoardColumn
              key={laneId(lane)}
              lane={lane}
              index={index}
              count={groups.get(lane.value)?.length ?? 0}
              draggable={!!onReorder && lanes.length > 1}
              busy={busy}
              highlighted={destination === lane}
            >
              {rows.map((row, index) => {
                const title = label(row);
                const draggable =
                  canMove(row) && (lanes.length > 1 || rows.length > 1);
                return (
                  <SortableCard
                    key={row.id}
                    id={row.id}
                    group={laneId(lane)}
                    index={index}
                    disabled={busy || !draggable}
                  >
                    <BoardCard
                      title={title}
                      subtitle={subtitle?.(row)}
                      draggable={draggable}
                      onOpen={onOpen ? () => onOpen(row) : undefined}
                    >
                      <CardActions
                        row={row}
                        index={index}
                        count={rows.length}
                        busy={busy}
                        title={title}
                        lanes={lanes}
                        current={lane}
                        move={
                          draggable
                            ? (target, position) => move(row, target, position)
                            : undefined
                        }
                      />
                    </BoardCard>
                  </SortableCard>
                );
              })}
            </BoardColumn>
          );
        })}
      </div>
      <DragOverlay
        disabled={(source) => source?.type === "column"}
        className="ring-ring rounded-xl shadow-lg ring-1 empty:hidden"
      >
        {(source) => {
          const row = ordered.find((item) => item.id === source.id);
          return (
            row && (
              <BoardCard
                draggable
                title={label(row)}
                subtitle={subtitle?.(row)}
              >
                <ArrowRightLeft aria-hidden className="m-1 size-4" />
              </BoardCard>
            )
          );
        }}
      </DragOverlay>
    </DragDropProvider>
  );
}
