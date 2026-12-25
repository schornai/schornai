// @vitest-environment jsdom
import { client } from "./client-setup";
import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { DatabaseCellEditor } from "../../apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseCellEditor";
import { editor } from "../../apps/web/stories/(main)/app/databases/[databaseId]/fixtures";

vi.mock("../../apps/web/app/_models/getDatabaseContext", () => ({
  getDatabaseContext: vi.fn(),
}));

function openCell(
  value: string | null,
  timeValue: string | null,
  focusTime = false,
) {
  const onClose = vi.fn();
  render(
    <DatabaseCellEditor
      {...editor}
      column={{
        type: "date",
        id: "date",
        name: "Screening",
        timeColumnId: "time",
      }}
      value={value}
      timeValue={timeValue}
      focusTime={focusTime}
      onClose={onClose}
    />,
  );
  return onClose;
}

afterEach(() => {
  cleanup();
  client.execute.mockReset();
});

it("adds midnight and saves both values with a single row lock", () => {
  openCell(null, null);
  expect(screen.queryByLabelText("types.time")).toBeNull();
  fireEvent.change(screen.getByLabelText("types.date"), {
    target: { value: "2026-03-30" },
  });
  fireEvent.click(screen.getByText("labelAddTime"));
  const time = screen.getByLabelText("types.time");
  expect(document.activeElement).toBe(time);
  fireEvent.change(time, { target: { value: "00:00" } });
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledExactlyOnceWith({
    databaseId: editor.database.id,
    tableId: editor.tableId,
    rowId: editor.rowId,
    lockToken: editor.lockToken,
    values: { date: "2026-03-30", time: "00:00" },
  });
});

it("focuses the time column directly and preserves seconds when changing the day", async () => {
  openCell("2026-03-30", "19:30:45", true);
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByLabelText("types.time")),
  );
  fireEvent.change(screen.getByLabelText("types.date"), {
    target: { value: "2026-03-31" },
  });
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      values: { date: "2026-03-31", time: "19:30:45" },
    }),
  );
});

it("keeps the existing time visible until explicitly cleared when the date is removed", () => {
  openCell("2026-03-30", "13:45");
  fireEvent.change(screen.getByLabelText("types.date"), {
    target: { value: "" },
  });
  expect(screen.getByText("descriptionTimeOnly")).toBeTruthy();
  expect(screen.getByDisplayValue("13:45")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "labelRemoveTime" }));
  expect(screen.queryByLabelText("types.time")).toBeNull();
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ values: { date: null, time: null } }),
  );
});

it("allows editing a standalone time after its column has been linked", () => {
  openCell(null, "13:45");
  fireEvent.change(screen.getByLabelText("types.time"), {
    target: { value: "16:20" },
  });
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ values: { date: null, time: "16:20" } }),
  );
});

it("removes a time without changing the date", () => {
  openCell("2026-03-30", "13:45");
  fireEvent.click(screen.getByRole("button", { name: "labelRemoveTime" }));
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ values: { date: "2026-03-30", time: null } }),
  );
});

it("opens a blank time field directly and abandons both drafts on cancel", () => {
  const close = openCell("2026-03-30", null, true);
  fireEvent.change(screen.getByLabelText("types.time"), {
    target: { value: "10:00" },
  });
  fireEvent.click(screen.getByText("labelCancel"));
  expect(close).toHaveBeenCalledWith(false);
  expect(client.execute).not.toHaveBeenCalled();
});
