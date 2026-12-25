import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { DatabaseHistory } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseHistory";
import { filmChanges, films, journal } from "./fixtures";

const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseHistory",
  component: DatabaseHistory,
  args: { databaseId: journal.id, table: films, canConfigure: false },
  parameters: { serviceFixtures: { actionResult: { changes: filmChanges } } },
} satisfies Meta<typeof DatabaseHistory>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Editor: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Änderungsverlauf" }),
    );
    const dialog = within(
      await within(canvasElement.ownerDocument.body).findByRole("dialog"),
    );
    await expect(await dialog.findByText("mit Kinoassistent")).toBeVisible();
    await expect(dialog.getByText("Zurückgenommen")).toBeVisible();
    await expect(
      dialog.getAllByRole("button", { name: "Rückgängig" }),
    ).toHaveLength(2);
  },
};

export const ConfirmColumn: Story = {
  args: { canConfigure: true },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      canvas.getByRole("button", { name: "Änderungsverlauf" }),
    );
    const dialog = within(await body.findByRole("dialog"));
    const buttons = await dialog.findAllByRole("button", {
      name: "Rückgängig",
    });
    await userEvent.click(buttons[1]!);
    const confirmation = within(await body.findByRole("alertdialog"));
    await expect(confirmation.getByText("Halbe Sterne erlauben")).toBeVisible();
  },
};

export const Empty: Story = {
  parameters: { serviceFixtures: { actionResult: { changes: [] } } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Änderungsverlauf" }),
    );
    await expect(
      await within(canvasElement.ownerDocument.body).findByText(
        "Noch keine Änderungen",
      ),
    ).toBeVisible();
  },
};

export const ReadOnlyEditor: Story = {
  args: { table: { ...films, editorsReadOnly: true } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Änderungsverlauf" }),
    );
    const dialog = within(
      await within(canvasElement.ownerDocument.body).findByRole("dialog"),
    );
    await expect(await dialog.findByText("mit Kinoassistent")).toBeVisible();
    await expect(
      dialog.getByText(/Schreibschutz für Bearbeiter:innen/),
    ).toBeVisible();
    await expect(
      dialog.queryByRole("button", { name: "Rückgängig" }),
    ).toBeNull();
  },
};
