import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseView } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseView";
import { journal, personalNotes, reviews, serviceFixtures } from "./fixtures";
import { expect, within, userEvent } from "storybook/test";
const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseView",
  component: DatabaseView,
  args: {
    database: journal,
    userId: "max",
    canWrite: true,
    canConfigure: true,
  },
  parameters: { serviceFixtures },
} satisfies Meta<typeof DatabaseView>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Reviews: Story = { args: { tableId: reviews.id } };
export const Empty: Story = { args: { database: { ...journal, tables: [] } } };
export const OwnRowsOnly: Story = {
  args: {
    database: { ...journal, name: "Projekte", tables: [personalNotes] },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("button", { name: "Zeilenzugriff" }),
    ).toBeVisible();
    await expect(canvas.getByText("Nur eigene Zeilen")).toBeVisible();
    await expect(
      canvas.getByText(/Mit Administrationsrechten in diesem Arbeitsplatz/),
    ).toBeVisible();
    await expect(
      canvas.getByRole("columnheader", { name: "Eigentümer:in" }),
    ).toBeVisible();
    await expect(canvas.getByText("Nicht zugeordnet")).toBeVisible();
  },
};
export const ReadOnlyEditor: Story = {
  args: {
    canConfigure: false,
    database: {
      ...journal,
      name: "Projekte",
      tables: [
        {
          ...personalNotes,
          editorsReadOnly: true,
          rows: personalNotes.rows.slice(0, 1),
        },
      ],
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Nur eigene Zeilen")).toBeVisible();
    await expect(
      canvas.getByText("Schreibschutz für Bearbeiter:innen"),
    ).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: "Änderungsverlauf" }),
    ).toBeVisible();
    await expect(
      canvas.queryByRole("button", { name: "Neue Zeile" }),
    ).toBeNull();
    await expect(
      canvas.queryByRole("button", { name: "Zeilenzugriff" }),
    ).toBeNull();
  },
};
export const NewTable: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Neue Tabelle" }),
    );
    const dialog = within(await within(document.body).findByRole("dialog"));
    await userEvent.click(
      dialog.getByRole("combobox", { name: "Benutzer:innen · Lesen" }),
    );
    await userEvent.click(
      await within(document.body).findByRole("option", {
        name: "Nur eigene Zeilen",
      }),
    );
    await userEvent.click(
      dialog.getByRole("combobox", { name: "Bearbeiter:innen · Schreiben" }),
    );
    await userEvent.click(
      await within(document.body).findByRole("option", {
        name: "Keine Zeilen",
      }),
    );
    await expect(
      dialog.getByRole("combobox", { name: "Bearbeiter:innen · Lesen" }),
    ).toHaveTextContent("Alle Zeilen");
  },
};
export const EditCell: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", {
        name: "Titel in Zeile 1 bearbeiten",
      }),
    );
    const dialog = await within(document.body).findByRole("dialog");
    await expect(within(dialog).getByRole("textbox")).toHaveValue(
      "Die Reise zum Mond",
    );
  },
};
