// @vitest-environment jsdom
import "./client-setup";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";
import type { SdkLogEntry } from "../../apps/web/lib/htmlSdk/log";
import { StorageHtmlSdkLog } from "../../apps/web/app/_components/StorageHtmlSdkLog";

afterEach(cleanup);

async function open(entries: SdkLogEntry[]) {
  const user = userEvent.setup();
  const view = render(<StorageHtmlSdkLog entries={entries} />);
  await user.click(screen.getByRole("button", { name: "labelLog" }));
  const dialog = within(await screen.findByRole("dialog"));
  return { dialog, user, view };
}

const request = {
  id: "first",
  operation: "table.list",
  time: "13:45:13",
  resource: "films",
  table: {
    database: "Filmabend",
    name: "Vorschläge",
    columns: ["Titel", "Jahr"],
  },
  status: "success",
  requestId: "sdk-request",
  durationMs: 84,
  details: {
    access: "read",
    columnIds: ["title-key", "year-key"],
    databaseId: "database-key",
    tableId: "table-key",
    offset: 0,
    count: 15,
    limit: 100,
    secret: "hidden payload",
  },
} satisfies SdkLogEntry;

it("opens a log with no events", async () => {
  const { dialog } = await open([]);
  expect(dialog.getByText("labelEmpty")).toBeTruthy();
  expect(dialog.queryByRole("list")).toBeNull();
});

it("expands only the chosen event, preserves it across new events and hides unrelated values", async () => {
  const { dialog, user, view } = await open([request]);
  const trigger = dialog.getByRole("button", { name: /table\.list/ });
  expect(trigger.textContent).toContain("Filmabend / Vorschläge");
  expect(trigger.textContent).not.toContain("films");
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  expect(dialog.queryByText("84 ms")).toBeNull();
  await user.click(trigger);
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  expect(
    dialog.getByText("labelDuration").nextElementSibling?.textContent,
  ).toBe("84 ms");
  expect(dialog.getByText("labelOffset").nextElementSibling?.textContent).toBe(
    "0",
  );
  expect(dialog.getByText("Titel, Jahr")).toBeTruthy();
  expect(dialog.queryByText("sdk-request")).toBeNull();
  await user.click(dialog.getByRole("button", { name: "labelTechnical" }));
  expect(dialog.getByText("films")).toBeTruthy();
  expect(dialog.queryByText(/-key/)).toBeNull();
  expect(dialog.getByText("sdk-request")).toBeTruthy();
  expect(dialog.queryByText("hidden payload")).toBeNull();
  expect(dialog.queryByText("labelError")).toBeNull();
  const recent = {
    ...request,
    id: "new",
    requestId: "other",
    operation: "files.read",
    table: undefined,
    status: "denied",
    error: "DENIED",
    target: "foto.jpg",
  } satisfies SdkLogEntry;
  view.rerender(<StorageHtmlSdkLog entries={[recent, request]} />);
  expect(dialog.getByText("sdk-request")).toBeTruthy();
  expect(dialog.queryByText("DENIED")).toBeNull();
  await user.click(trigger);
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  await user.click(dialog.getByRole("button", { name: /files\.read/ }));
  expect(dialog.getByText("DENIED")).toBeTruthy();
  expect(dialog.getByText("other")).toBeTruthy();
});

it("shows saved before and after values for a write, hiding internal identifiers even in technical details", async () => {
  const { dialog, user } = await open([
    {
      ...request,
      operation: "table.update",
      details: { ...request.details, rowId: "row-key", resultId: "result-key" },
      target: "row-key",
      table: {
        ...request.table,
        columns: ["Watchlist"],
        row: [
          { name: "Titel", type: "text", value: "Das letzte Kino" },
          { name: "Watchlist", type: "checkbox", value: true, next: false },
        ],
      },
    },
  ]);
  const trigger = dialog.getByRole("button", {
    name: /table\.update.*Filmabend.*Watchlist/,
  });
  expect(dialog.queryByText("Das letzte Kino")).toBeNull();
  await user.click(trigger);
  expect(dialog.getByText("labelSavedChange")).toBeTruthy();
  expect(dialog.getByText("Das letzte Kino")).toBeTruthy();
  expect(dialog.getByText("labelBefore").parentElement?.textContent).toContain(
    "labelYes",
  );
  expect(dialog.getByText("labelAfter").parentElement?.textContent).toContain(
    "labelNo",
  );
  await user.click(dialog.getByRole("button", { name: "labelTechnical" }));
  expect(dialog.queryByText(/-key/)).toBeNull();
});

it("does not display raw table identifiers when authorization returned no names", async () => {
  const { dialog, user } = await open([
    {
      ...request,
      operation: "table.update",
      status: "denied",
      error: "DENIED",
      table: undefined,
      target: "row-key",
    },
  ]);
  await user.click(dialog.getByRole("button", { name: /table\.update/ }));
  expect(dialog.getByText("DENIED")).toBeTruthy();
  expect(dialog.queryByText(/-key/)).toBeNull();
  expect(dialog.queryByText("labelSavedChange")).toBeNull();
});

it("shows root paths, zero values and localized booleans and tolerates missing metadata", async () => {
  const { dialog, user } = await open([
    {
      ...request,
      operation: "files.update",
      table: undefined,
      status: "failed",
      durationMs: 0,
      details: { folder: "", path: "note.txt", indexQueued: false, fields: [] },
    },
    { id: "invalid", operation: "?", time: "13:45:12", status: "expired" },
    {
      ...request,
      id: "saved",
      operation: "files.create",
      table: undefined,
      details: { indexQueued: true },
    },
  ]);
  await user.click(dialog.getByRole("button", { name: /files\.update/ }));
  expect(dialog.getByText("0 ms")).toBeTruthy();
  expect(dialog.getByText("/")).toBeTruthy();
  expect(dialog.getByText("note.txt")).toBeTruthy();
  expect(dialog.getByText("labelNo")).toBeTruthy();
  expect(dialog.getByText("–")).toBeTruthy();
  await user.click(dialog.getByRole("button", { name: /labelExpired/ }));
  expect(dialog.getAllByText("–")).toHaveLength(2);
  await user.click(dialog.getByRole("button", { name: /files\.create/ }));
  expect(dialog.getByText("labelYes")).toBeTruthy();
});
