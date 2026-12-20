import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, within } from "storybook/test";
import { StorageHistoryDialog } from "../../app/_components/StorageHistoryDialog";
import {
  fileVersions,
  historyStorage,
  trashedFiles,
} from "./storageHistoryFixtures";

const meta = {
  title: "Web/StorageHistoryDialog",
  component: StorageHistoryDialog,
  args: { storage: historyStorage, path: fileVersions[0]!.path, onClose: fn() },
  parameters: { serviceFixtures: { actionResult: { entries: fileVersions } } },
} satisfies Meta<typeof StorageHistoryDialog>;
export default meta;
type Story = StoryObj<typeof meta>;

const loaded: Story["play"] = async ({ canvasElement }) => {
  const body = within(canvasElement.ownerDocument.body);
  await expect(await body.findByText("Anna König")).toBeVisible();
  await expect(body.getByText("Milan Lang")).toBeVisible();
  await expect(body.getByText("Redaktion")).toBeVisible();
};

export const Default: Story = { play: loaded };
export const Trash: Story = {
  args: { path: undefined },
  parameters: { serviceFixtures: { actionResult: { entries: trashedFiles } } },
  play: loaded,
};
export const ConfirmVersion: Story = {
  play: async (context) => {
    await loaded(context);
    const body = within(context.canvasElement.ownerDocument.body);
    await context.userEvent.click(
      body.getByRole("button", { name: /Wiederherstellen|Restore/ }),
    );
    await expect(
      await body.findByRole("button", { name: /Abbrechen|Cancel/ }),
    ).toBeVisible();
  },
};
export const Empty: Story = {
  args: { path: undefined },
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
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole("alert"),
    ).toBeVisible();
  },
};
