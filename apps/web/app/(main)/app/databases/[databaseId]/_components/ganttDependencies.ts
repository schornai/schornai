import type {
  DatabaseColumn,
  DatabaseRow,
} from "@schornio/aibox-package-database/database/_types";
import type { ScheduledRow } from "./scheduleRows";

/** Match only tasks already visible on this chart. Links are independent
 * edges, so a cycle never triggers a recursive walk or a date change. */
export function ganttPredecessors(
  rows: ScheduledRow[],
  column?: DatabaseColumn,
) {
  const predecessors = new Map<string, DatabaseRow>();
  if (!column) return predecessors;
  const visible = new Map(rows.map(({ row }) => [row.id, row]));
  for (const { row } of rows) {
    const id = row.values[column.id];
    const task = typeof id === "string" && visible.get(id);
    if (task && task.id !== row.id) predecessors.set(row.id, task);
  }
  return predecessors;
}

type Bounds = Pick<DOMRect, "left" | "right" | "top" | "bottom">;

/** The bars use percentages but row heights depend on the wrapping labels.
 * Work in the chart's own coordinates so scrolling needs no recalculation. */
export function dependencyPath(
  source: Bounds,
  target: Bounds,
  chart: Bounds,
  rtl: boolean,
) {
  const down = target.top > source.top;
  const direction = down ? 1 : -1;
  const x = (point: number) =>
    Math.max(5, Math.min(point - chart.left, chart.right - chart.left - 5));
  const y = (point: number) => point - chart.top;
  const inset = (bar: Bounds) => Math.min(8, (bar.right - bar.left) / 2);
  const toX = x(
    rtl ? target.right - inset(target) : target.left + inset(target),
  );
  const toY = y(down ? target.top : target.bottom) - direction * 2;
  const gap = rtl ? source.left - target.right : target.left - source.right;
  if (gap >= 12) {
    const fromX = x(rtl ? source.left : source.right);
    const fromY = y((source.top + source.bottom) / 2);
    return `M ${fromX} ${fromY} H ${toX} V ${toY}`;
  }
  // When the tasks touch or overlap, turn in the space between rows.
  const fromX = x(
    rtl ? source.left + inset(source) : source.right - inset(source),
  );
  const fromY = y(down ? source.bottom : source.top);
  return `M ${fromX} ${fromY} V ${toY - direction * 14} H ${toX} V ${toY}`;
}
