import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fireEvent, userEvent, within } from "storybook/test";
import { htmlFile } from "../../.storybook/storage-html-preview-fixtures";
import { StorageObjectActions } from "../../app/_components/StorageObjectActions";
import { historyStorage } from "./storageHistoryFixtures";
const meta = {
  title: "Web/StorageObjectActions",
  component: StorageObjectActions,
  args: {
    storageObject: { folder: true, name: "Reports", path: "Reports" },
    storage: historyStorage,
    canWrite: true,
    children: (actions) => <div className="min-h-32 p-4">Reports{actions}</div>,
  },
  parameters: {
    contextFixtures: { useStorageView: { storage: historyStorage } },
  },
} satisfies Meta<typeof StorageObjectActions>;
export default meta;
type Story = StoryObj<typeof meta>;
const open: Story["play"] = async ({ canvasElement }) => {
  fireEvent.contextMenu(within(canvasElement).getByText("Reports"), {
    clientX: 120,
    clientY: 80,
  });
  await within(canvasElement.ownerDocument.body).findByRole("menuitem", {
    name: /In den Papierkorb|Move to trash/,
  });
};
export const Default: Story = { play: open };
export const ReadOnly: Story = {
  args: { canWrite: false },
  play: async (context) => {
    fireEvent.contextMenu(within(context.canvasElement).getByText("Reports"));
    expect(
      within(context.canvasElement.ownerDocument.body).queryByRole("menuitem", {
        name: /In den Papierkorb|Move to trash/,
      }),
    ).toBeNull();
  },
};
const favoriteParameters = {
  contextFixtures: {
    useStorageView: {
      storage: historyStorage,
      favorites: {
        version: "favorites-v2",
        showInSidebar: true,
        favorites: [
          {
            id: historyStorage.documentRepositoryId,
            type: "documentRepository",
            filePath: htmlFile.path,
          },
        ],
      },
    },
  },
};
export const FileFavorite: Story = {
  args: {
    canWrite: false,
    storageObject: htmlFile,
    children: (actions) => (
      <div className="min-h-32 p-4">
        {htmlFile.name}
        {actions}
      </div>
    ),
  },
  parameters: favoriteParameters,
  play: async ({ canvasElement }) => {
    fireEvent.contextMenu(within(canvasElement).getByText(htmlFile.name), {
      clientX: 120,
      clientY: 80,
    });
    await within(canvasElement.ownerDocument.body).findByRole("menuitem", {
      name: /Datei aus Favoriten entfernen|Remove file from favorites/,
    });
  },
};
export const FolderFavorite: Story = {
  args: { canWrite: false },
  parameters: favoriteParameters,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button"));
    const body = within(canvasElement.ownerDocument.body);
    await body.findByRole("menuitem", {
      name: /Ordner als Favorit speichern|Add folder to favorites/,
    });
    expect(
      body.queryByRole("menuitem", {
        name: /In den Papierkorb|Move to trash/,
      }),
    ).toBeNull();
  },
};
export const CurrentFolder: Story = {
  parameters: {
    contextFixtures: { useStorageView: { basePathStorage: "Reports" } },
  },
  play: ReadOnly.play,
};
export const RootFolder: Story = {
  args: { storageObject: { folder: true, name: "Reports", path: "" } },
  play: ReadOnly.play,
};
export const Delete: Story = {
  play: async (context) => {
    await open(context);
    const body = within(context.canvasElement.ownerDocument.body);
    await userEvent.click(
      body.getByRole("menuitem", { name: /In den Papierkorb|Move to trash/ }),
    );
    await expect(await body.findByRole("alertdialog")).toHaveTextContent(
      "Reports",
    );
  },
};
