import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseRowDetails } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseRowDetails";
import { tableDisplay } from "../../../../../app/(main)/app/databases/[databaseId]/_components/tableDisplay";
import { planning, planningDatabase } from "./fixtures";
import { expect, fn, waitFor, within } from "storybook/test";

const row = planning.rows[0]!;
const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseRowDetails",
  component: DatabaseRowDetails,
  args: {
    database: planningDatabase,
    table: planning,
    row,
    title: String(row.values.title),
    formatCell: tableDisplay(planning, planningDatabase.tables, "de", [
      "Nein",
      "Ja",
    ]).formatCell,
    userId: "max",
    canEdit: true,
    onClose: fn(),
  },
  parameters: {
    serviceFixtures: {
      actionResult: { lockToken: "lease", values: row.values },
    },
  },
} satisfies Meta<typeof DatabaseRowDetails>;
export default meta;
type Story = StoryObj<typeof meta>;

export const ReadOnly: Story = {
  args: { canEdit: false },
  play: async ({ canvasElement }) => {
    const dialog = within(
      await within(canvasElement.ownerDocument.body).findByRole("dialog"),
    );
    for (const column of planning.columns)
      await expect(dialog.getByText(column.name)).toBeVisible();
    await expect(
      dialog.queryByRole("button", { name: "Bearbeiten" }),
    ).toBeNull();
    await expect(
      dialog.queryByRole("button", { name: "Zeile löschen" }),
    ).toBeNull();
  },
};
export const ConfirmDelete: Story = {
  play: async ({ args, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = within(await body.findByRole("dialog"));
    const remove = dialog.getByRole("button", { name: "Zeile löschen" });
    async function openPrompt() {
      await userEvent.click(remove);
      const prompt = within(
        await body.findByRole("alertdialog", { name: "Zeile löschen" }),
      );
      const cancel = prompt.getByRole("button", { name: "Abbrechen" });
      await waitFor(() => expect(cancel).toHaveFocus());
      await expect(
        prompt.getByRole("button", { name: "Löschen" }),
      ).toBeEnabled();
    }
    await openPrompt();
    await userEvent.keyboard("{Escape}");
    await expect(body.queryByRole("alertdialog")).toBeNull();
    await expect(args.onClose).not.toHaveBeenCalled();
    await openPrompt();
  },
};

export const Edit: Story = {
  play: async ({ canvasElement, userEvent }) => {
    const dialog = within(
      await within(canvasElement.ownerDocument.body).findByRole("dialog"),
    );
    await userEvent.click(dialog.getByRole("button", { name: "Bearbeiten" }));
    const title = await dialog.findByLabelText("Titel");
    const save = dialog.getByRole("button", { name: "Speichern" });
    await expect(save).toBeDisabled();
    await userEvent.type(title, " (Premiere)");
    await expect(save).toBeEnabled();
  },
};
