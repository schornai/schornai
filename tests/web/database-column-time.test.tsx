// @vitest-environment jsdom
import { client } from "./client-setup";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { DatabaseColumn } from "@schornio/aibox-package-database/database/_types";
import { DatabaseColumnEditor } from "../../apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseColumnEditor";
import {
  journal,
  reviews,
} from "../../apps/web/stories/(main)/app/databases/[databaseId]/fixtures";

vi.mock("../../apps/web/app/_models/getDatabaseContext", () => ({
  getDatabaseContext: vi.fn(),
}));

const date = reviews.columns[2]!;
const time: DatabaseColumn = { id: "at", type: "time", name: "Beginn" };
const linked = { ...date, timeColumnId: time.id };
const table = {
  ...reviews,
  columns: [
    ...reviews.columns.map((item) => (item.id === date.id ? linked : item)),
    time,
    { ...time, id: "until", name: "Ende" },
  ],
};

function openColumn(column?: DatabaseColumn) {
  const user = userEvent.setup();
  render(
    <DatabaseColumnEditor
      database={{ ...journal, tables: [table] }}
      table={table}
      column={column}
      onClose={vi.fn()}
      onRemove={vi.fn()}
    />,
  );
  return async (label: string, option: string) => {
    await user.click(screen.getByRole("combobox", { name: label }));
    await user.click(await screen.findByRole("option", { name: option }));
  };
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  client.execute.mockReset();
});
afterEach(cleanup);

it("offers only free time columns for a new date and submits the selected ID", async () => {
  const choose = openColumn();
  fireEvent.change(screen.getByLabelText("labelName"), {
    target: { value: "Bis" },
  });
  await choose("labelColumnType", "types.date");
  const link = screen.getByRole("combobox", { name: "labelLinkTime" });
  expect(link.textContent).toContain("labelNoTime");
  await userEvent.click(link);
  const available = await screen.findByRole("option", { name: "Ende" });
  expect(screen.queryByRole("option", { name: time.name })).toBeNull();
  await userEvent.click(available);
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledWith({
    databaseId: journal.id,
    tableId: table.id,
    column: { name: "Bis", type: "date", timeColumnId: "until" },
  });
});

it("offers to unlink a populated date without including the previous time in the update", async () => {
  const choose = openColumn(linked);
  expect(
    screen.getByRole("combobox", { name: "labelLinkTime" }).textContent,
  ).toContain(time.name);
  await choose("labelLinkTime", "labelNoTime");
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledWith({
    databaseId: journal.id,
    tableId: table.id,
    expectedColumn: linked,
    column: date,
  });
});

it("suggests a name, rejects collisions and creates a replacement time in the same submission", async () => {
  const choose = openColumn(linked);
  await choose("labelLinkTime", "labelCreateTimeColumn");
  const name = screen.getByLabelText<HTMLInputElement>("labelTimeColumnName");
  expect(name.value).toBe("Datum · types.time");
  for (const value of ["   ", time.name, date.name]) {
    fireEvent.change(name, { target: { value } });
    fireEvent.click(screen.getByText("labelSave"));
    expect(screen.getByText("errorTimeColumnName")).toBeTruthy();
  }
  expect(client.execute).not.toHaveBeenCalled();
  fireEvent.change(name, { target: { value: " Einlass " } });
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledWith({
    databaseId: journal.id,
    tableId: table.id,
    expectedColumn: linked,
    column: date,
    newTimeColumnName: "Einlass",
  });
});

it("keeps the suggested name within the limit and drops time settings after a type change", async () => {
  const choose = openColumn();
  const name = "D".repeat(200);
  fireEvent.change(screen.getByLabelText("labelName"), {
    target: { value: name },
  });
  await choose("labelColumnType", "types.date");
  await choose("labelLinkTime", "labelCreateTimeColumn");
  expect(
    screen.getByLabelText<HTMLInputElement>("labelTimeColumnName").value,
  ).toBe("types.time");
  await choose("labelColumnType", "types.text");
  expect(screen.queryByLabelText("labelTimeColumnName")).toBeNull();
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledWith({
    databaseId: journal.id,
    tableId: table.id,
    column: { name, type: "text" },
  });
});

it("locks the type of linked time columns even before any time has been entered", () => {
  openColumn(time);
  expect(screen.getByRole<HTMLButtonElement>("combobox").disabled).toBe(true);
  expect(screen.getByText("descriptionLinkedDate")).toBeTruthy();
});
