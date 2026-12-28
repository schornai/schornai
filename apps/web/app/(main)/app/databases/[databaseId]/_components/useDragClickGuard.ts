import { type MouseEvent, useRef } from "react";

// A pointer release after a drop or Escape may click the record now under
// the pointer. Keep the guard above individual records, which can remount.
export function useDragClickGuard() {
  const phase = useRef<"idle" | "dragging" | "released">("idle");
  return {
    clickGuard: {
      onClickCapture(event: MouseEvent) {
        // Keyboard activation (detail = 0) works immediately after a drag.
        if (
          event.defaultPrevented ||
          phase.current === "dragging" ||
          (phase.current === "released" && event.detail > 0)
        )
          event.stopPropagation();
      },
      onPointerDownCapture() {
        if (phase.current === "released") phase.current = "idle";
      },
    },
    onDragEnd: () => {
      phase.current = "released";
    },
    onDragStart: () => {
      phase.current = "dragging";
    },
  };
}
