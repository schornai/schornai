// @vitest-environment jsdom
import "./client-setup";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { planning } from "../../apps/web/stories/(main)/app/databases/[databaseId]/fixtures";

// The pointer sensor normally ignores buttons. Exercise the real activation
// policy so making the title clickable cannot disable dragging the card.
vi.doUnmock("@dnd-kit/react");
vi.doUnmock("@dnd-kit/react/sortable");
const { DatabaseKanban } =
  await import("../../apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseKanban");

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(document.body, "setPointerCapture");
  Reflect.deleteProperty(document, "elementFromPoint");
  Reflect.deleteProperty(document, "getAnimations");
  Reflect.deleteProperty(Element.prototype, "getAnimations");
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.unstubAllGlobals();
});

beforeEach(() => {
  class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  vi.stubGlobal("IntersectionObserver", Observer);
  vi.stubGlobal("ResizeObserver", Observer);
  document.body.setPointerCapture = vi.fn();
  document.elementFromPoint = () => document.body;
  document.getAnimations = () => [];
  Object.assign(Element.prototype, {
    getAnimations: () => [],
    animate: () => ({ finished: Promise.resolve() }),
  });
});

function renderBoard(onReorder?: () => void) {
  const onOpen = vi.fn();
  const onMove = vi.fn();
  render(
    <DatabaseKanban
      table={planning}
      tables={[planning]}
      groupColumn={planning.columns.find((column) => column.id === "status")!}
      label={(row) => String(row.values.title)}
      canMove={(row) => row.id === planning.rows[0]!.id}
      onMove={onMove}
      onOpen={onOpen}
      onReorder={onReorder}
    />,
  );
  return { onOpen, onMove, user: userEvent.setup() };
}

it.each(["Escape", "drop"])(
  "keeps card titles draggable and discards the click after %s",
  async (finish) => {
    const { onOpen, onMove, user } = renderBoard();
    const card = screen.getByText("Die Reise zum Mond");
    const isDragging = () =>
      card.closest('[role="group"]')?.getAttribute("aria-grabbed");
    await user.pointer([
      {
        target: card,
        keys: "[MouseLeft>]",
        coords: { clientX: 10, clientY: 10 },
      },
      { target: card, coords: { clientX: 30, clientY: 10 } },
    ]);
    await waitFor(() => expect(isDragging()).toBe("true"));
    fireEvent.click(card, { detail: 1 });
    if (finish === "Escape") await user.keyboard("{Escape}");
    await user.pointer("[/MouseLeft]");
    await waitFor(() => expect(isDragging()).toBe("false"));
    fireEvent.click(card, { detail: 1 });
    expect(onOpen).not.toHaveBeenCalled();
    expect(onMove).not.toHaveBeenCalled();
    await user.click(card);
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(planning.rows[0]);
  },
);

it("leaves read-only cards available to the keyboard and keeps the move menu separate", async () => {
  const { onOpen, user } = renderBoard();
  const card = screen.getByText("Metropolis").closest("button")!;
  await user.click(screen.getByRole("button", { name: "views.labelMove" }));
  expect(await screen.findByRole("menu")).toBeTruthy();
  expect(onOpen).not.toHaveBeenCalled();
  await user.keyboard("{Escape}");
  expect(card.closest('[aria-disabled="true"]')).toBeNull();
  card.focus();
  await user.keyboard(" ");
  expect(onOpen).toHaveBeenCalledExactlyOnceWith(planning.rows[1]);
});

it("keeps keyboard column dragging separate from opening cards", async () => {
  const onReorder = vi.fn();
  const { onOpen, user } = renderBoard(onReorder);
  const handle = screen.getAllByRole("button", { name: "labelMoveColumn" })[0]!;
  handle.focus();
  await user.keyboard(" ");
  await waitFor(() => expect(handle.getAttribute("aria-grabbed")).toBe("true"));
  await user.keyboard("{Escape}");
  await waitFor(() =>
    expect(handle.getAttribute("aria-grabbed")).toBe("false"),
  );
  expect(onReorder).not.toHaveBeenCalled();
  expect(onOpen).not.toHaveBeenCalled();
  screen.getByText("Die Reise zum Mond").closest("button")!.focus();
  await user.keyboard("{Enter}");
  expect(onOpen).toHaveBeenCalledExactlyOnceWith(planning.rows[0]);
});
