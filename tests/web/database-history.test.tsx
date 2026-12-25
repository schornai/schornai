// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DatabaseHistory } from "../../apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseHistory";
import { getDatabaseChanges } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/getDatabaseChanges";
import { undoDatabaseChange } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/undoDatabaseChange";
import {
  filmChanges,
  films,
  journal,
} from "../../apps/web/stories/(main)/app/databases/[databaseId]/fixtures";

const io = vi.hoisted(() => ({
  history: vi.fn(),
  undo: vi.fn(),
  context: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("next-i18next/client", () => ({
  useT: () => ({
    t: (key: string, args?: { name: string }) => args?.name ?? key,
    i18n: { language: "de" },
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: io.revalidate }));
vi.mock("../../apps/web/app/_models/getDatabaseContext", () => ({
  getDatabaseContext: io.context,
}));
vi.mock("@schornio/aibox-package-database/database/getDatabaseChanges", () => ({
  getDatabaseChanges: io.history,
}));
vi.mock("@schornio/aibox-package-database/database/undoDatabaseChange", () => ({
  undoDatabaseChange: io.undo,
}));

const target = { databaseId: journal.id, tableId: films.id };
const actor = { userId: "authenticated-user" };
const changes = filmChanges.map((change) => ({
  ...change,
  id: crypto.randomUUID(),
}));

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  vi.resetAllMocks();
  io.context.mockResolvedValue(actor);
  io.history.mockResolvedValue(changes);
  io.undo.mockResolvedValue({ id: crypto.randomUUID() });
});
afterEach(cleanup);

async function start(canConfigure = false, editorsReadOnly = false) {
  const user = userEvent.setup();
  render(
    <DatabaseHistory
      databaseId={journal.id}
      table={{ ...films, editorsReadOnly }}
      canConfigure={canConfigure}
    />,
  );
  expect(io.history).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "labelHistory" }));
  return user;
}

it("lets read-only editors inspect the history without offering undo", async () => {
  await start(false, true);
  expect(await screen.findByText("Kinoassistent")).toBeTruthy();
  expect(screen.getByText("descriptionHistoryReadOnly")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "labelUndo" })).toBeNull();
  expect(io.history).toHaveBeenCalledExactlyOnceWith(
    { ...target, offset: 0, limit: 21 },
    actor,
  );
  expect(io.undo).not.toHaveBeenCalled();
});

it("only shows editor actions for active row changes and reloads the history after a confirmed undo", async () => {
  const user = await start();
  expect(await screen.findByText("Kinoassistent")).toBeTruthy();
  expect(screen.getAllByText("Frida Wegner")).toHaveLength(2);
  expect(screen.getByText("labelUndone")).toBeTruthy();
  expect(screen.getByText("labelReversal")).toBeTruthy();
  expect(screen.getByText("4,5")).toBeTruthy();
  expect(io.context).toHaveBeenCalledWith({ databaseId: journal.id }, "editor");
  expect(io.history).toHaveBeenCalledWith(
    { ...target, offset: 0, limit: 21 },
    actor,
  );
  const buttons = screen.getAllByRole("button", { name: "labelUndo" });
  expect(buttons).toHaveLength(2);
  await user.click(buttons[0]!);
  const dialog = within(await screen.findByRole("alertdialog"));
  expect(dialog.getByText("Die Reise zum Mond")).toBeTruthy();
  expect(io.undo).not.toHaveBeenCalled();
  io.history.mockResolvedValueOnce([]);
  await user.click(dialog.getByText("labelUndo"));
  expect(await screen.findByText("labelHistoryEmpty")).toBeTruthy();
  expect(screen.getByText("labelUndoSuccess")).toBeTruthy();
  expect(io.undo).toHaveBeenCalledExactlyOnceWith(
    { ...target, scope: "rows", changeId: changes[0]!.id },
    actor,
  );
  expect(io.revalidate).toHaveBeenCalledExactlyOnceWith(
    `/app/databases/${journal.id}`,
  );
});

it("allows workspace admins to undo on a protected table and keeps conflicts open without disclosing internal errors", async () => {
  const user = await start(true, true);
  await screen.findByText("labelHalfStars");
  const buttons = screen.getAllByRole("button", { name: "labelUndo" });
  expect(buttons).toHaveLength(3);
  await user.click(buttons[1]!);
  const dialog = within(await screen.findByRole("alertdialog"));
  io.undo
    .mockRejectedValueOnce(new Error("DATABASE_CHANGED"))
    .mockRejectedValueOnce(new Error("private"));
  await user.click(dialog.getByText("labelUndo"));
  expect(await dialog.findByText("undoErrors.DATABASE_CHANGED")).toBeTruthy();
  expect(io.context).toHaveBeenLastCalledWith(
    { databaseId: journal.id },
    "workspace",
  );
  expect(io.undo).toHaveBeenLastCalledWith(
    { ...target, scope: "columns", changeId: changes[1]!.id },
    actor,
  );
  await user.click(dialog.getByText("labelUndo"));
  expect(await dialog.findByText("errorUndo")).toBeTruthy();
  expect(screen.queryByText("private")).toBeNull();
  expect(io.revalidate).not.toHaveBeenCalled();
  await user.click(dialog.getByText("labelCancel"));
  expect(screen.queryByRole("alertdialog")).toBeNull();
});

it("retries a failed read and pages through history without losing the target", async () => {
  io.history
    .mockRejectedValueOnce(new Error("private"))
    .mockResolvedValueOnce(
      Array.from({ length: 21 }, () => ({
        ...changes[0],
        id: crypto.randomUUID(),
      })),
    )
    .mockResolvedValueOnce([
      {
        ...changes[0],
        cells: [
          {
            columnId: "a",
            name: "Poster",
            before: ["Film"],
            after: [{ name: "Poster.png" }],
          },
        ],
      },
      {
        ...changes[1],
        columns: [{ before: films.columns[2] }, { after: films.columns[3] }],
      },
    ]);
  const user = await start();
  await user.click(await screen.findByText("labelRetry"));
  await user.click(await screen.findByText("labelOlder"));
  expect(await screen.findByText("Poster.png")).toBeTruthy();
  expect(io.history).toHaveBeenLastCalledWith(
    { ...target, offset: 20, limit: 21 },
    actor,
  );
  await user.click(screen.getByText("labelNewer"));
  expect(await screen.findByText("labelUndone")).toBeTruthy();
  expect(io.history).toHaveBeenLastCalledWith(
    { ...target, offset: 0, limit: 21 },
    actor,
  );
});

it("validates the target before reading history or undoing an edit", async () => {
  expect(
    (await getDatabaseChanges({ ...target, offset: -1 }))?.validationErrors,
  ).toBeTruthy();
  expect(
    (await undoDatabaseChange({ ...target, scope: "rows", changeId: "bad" }))
      ?.validationErrors,
  ).toBeTruthy();
  expect(io.context).not.toHaveBeenCalled();
});

it.each([
  { mode: "none" as const },
  {
    mode: "filter" as const,
    filters: [{ columnId: "$owner", operator: "isCurrentUser" as const }],
  },
])(
  "reserves history for administrators when editors cannot read rows or use filtered reads",
  async (editorRead) => {
    const table = {
      ...films,
      rowAccess: {
        editorRead,
        editorWrite: { mode: "all" as const },
        userRead: { mode: "all" as const },
      },
    };
    const { rerender } = render(
      <DatabaseHistory
        databaseId={journal.id}
        table={table}
        canConfigure={false}
      />,
    );
    expect(screen.queryByLabelText("labelHistory")).toBeNull();
    expect(io.history).not.toHaveBeenCalled();
    rerender(
      <DatabaseHistory databaseId={journal.id} table={table} canConfigure />,
    );
    await userEvent.click(screen.getByLabelText("labelHistory"));
    expect(await screen.findByText("Kinoassistent")).toBeTruthy();
  },
);

it("allows ownership-scoped history without write controls when the editor write rule is none", async () => {
  const table = {
    ...films,
    rowAccess: {
      editorRead: { mode: "own" as const },
      editorWrite: { mode: "none" as const },
      userRead: { mode: "all" as const },
    },
  };
  render(
    <DatabaseHistory
      databaseId={journal.id}
      table={table}
      canConfigure={false}
    />,
  );
  await userEvent.click(screen.getByLabelText("labelHistory"));
  expect(await screen.findByText("Kinoassistent")).toBeTruthy();
  expect(screen.queryByText("labelUndo")).toBeNull();
});
