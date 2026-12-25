import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, waitFor, within } from "storybook/test";
import {
  filmRow,
  watchlistChange,
} from "../../.storybook/storage-html-preview-fixtures";
import { StorageHtmlSdkApproval } from "../../app/_components/StorageHtmlSdkApproval";

const meta = {
  args: {
    accept: fn(),
    approval: {
      confirmation: "11111111-1111-4111-8111-111111111111",
      kind: "approval",
      mode: "ask",
      request: {
        op: "files.create",
        path: "auswahl.txt",
        resource: "berichte",
        text: "Die Auswahl für den Filmabend",
      },
      resource: {
        access: "ask",
        documentRepositoryId: "11111111-1111-4111-8111-111111111111",
        path: "Berichte",
        type: "folder",
        workspaceId: "22222222-2222-4222-8222-222222222222",
      },
      target: "Filmabend /Berichte",
    },
    isPending: false,
    path: "Filme/index.html",
    reject: fn(),
  },
  component: StorageHtmlSdkApproval,
  play: async () => {
    await waitFor(() =>
      expect(document.querySelector('[role="alertdialog"]')).toBeVisible(),
    );
  },
  title: "Web/StorageHtmlSdkApproval",
} satisfies Meta<typeof StorageHtmlSdkApproval>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Pending: Story = { args: { isPending: true } };
export const Error: Story = { args: { failed: true } };

const film = {
  ...meta.args.approval,
  resource: {
    access: "ask",
    databaseId: "22222222-2222-4222-8222-222222222222",
    tableId: "33333333-3333-4333-8333-333333333333",
    type: "table",
  },
  target: "Filmabend / Vorschläge",
} as const;
const rowId = "11111111-1111-4111-8111-111111111111";
export const Watchlist: Story = {
  args: {
    approval: {
      ...film,
      request: {
        op: "table.update",
        resource: "films",
        rowId,
        values: { "44444444-4444-4444-8444-444444444444": true },
      },
      row: watchlistChange,
    },
    path: "index.html",
  },
  play: async ({ canvasElement }) => {
    const dialog = within(
      await within(canvasElement.ownerDocument.body).findByRole("alertdialog"),
    );
    await expect(dialog.getByText("Das letzte Kino")).toBeVisible();
    await expect(dialog.getByText("Nein")).toBeVisible();
    await expect(dialog.getByText("Ja")).toBeVisible();
    await expect(dialog.queryByText(rowId)).toBeNull();
  },
};

export const Create: Story = {
  args: {
    approval: {
      ...film,
      request: {
        op: "table.create",
        resource: "films",
        values: {
          "44444444-4444-4444-8444-444444444444": "Ein Sommer in den Bergen",
          "55555555-5555-4555-8555-555555555555": ["Komödie", "Abenteuer"],
        },
      },
      row: [
        {
          name: "Titel",
          next: "Ein Sommer in den Bergen",
          type: "text",
          value: null,
        },
        {
          name: "Genre",
          next: ["Komödie", "Abenteuer"],
          type: "select",
          value: null,
        },
      ],
    },
  },
};

export const Automatic: Story = {
  args: {
    approval: {
      ...film,
      mode: "auto",
      request: { op: "table.delete", resource: "films", rowId },
      resource: { ...film.resource, access: "auto" },
      row: filmRow,
    },
  },
};
export const Profile: Story = {
  args: {
    approval: {
      ...meta.args.approval,
      mode: "profile",
      request: { op: "user.get", resource: "me" },
      resource: { access: "read", fields: ["name", "email"], type: "user" },
      target: "",
    },
  },
};
