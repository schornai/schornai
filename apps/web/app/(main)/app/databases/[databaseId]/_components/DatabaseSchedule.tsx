"use client";

import {
  CalendarRange,
  ChartNoAxesGantt,
  CornerDownRight,
  ZoomIn,
  ZoomOut,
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
  useDraggable,
} from "@dnd-kit/react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@schornio/aibox-package-ui/components/empty";
import {
  type GanttEditing,
  type GanttHandle,
  useGanttDrag,
} from "./useGanttDrag";
import {
  type ScheduledRow,
  ganttScale,
  scheduleFormat,
  scheduleRows,
} from "./scheduleRows";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@schornio/aibox-package-ui/components/table";
import { dependencyPath, ganttPredecessors } from "./ganttDependencies";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { Badge } from "@schornio/aibox-package-ui/components/badge";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonGroup } from "@schornio/aibox-package-ui/components/button-group";
import { ContainerTable } from "@schornio/aibox-package-ui/components/container-table";
import { cn } from "@schornio/aibox-package-ui/lib/utils";
import { useT } from "next-i18next/client";

type ScheduleActions = {
  label: (row: DatabaseRow) => string;
  onOpen?: (row: DatabaseRow) => void;
};

type ScheduleProps = ScheduleActions & { rows: ScheduledRow[] };

function EntryName({
  row,
  name,
  onOpen,
}: {
  row: DatabaseRow;
  name: string;
  onOpen?: ScheduleActions["onOpen"];
}) {
  if (!onOpen) return name;
  return (
    <button
      type="button"
      className="focus-visible:ring-ring cursor-pointer rounded-sm text-start underline-offset-4 outline-none after:absolute after:inset-0 hover:underline focus-visible:ring-2"
      onClick={() => onOpen(row)}
    >
      {name}
    </button>
  );
}

function Timeline({ rows, label, onOpen }: ScheduleProps) {
  const { i18n } = useT("databaseTable");
  const format = scheduleFormat(i18n.language);
  const groups = Map.groupBy(rows, (item) => format.heading.format(item.start));
  return (
    <div className="flex flex-col gap-5">
      {Array.from(groups, ([day, entries]) => (
        <section key={day}>
          <h3 className="flex items-center gap-2 text-sm font-medium">
            <CalendarRange className="text-primary size-4" aria-hidden />
            {day}
          </h3>
          <ol className="ms-2 border-s ps-5 pt-1">
            {entries.map((item) => (
              <li
                key={item.row.id}
                className="relative flex flex-wrap items-center justify-between gap-2 border-b py-3 last:border-0"
              >
                <span
                  aria-hidden
                  className="bg-primary ring-background absolute -start-[1.5625rem] top-5 size-2 rounded-full ring-4"
                />
                <div className="flex flex-col gap-0.5">
                  <p className="text-sm font-medium wrap-anywhere">
                    <EntryName
                      row={item.row}
                      name={label(item.row)}
                      onOpen={onOpen}
                    />
                  </p>
                  <p className="text-muted-foreground text-xs tabular-nums">
                    {format.range(item, false)}
                  </p>
                </div>
                {item.allDay && (
                  <Badge variant="secondary">{format.days(item)}</Badge>
                )}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function DependencyArrows({
  predecessors,
}: {
  predecessors: Map<string, DatabaseRow>;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const marker = useId();
  const [paths, setPaths] = useState<Map<string, string>>(new Map());
  useLayoutEffect(() => {
    const svg = ref.current!;
    const body = svg.closest("tbody")!;
    const bars = body.querySelectorAll<HTMLElement>("[data-gantt-bar]");
    function measure() {
      const chart = svg.getBoundingClientRect();
      const rtl = getComputedStyle(body).direction === "rtl";
      const bounds = new Map(
        Array.from(
          bars,
          (bar) =>
            [bar.dataset.ganttBar!, bar.getBoundingClientRect()] as const,
        ),
      );
      const next = new Map<string, string>();
      for (const [id, predecessor] of predecessors) {
        const source = bounds.get(predecessor.id);
        const target = bounds.get(id);
        if (source && target)
          next.set(id, dependencyPath(source, target, chart, rtl));
      }
      setPaths(next);
    }
    measure();
    const observer = new ResizeObserver(measure);
    for (const row of body.rows) observer.observe(row);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [predecessors]);
  return (
    <svg
      ref={ref}
      aria-hidden
      className="text-muted-foreground pointer-events-none absolute inset-0 z-1 size-full overflow-visible"
    >
      <defs>
        <marker
          id={marker}
          markerWidth="7"
          markerHeight="7"
          refX="7"
          refY="3.5"
          orient="auto"
          markerUnits="userSpaceOnUse"
        >
          <path fill="currentColor" d="M0 0 7 3.5 0 7Z" />
        </marker>
      </defs>
      {Array.from(paths, ([id, path]) => (
        <path
          key={id}
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
          markerEnd={`url(#${marker})`}
        />
      ))}
    </svg>
  );
}

function BarHandle({
  item,
  mode,
  name,
  onOpen,
  onKeyDown,
  busy,
}: GanttHandle & {
  name: string;
  onOpen?: ScheduleActions["onOpen"];
  onKeyDown: ReturnType<typeof useGanttDrag>["onKeyDown"];
  busy: boolean;
}) {
  const { t } = useT("databaseTable");
  const handle = { item, mode };
  const { ref, isDragging } = useDraggable<GanttHandle>({
    data: handle,
    disabled: busy,
    id: mode + ":" + item.row.id,
  });
  const action = t(
    mode === "move"
      ? onOpen
        ? "views.labelOpenOrMove"
        : "views.labelMove"
      : mode === "start"
        ? "schedule.labelStart"
        : "schedule.labelEnd",
    { name },
  );
  return (
    <button
      type="button"
      ref={ref}
      aria-label={action}
      aria-keyshortcuts="ArrowLeft ArrowRight"
      aria-disabled={busy}
      title={mode === "move" ? undefined : action}
      onClick={(event) => {
        if (mode === "move" && !busy && !isDragging && !event.defaultPrevented)
          onOpen?.(item.row);
      }}
      onKeyDown={(event) => {
        if (!busy) onKeyDown(event, handle);
      }}
      className={cn(
        "focus-visible:ring-ring absolute -inset-y-1.5 flex touch-none items-center rounded-sm outline-none select-none focus-visible:ring-2",
        mode === "move"
          ? "inset-x-0 cursor-grab active:cursor-grabbing"
          : "w-4 cursor-ew-resize",
        mode === "start" && "end-[calc(100%-min(25%,10px))] justify-end",
        mode === "end" && "start-[calc(100%-min(25%,10px))]",
      )}
    >
      {mode !== "move" && (
        <span
          aria-hidden
          className={cn(
            "bg-background border-chart-1 h-5 w-1.5 rounded-full border shadow-sm",
            !isDragging &&
              "opacity-0 group-focus-within/bar:opacity-100 group-hover/bar:opacity-100",
          )}
        />
      )}
    </button>
  );
}

function barPosition(item: ScheduledRow, axis: ReturnType<typeof ganttScale>) {
  const { start, end } = item;
  const milestone = start === end;
  // Keep a marker at the edge while dragging a task completely outside
  // the current scale. The axis expands on drop.
  if (end <= axis.start || start >= axis.start + axis.span) {
    const width = milestone ? "12px" : "4px";
    return {
      insetInlineStart: end <= axis.start ? "0%" : `calc(100% - ${width})`,
      width,
    };
  }
  return {
    insetInlineStart: `${(100 * (start - axis.start)) / axis.span}%`,
    width: milestone ? undefined : `${(100 * (end - start)) / axis.span}%`,
  };
}

function Gantt({
  rows,
  label,
  onOpen,
  progressColumn,
  predecessorColumn,
  ...editing
}: ScheduleProps &
  GanttEditing & {
    progressColumn?: DatabaseColumn;
    predecessorColumn?: DatabaseColumn;
  }) {
  const { t, i18n } = useT("databaseTable");
  const [zoom, setZoom] = useState(1);
  const format = scheduleFormat(i18n.language);
  const percent = new Intl.NumberFormat(i18n.language, {
    maximumFractionDigits: 2,
    style: "percent",
  });
  const axis = ganttScale(rows, zoom, i18n.language);
  const { clickGuard, events, onKeyDown, onScroll, preview } = useGanttDrag(
    editing,
    axis.span,
  );
  const predecessors = ganttPredecessors(rows, predecessorColumn);
  const grid = {
    gridTemplateColumns: `repeat(${axis.ticks.length}, minmax(0, 1fr))`,
  };
  // The sticky task column owns the first divider. Draw only the lines
  // between time slots, using the same tracks as the header.
  const guides = (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 grid divide-x"
      style={grid}
    >
      {axis.ticks.map((tick) => (
        <span key={tick.at} />
      ))}
    </div>
  );
  return (
    <div className="flex flex-col gap-3" onScrollCapture={onScroll}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">
          {format.date.formatRange(axis.start, axis.last - 1)}
        </p>
        <ButtonGroup aria-label={t("schedule.labelScale")}>
          <Button
            size="icon-sm"
            variant="outline"
            aria-label={t("schedule.labelZoomOut")}
            title={t("schedule.labelZoomOut")}
            disabled={zoom === 1}
            onClick={() => setZoom(zoom / 2)}
          >
            <ZoomOut />
          </Button>
          <Button
            size="icon-sm"
            variant="outline"
            aria-label={t("schedule.labelZoomIn")}
            title={t("schedule.labelZoomIn")}
            disabled={zoom === 4}
            onClick={() => setZoom(zoom * 2)}
          >
            <ZoomIn />
          </Button>
        </ButtonGroup>
      </div>
      <DragDropProvider<GanttHandle> sensors={[PointerSensor]} {...events}>
        <ContainerTable className="overflow-hidden">
          <Table
            aria-label={t("schedule.labelGantt")}
            className="table-fixed border-separate border-spacing-0"
            style={{ minWidth: `${13 + zoom * 38}rem` }}
          >
            <TableHeader className="[&_th]:border-b">
              <TableRow>
                <TableHead className="bg-muted sticky start-0 z-10 w-40 border-e px-3 sm:w-56">
                  {t("schedule.labelTask")}
                </TableHead>
                <TableHead className="bg-muted p-0">
                  <div className="grid min-h-10 divide-x" style={grid}>
                    {axis.ticks.map((tick) => (
                      <div
                        className="flex flex-col justify-center py-2 ps-1.5 text-xs wrap-anywhere whitespace-normal"
                        key={tick.at}
                      >
                        {tick.date}
                        {tick.time && (
                          <span className="text-muted-foreground">
                            {tick.time}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody
              {...clickGuard}
              className="[&_tr:not(:last-child)>td]:border-b"
            >
              {rows.map((original, index) => {
                const editable =
                  !!editing.onMove && !!editing.canMove?.(original.row);
                const changing =
                  editable && preview?.row.id === original.row.id;
                const item = changing ? preview : original;
                const { start, end } = item;
                const { row } = original;
                const milestone = start === end;
                const geometry = barPosition(item, axis);
                const name = label(row);
                const openBar =
                  !editable && onOpen
                    ? {
                        "aria-label": t("views.labelOpen", { name }),
                        onClick: () => onOpen(row),
                        type: "button" as const,
                      }
                    : undefined;
                const Bar = openBar ? "button" : "div";
                const range = format.range(item, true);
                const predecessor = predecessors.get(row.id);
                const previous = predecessor && label(predecessor);
                const progress =
                  progressColumn && row.values[progressColumn.id];
                const value =
                  typeof progress === "number" ? progress : undefined;
                return (
                  <TableRow key={row.id}>
                    <TableCell className="bg-background sticky start-0 z-10 border-e px-3 py-3 whitespace-normal">
                      <div className="flex flex-wrap items-baseline justify-between gap-1">
                        <span className="font-medium wrap-anywhere">
                          <EntryName row={row} name={name} onOpen={onOpen} />
                        </span>
                        {value !== undefined && (
                          <Badge variant="secondary">
                            <span className="sr-only">
                              {progressColumn?.name}
                            </span>
                            {percent.format(value / 100)}
                          </Badge>
                        )}
                      </div>
                      <div
                        className={cn(
                          "text-xs tabular-nums",
                          changing
                            ? "text-primary font-medium"
                            : "text-muted-foreground",
                        )}
                      >
                        {range}
                      </div>
                      {previous && (
                        <div
                          className="text-muted-foreground mt-1 flex items-center gap-1 text-xs"
                          title={t("schedule.labelPredecessor", {
                            name: previous,
                          })}
                        >
                          <CornerDownRight
                            aria-hidden
                            className="size-3 shrink-0 rtl:-scale-x-100"
                          />
                          <span className="sr-only">
                            {t("schedule.labelPredecessor", { name: previous })}
                          </span>
                          <span aria-hidden className="truncate">
                            {previous}
                          </span>
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="relative p-0">
                      {guides}
                      {index === 0 && predecessors.size > 0 && (
                        <DependencyArrows predecessors={predecessors} />
                      )}
                      <div
                        data-gantt-track=""
                        aria-hidden={editable || onOpen ? undefined : true}
                        className="relative h-5 overflow-x-clip"
                        title={`${name} · ${range}`}
                      >
                        <Bar
                          {...openBar}
                          data-gantt-bar={row.id}
                          className={cn(
                            "bg-chart-1 absolute top-1/2 -translate-y-1/2",
                            openBar &&
                              "focus-visible:outline-ring cursor-pointer focus-visible:outline-2",
                            milestone
                              ? "size-3 rotate-45 rounded-xs"
                              : "h-4 min-w-1 overflow-hidden rounded",
                            changing && "ring-chart-1 ring-2",
                            value !== undefined &&
                              start !== end &&
                              "bg-chart-1/20 ring-chart-1/50 ring-1 ring-inset",
                          )}
                          style={geometry}
                        >
                          {value !== undefined && start !== end && (
                            <span
                              className="bg-chart-1 block h-full"
                              style={{
                                width: `${Math.max(0, Math.min(100, value))}%`,
                              }}
                            />
                          )}
                        </Bar>
                        {editable && (
                          <div
                            className={cn(
                              "group/bar absolute inset-y-0 min-w-1",
                              milestone && "w-3",
                            )}
                            style={geometry}
                          >
                            {(["move", "start", "end"] as const).map((mode) =>
                              milestone && mode !== "move" ? null : (
                                <BarHandle
                                  key={mode}
                                  item={original}
                                  mode={mode}
                                  name={name}
                                  onOpen={onOpen}
                                  busy={!!editing.busy}
                                  onKeyDown={onKeyDown}
                                />
                              ),
                            )}
                          </div>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </ContainerTable>
        {/* The in-place preview is the drag feedback, including linked arrows. */}
        <DragOverlay
          dropAnimation={null}
          className="pointer-events-none fixed opacity-0"
        >
          {null}
        </DragOverlay>
      </DragDropProvider>
    </div>
  );
}

export function DatabaseSchedule({
  kind,
  table,
  startColumn,
  endColumn,
  progressColumn,
  predecessorColumn,
  label,
  onOpen,
  canMove,
  onMove,
  busy,
}: GanttEditing &
  ScheduleActions & {
    kind: "timeline" | "gantt";
    table: DatabaseTable;
    progressColumn?: DatabaseColumn;
    predecessorColumn?: DatabaseColumn;
  }) {
  const { t } = useT("databaseTable");
  const { scheduled, unscheduled } = scheduleRows(
    table.rows,
    startColumn,
    endColumn,
  );
  return (
    <div className="flex w-full min-w-0 flex-col gap-5">
      {scheduled.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              {kind === "timeline" ? <CalendarRange /> : <ChartNoAxesGantt />}
            </EmptyMedia>
            <EmptyTitle>{t("schedule.labelEmpty")}</EmptyTitle>
            <EmptyDescription>
              {t("schedule.descriptionEmpty", {
                end: endColumn.name,
                start: startColumn.name,
              })}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : kind === "timeline" ? (
        <Timeline rows={scheduled} label={label} onOpen={onOpen} />
      ) : (
        <Gantt
          rows={scheduled}
          startColumn={startColumn}
          endColumn={endColumn}
          canMove={canMove}
          onMove={onMove}
          busy={busy}
          label={label}
          onOpen={onOpen}
          progressColumn={progressColumn}
          predecessorColumn={predecessorColumn}
        />
      )}
      {unscheduled.length > 0 && (
        <details className="rounded-lg border p-3 text-sm">
          <summary className="cursor-pointer font-medium">
            {t("schedule.labelUnscheduled")} ({unscheduled.length})
          </summary>
          <p className="text-muted-foreground mt-2">
            {t("schedule.descriptionUnscheduled", {
              end: endColumn.name,
              start: startColumn.name,
            })}
          </p>
          <ul className="mt-2 list-disc ps-4 wrap-anywhere">
            {unscheduled.map((row) => (
              <li key={row.id} className="relative">
                <EntryName row={row} name={label(row)} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
