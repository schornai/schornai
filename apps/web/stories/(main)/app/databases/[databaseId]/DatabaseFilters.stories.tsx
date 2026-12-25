import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, within } from "storybook/test";
import { DatabaseFilters } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseFilters";
import { films, journal, showings, teamNotes } from "./fixtures";

const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseFilters",
  component: DatabaseFilters,
  args: {
    columns: films.columns,
    tables: journal.tables,
    filters: [
      { columnId: "rating", operator: "gte", value: 4 },
      { columnId: "genre", open: 1, operator: "equals", value: "Drama" },
      {
        close: 1,
        columnId: "genre",
        join: "or",
        operator: "equals",
        value: "Abenteuer",
      },
    ],
    onApply: fn(),
    onClose: fn(),
  },
} satisfies Meta<typeof DatabaseFilters>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Multiple: Story = {
  play: async ({ canvasElement, userEvent, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = within(await body.findByRole("dialog"));
    await expect(dialog.getByText("Drama")).toBeVisible();
    await expect(dialog.getByRole("status")).toHaveTextContent(
      "1 UND (2 ODER 3)",
    );
    await userEvent.click(dialog.getByRole("button", { name: "Übernehmen" }));
    await expect(args.onApply).toHaveBeenCalledWith(args.filters);
  },
};

export const Parentheses: Story = {
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole("button", { name: "Klammern" }),
    );
    const editor = within(
      await body.findByRole("dialog", { name: "Klammern" }),
    );
    await expect(editor.getByText("Bedingungen 2 bis 3")).toBeVisible();
    await expect(
      editor.getByRole("button", { name: "Einklammern" }),
    ).toBeVisible();
  },
};

export const LinkedTime: Story = {
  args: {
    columns: showings.columns,
    filters: [
      { columnId: "film", operator: "equals", value: films.rows[0]!.id },
      { columnId: "time", operator: "isNotEmpty" },
    ],
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = within(await body.findByRole("dialog"));
    await expect(dialog.getByText("Die Reise zum Mond")).toBeVisible();
    await expect(dialog.getByText("ist nicht leer")).toBeVisible();
  },
};

export const AccessRule: Story = {
  args: {
    accessLabel: "Zugriffsfilter · Bearbeiter:innen · Schreiben",
    columns: teamNotes.columns,
    filters:
      teamNotes.rowAccess?.editorWrite.mode === "filter"
        ? teamNotes.rowAccess.editorWrite.filters
        : [],
  },
  play: async ({ canvasElement }) => {
    const dialog = within(
      await within(canvasElement.ownerDocument.body).findByRole("dialog"),
    );
    await expect(dialog.getByText("ist aktuelles Konto")).toBeVisible();
    await expect(dialog.getByRole("status")).toHaveTextContent("1 ODER 2");
  },
};
