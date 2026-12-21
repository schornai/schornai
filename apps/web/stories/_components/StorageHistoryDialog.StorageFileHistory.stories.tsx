import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, within } from "storybook/test";
import { StorageFileHistory } from "../../app/_components/StorageHistoryDialog";
import { fileVersions, historyStorage } from "./storageHistoryFixtures";

const meta = {
  title: "Web/StorageFileHistory",
  component: StorageFileHistory,
  args: {
    storage: historyStorage,
    path: fileVersions[0]!.path,
    dirty: false,
    onRestored: fn(),
  },
  parameters: { serviceFixtures: { actionResult: { entries: fileVersions } } },
} satisfies Meta<typeof StorageFileHistory>;
export default meta;
type Story = StoryObj<typeof meta>;

const loaded: Story["play"] = async ({ canvasElement }) => {
  const body = within(canvasElement);
  await expect(await body.findByText("Anna König")).toBeVisible();
  await expect(body.getByText("Milan Lang")).toBeVisible();
  await expect(body.getByText("Redaktion")).toBeVisible();
};

export const Default: Story = { play: loaded };
export const UnsavedChanges: Story = {
  args: { dirty: true },
  play: async (context) => {
    await loaded(context);
    const canvas = within(context.canvasElement);
    await expect(
      canvas.getByRole("button", { name: /Wiederherstellen|Restore/ }),
    ).toBeDisabled();
    await expect(
      canvas.getByText(/Speichere oder verwirf|Save or discard/),
    ).toBeVisible();
  },
};
export const ConfirmVersion: Story = {
  play: async (context) => {
    await loaded(context);
    const body = within(context.canvasElement);
    await context.userEvent.click(
      body.getByRole("button", { name: /Wiederherstellen|Restore/ }),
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
      await within(canvasElement).findByText(
        /Noch keine Versionen|No versions saved/,
      ),
    ).toBeVisible();
  },
};
export const Error: Story = {
  parameters: { scenario: "error" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole("status", {
      name: /Einträge werden geladen|Loading entries/,
    });
    await expect(await canvas.findByRole("alert")).toBeVisible();
  },
};
