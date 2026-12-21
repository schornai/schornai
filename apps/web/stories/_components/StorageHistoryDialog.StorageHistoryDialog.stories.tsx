import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, within } from "storybook/test";
import { StorageHistoryDialog } from "../../app/_components/StorageHistoryDialog";
import { historyStorage, trashedFiles } from "./storageHistoryFixtures";

const meta = {
  title: "Web/StorageHistoryDialog",
  component: StorageHistoryDialog,
  args: { storage: historyStorage, onClose: fn() },
  parameters: { serviceFixtures: { actionResult: { entries: trashedFiles } } },
} satisfies Meta<typeof StorageHistoryDialog>;
export default meta;
type Story = StoryObj<typeof meta>;

const loaded: Story["play"] = async ({ canvasElement }) => {
  const body = within(canvasElement.ownerDocument.body);
  await expect(await body.findByText("Anna König")).toBeVisible();
  await expect(body.getByText("Milan Lang")).toBeVisible();
  await expect(body.getByText("Redaktion")).toBeVisible();
};

export const Trash: Story = { play: loaded };
export const ConfirmTrash: Story = {
  play: async (context) => {
    await loaded(context);
    const body = within(context.canvasElement.ownerDocument.body);
    await context.userEvent.click(
      body.getAllByRole("button", { name: /Wiederherstellen|Restore/ })[0]!,
    );
    await expect(
      await body.findByRole("button", { name: /Abbrechen|Cancel/ }),
    ).toBeVisible();
  },
};
export const Empty: Story = {
  parameters: { serviceFixtures: { actionResult: { entries: [] } } },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement.ownerDocument.body).findByText(
        /Papierkorb ist leer|trash is empty/,
      ),
    ).toBeVisible();
  },
};
export const Error: Story = {
  parameters: { scenario: "error" },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await body.findByRole("status", {
      name: /Einträge werden geladen|Loading entries/,
    });
    await expect(await body.findByRole("alert")).toBeVisible();
  },
};
