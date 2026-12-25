import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { StorageHtmlSdkLog } from "../../app/_components/StorageHtmlSdkLog";
import { watchlistChange } from "../../.storybook/storage-html-preview-fixtures";

const table = { database: "Filmabend", name: "Vorschläge" };
const update = {
  details: { access: "ask" },
  durationMs: 704,
  id: "5",
  operation: "table.update",
  requestId: "f34ad213-bada-48f0-aa3e-5667d0472280",
  resource: "films",
  status: "success" as const,
  table: { ...table, columns: ["Watchlist"], row: watchlistChange },
  time: "14:28:09",
};
const meta = {
  args: {
    entries: [
      update,
      {
        details: { access: "ask", count: 7, limit: 100, offset: 0 },
        durationMs: 84,
        id: "4",
        operation: "table.list",
        requestId: "f34ad213-bada-48f0-aa3e-5667d0472281",
        resource: "films",
        status: "success" as const,
        table: {
          ...table,
          columns: ["Titel", "Jahr", "Genre", "Watchlist", "Regie"],
        },
        time: "14:28:01",
      },
      {
        id: "3",
        operation: "table.subscribe",
        requestId: "f34ad213-bada-48f0-aa3e-5667d0472282",
        resource: "films",
        status: "changed",
        table,
        time: "14:28:00",
      },
      {
        details: {
          access: "ask",
          folder: "Plakate",
          path: "Klassiker/Metropolis.jpg",
        },
        durationMs: 150,
        error: "DENIED",
        id: "2",
        operation: "files.delete",
        requestId: "f34ad213-bada-48f0-aa3e-5667d0472283",
        resource: "posters",
        status: "denied",
        target: "Klassiker/Metropolis.jpg",
        time: "14:27:59",
      },
      {
        id: "1",
        operation: "table.subscribe",
        requestId: "f34ad213-bada-48f0-aa3e-5667d0472282",
        resource: "films",
        status: "subscribed",
        table,
        time: "14:26:49",
      },
    ],
  },
  component: StorageHtmlSdkLog,
  title: "Web/StorageHtmlSdkLog",
} satisfies Meta<typeof StorageHtmlSdkLog>;
export default meta;
type Story = StoryObj<typeof meta>;

const openLog: Story["play"] = async ({ canvasElement, userEvent }) => {
  await userEvent.click(
    within(canvasElement).getByRole("button", { name: /SDK/ }),
  );
  await expect(
    await within(canvasElement.ownerDocument.body).findByRole("dialog", {
      name: /SDK/,
    }),
  ).toBeVisible();
};

export const Default: Story = {
  play: async (context) => {
    await openLog(context);
    const body = within(context.canvasElement.ownerDocument.body);
    const entries = body.getAllByRole("listitem");
    await expect(entries).toHaveLength(5);
    await expect(entries[0]).toHaveTextContent("Filmabend / Vorschläge");
    await expect(entries[0]).toHaveTextContent("Watchlist");
    await expect(entries[3]).toHaveTextContent("Klassiker/Metropolis.jpg");
    await expect(entries.at(-1)).toHaveTextContent("table.subscribe");
    await expect(body.queryByText("Das letzte Kino")).toBeNull();
  },
};

export const Details: Story = {
  play: async (context) => {
    await openLog(context);
    const body = within(context.canvasElement.ownerDocument.body);
    const trigger = body.getByRole("button", { name: /table\.update/ });
    await context.userEvent.click(trigger);
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(await body.findByText("Das letzte Kino")).toBeVisible();
    await expect(
      body.getByText(/Gespeicherte Änderung|Saved change/),
    ).toBeVisible();
    await expect(body.queryByText(update.requestId)).toBeNull();
  },
};

export const Columns: Story = {
  play: async (context) => {
    await openLog(context);
    const body = within(context.canvasElement.ownerDocument.body);
    await context.userEvent.click(
      body.getByRole("button", { name: /table\.list/ }),
    );
    await expect(await body.findByText("84 ms")).toBeVisible();
    await expect(
      body.getByText("Titel, Jahr, Genre, Watchlist, Regie"),
    ).toBeVisible();
  },
};

export const Empty: Story = {
  args: { entries: [] },
  play: async (context) => {
    await openLog(context);
    const body = within(context.canvasElement.ownerDocument.body);
    await expect(body.getByText(/Noch keine SDK|No SDK/)).toBeVisible();
  },
};
