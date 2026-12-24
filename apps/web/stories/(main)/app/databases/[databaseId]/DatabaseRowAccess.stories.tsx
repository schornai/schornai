import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { journal, personalNotes, teamNotes } from "./fixtures";
import { DatabaseRowAccess } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseRowAccess";

const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseRowAccess",
  component: DatabaseRowAccess,
  args: {
    databaseId: journal.id,
    tables: journal.tables,
    table: personalNotes,
    canConfigure: true,
  },
} satisfies Meta<typeof DatabaseRowAccess>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Restrict: Story = {
  args: { table: { ...personalNotes, ownRowsOnly: false } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Zeilenzugriff" }),
    );
    const dialog = within(
      await within(canvasElement.ownerDocument.body).findByRole("dialog"),
    );
    const save = dialog.getByRole("button", { name: "Speichern" });
    await expect(save).toBeDisabled();
    await userEvent.click(
      dialog.getByRole("combobox", { name: "Benutzer:innen · Lesen" }),
    );
    await userEvent.click(
      await within(canvasElement.ownerDocument.body).findByRole("option", {
        name: "Nur eigene Zeilen",
      }),
    );
    await expect(save).toBeEnabled();
    await expect(dialog.getByText(/ohne eindeutige Zuordnung/)).toBeVisible();
  },
};

export const Share: Story = {
  args: { table: { ...personalNotes, editorsReadOnly: true } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      canvas.getByRole("button", { name: "Zeilenzugriff" }),
    );
    const dialog = within(await body.findByRole("dialog"));
    const confirm = dialog.getByRole("button", { name: "Speichern" });
    for (const name of [
      "Bearbeiter:innen · Lesen",
      "Bearbeiter:innen · Schreiben",
    ]) {
      await userEvent.click(dialog.getByRole("combobox", { name }));
      await userEvent.click(
        await body.findByRole("option", { name: "Alle Zeilen" }),
      );
    }
    await expect(confirm).toBeDisabled();
    await userEvent.click(
      dialog.getByRole("checkbox", { name: /private Zeilen/ }),
    );
    await expect(confirm).toBeDisabled();
    await userEvent.click(
      dialog.getByRole("checkbox", { name: /Ich erlaube/ }),
    );
    await expect(confirm).toBeEnabled();
  },
};

export const Protect: Story = {
  args: { table: { ...personalNotes, name: "Termine", ownRowsOnly: false } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      canvas.getByRole("button", { name: "Zeilenzugriff" }),
    );
    const dialog = within(await body.findByRole("dialog"));
    await userEvent.click(
      dialog.getByRole("combobox", { name: "Bearbeiter:innen · Schreiben" }),
    );
    await userEvent.click(
      await body.findByRole("option", { name: "Keine Zeilen" }),
    );
    await expect(
      dialog.getByRole("combobox", { name: "Benutzer:innen · Lesen" }),
    ).toHaveTextContent("Alle Zeilen");
    await expect(
      dialog.getByRole("button", { name: "Speichern" }),
    ).toBeEnabled();
    await expect(dialog.queryByRole("checkbox")).toBeNull();
  },
};

export const Custom: Story = {
  args: { table: teamNotes },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Zeilenzugriff" }),
    );
    const dialog = within(
      await within(canvasElement.ownerDocument.body).findByRole("dialog"),
    );
    await expect(
      dialog.getByRole("button", { name: /Zugriffsfilter/ }),
    ).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "Speichern" }),
    ).toBeDisabled();
  },
};
