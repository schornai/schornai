import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseGrid } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseGrid";
import {
  journal,
  films,
  personalNotes,
  teamNotes,
  serviceFixtures,
  showings,
} from "./fixtures";
import { expect, within, userEvent } from "storybook/test";
const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseGrid",
  component: DatabaseGrid,
  args: {
    database: journal,
    table: films,
    userId: "max",
    canWrite: true,
    canConfigure: false,
  },
  parameters: { serviceFixtures },
} satisfies Meta<typeof DatabaseGrid>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Editor: Story = {};
export const OwnRows: Story = {
  args: {
    table: { ...personalNotes, rows: personalNotes.rows.slice(0, 1) },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Nur eigene Zeilen")).toBeVisible();
    await expect(
      canvas.queryByRole("button", { name: "Nur eigene Zeilen" }),
    ).toBeNull();
    await expect(canvas.getByText("Max Meier")).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: "Neue Zeile" }),
    ).toBeVisible();
  },
};
export const LinkedDate: Story = {
  args: { table: showings, preferences: { sort: "day:asc" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryByRole("columnheader", { name: "Uhrzeit" }),
    ).toBeNull();
    await expect(canvas.getByText(/· 19:30/)).toBeVisible();
    await expect(canvas.getByText(/· 00:00/)).toBeVisible();
  },
};
export const SeparateTime: Story = {
  args: { table: showings },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Ansicht" }));
    const dialog = within(
      await within(canvasElement.ownerDocument.body).findByRole("dialog"),
    );
    await userEvent.click(
      dialog.getByRole("switch", { name: /getrennt anzeigen/ }),
    );
    await userEvent.click(dialog.getByRole("button", { name: "Übernehmen" }));
    await expect(
      await canvas.findByRole("columnheader", { name: "Uhrzeit" }),
    ).toBeVisible();
  },
};
export const SortMenu: Story = {
  args: { canConfigure: true },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Bewertung" }));
    const menu = within(
      await within(canvasElement.ownerDocument.body).findByRole("menu"),
    );
    await expect(
      menu.getByRole("menuitemradio", { name: "Absteigend" }),
    ).toBeVisible();
    await expect(
      menu.getByRole("menuitem", { name: "Spalte bearbeiten" }),
    ).toBeVisible();
  },
};
export const GroupMenu: Story = {
  args: { canWrite: false, preferences: { group: "genre", sort: "genre:asc" } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Genre/ }));
    const menu = within(
      await within(canvasElement.ownerDocument.body).findByRole("menu"),
    );
    await expect(
      menu.getByRole("menuitem", { name: "Gruppierung aufheben" }),
    ).toBeVisible();
    await expect(
      menu.queryByRole("menuitem", { name: "Spalte bearbeiten" }),
    ).toBeNull();
    await expect(menu.queryByRole("separator")).toBeNull();
  },
};
export const ColumnView: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Ansicht" }));
    const dialog = within(
      await within(canvasElement.ownerDocument.body).findByRole("dialog"),
    );
    await userEvent.click(dialog.getByRole("switch", { name: "Genre" }));
    await expect(
      dialog.getByRole("button", { name: "Spalte „Titel“ verschieben" }),
    ).toBeVisible();
  },
};
export const PersonalView: Story = {
  args: {
    preferences: {
      group: "none",
      sort: "none:asc",
      columns: [
        { id: "rating", hidden: false },
        { id: "genre", hidden: true },
      ],
    },
  },
  play: async ({ canvas }) => {
    const headers = canvas.getAllByRole("columnheader");
    await expect(headers[1]).toHaveTextContent("Bewertung");
    await expect(
      canvas.queryByRole("columnheader", { name: "Genre" }),
    ).toBeNull();
  },
};
export const Grouped: Story = {
  args: { preferences: { group: "genre", sort: "year:desc" } },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getAllByText("Die Reise zum Mond"),
    ).toHaveLength(2);
  },
};
export const ReadOnly: Story = {
  args: { canWrite: false },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).queryByRole("button", { name: "Neue Zeile" }),
    ).toBeNull();
  },
};
export const RemoveRow: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getAllByRole("button", {
        name: "Zeile löschen",
      })[0]!,
    );
    await expect(
      await within(document.body).findByRole("alertdialog"),
    ).toBeVisible();
  },
};

export const FilterFromHeader: Story = {
  args: { canWrite: false, preferences: { group: "genre" } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvas.getByRole("button", { name: "Jahr" }));
    await userEvent.click(
      await body.findByRole("menuitem", { name: "Nach dieser Spalte filtern" }),
    );
    const dialog = within(await body.findByRole("dialog"));
    await userEvent.type(dialog.getByRole("spinbutton"), "1927");
    await userEvent.click(dialog.getByRole("button", { name: "Übernehmen" }));
    await expect(await canvas.findByText("2 von 4 Zeilen")).toBeVisible();
    await expect(canvas.getAllByText("Metropolis")).toHaveLength(2);
    await expect(canvas.queryByText("Der General")).toBeNull();
  },
};

export const NoMatches: Story = {
  args: {
    preferences: {
      filters: [{ columnId: "title", operator: "contains", value: "Atlantis" }],
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("0 von 4 Zeilen")).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: "Alle Zeilen anzeigen" }),
    ).toBeVisible();
  },
};

export const EditorWriteRules: Story = {
  args: { table: teamNotes },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Schreibregeln aktiv")).toBeVisible();
    await expect(
      canvas.getAllByRole("button", { name: "Zeile löschen" }),
    ).toHaveLength(2);
    await expect(
      canvas.queryByRole("button", { name: "Thema in Zeile 3 bearbeiten" }),
    ).toBeNull();
  },
};

export const FilteredReadOnlyRows: Story = {
  args: {
    table: teamNotes,
    preferences: {
      filters: [{ columnId: "topic", operator: "equals", value: "Archiv" }],
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Ältere Unterlagen sichten")).toBeVisible();
    await expect(canvas.getAllByRole("columnheader").at(-1)).toHaveTextContent(
      "Notiz",
    );
    await expect(
      canvas.queryByRole("button", { name: "Zeile löschen" }),
    ).toBeNull();
  },
};
