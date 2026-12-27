import type {
  DatabaseColumn,
  DatabaseRow,
} from "@schornio/aibox-package-database/database/_types";
import {
  type GanttDragMode,
  type ScheduledRow,
  editGanttRow,
  ganttStep,
} from "@schornio/aibox-package-database/database/gantt";
import { type KeyboardEvent, useRef, useState } from "react";
import type { DragDropEventHandlers } from "@dnd-kit/react";
import { useDragClickGuard } from "./useDragClickGuard";

export type GanttEditing = {
  startColumn: DatabaseColumn;
  endColumn: DatabaseColumn;
  busy?: boolean;
  canMove?: (row: DatabaseRow) => boolean;
  onMove?: (
    row: DatabaseRow,
    values: DatabaseRow["values"],
  ) => Promise<boolean>;
};

export type GanttHandle = { item: ScheduledRow; mode: GanttDragMode };
type Gesture = GanttHandle & {
  track: Element;
  origin: number;
  msPerPixel: number;
  pointer: number;
};

export function useGanttDrag(
  { startColumn, endColumn, canMove, onMove }: GanttEditing,
  span: number,
) {
  const gesture = useRef<Gesture | null>(null);
  const guard = useDragClickGuard();
  const [preview, setPreview] = useState<ScheduledRow>();

  function save(original: ScheduledRow, next?: ScheduledRow) {
    if (next && canMove?.(original.row))
      void onMove?.(original.row, next.row.values);
  }
  function onKeyDown(event: KeyboardEvent, { item, mode }: GanttHandle) {
    if (
      gesture.current ||
      (event.key !== "ArrowLeft" && event.key !== "ArrowRight")
    )
      return;
    event.preventDefault();
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const direction = (event.key === "ArrowRight") !== rtl ? 1 : -1;
    const step = ganttStep(item, startColumn, endColumn, mode);
    save(
      item,
      editGanttRow(item, startColumn, endColumn, mode, direction * step),
    );
  }

  // Use the original row throughout the drag, including for the server's
  // conflict check. Measure against the track, which can scroll under the pointer.
  function project(drag: Gesture) {
    const { item, mode, pointer, track, origin, msPerPixel } = drag;
    const bounds = track.getBoundingClientRect();
    let delta = (pointer - bounds.left - origin) * msPerPixel;
    // At high zoom a single day can span the whole screen. Crossing the
    // outer edge must still allow extending the first or last day.
    if (pointer < bounds.left - 8 || pointer > bounds.right + 8) {
      const step = ganttStep(item, startColumn, endColumn, mode);
      if (Math.abs(delta) < step) delta = Math.sign(delta) * step;
    }
    return editGanttRow(item, startColumn, endColumn, mode, delta);
  }

  function updatePreview() {
    const drag = gesture.current;
    if (!drag) return;
    const next = project(drag);
    setPreview((last) =>
      last?.start === next?.start && last?.end === next?.end ? last : next,
    );
  }
  const events: Partial<DragDropEventHandlers<GanttHandle>> = {
    onDragEnd({ canceled, nativeEvent, operation }) {
      guard.onDragEnd();
      const drag = gesture.current;
      gesture.current = null;
      setPreview(undefined);
      if (canceled || !drag || !drag.track.isConnected) return;
      // The sensor batches pointer moves, so a quick release may precede
      // the last animation frame.
      drag.pointer =
        nativeEvent &&
        "clientX" in nativeEvent &&
        typeof nativeEvent.clientX === "number"
          ? nativeEvent.clientX
          : operation.position.current.x;
      save(drag.item, project(drag));
    },
    onDragMove({ to }) {
      if (!gesture.current || !to) return;
      gesture.current.pointer = to.x;
      updatePreview();
    },
    onDragStart({ operation: { source, position } }) {
      guard.onDragStart();
      const track = source?.element?.closest("[data-gantt-track]");
      if (!source || !track || !canMove?.(source.data.item.row)) return;
      const { left, width } = track.getBoundingClientRect();
      if (!width) return;
      const direction = getComputedStyle(track).direction === "rtl" ? -1 : 1;
      gesture.current = {
        ...source.data,
        msPerPixel: (direction * span) / width,
        origin: position.initial.x - left,
        pointer: position.current.x,
        track,
      };
    },
  };
  return {
    clickGuard: guard.clickGuard,
    events,
    onKeyDown,
    onScroll: updatePreview,
    preview,
  };
}
