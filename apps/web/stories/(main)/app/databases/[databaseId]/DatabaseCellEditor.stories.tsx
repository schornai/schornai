import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseCellEditor } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseCellEditor";
import { editor, films, reviews } from "./fixtures";
import { expect, fn, userEvent, within } from "storybook/test";
const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseCellEditor",
  component: DatabaseCellEditor,
  args: {
    ...editor,
    column: films.columns[2]!,
    value: ["Abenteuer", "Science-Fiction"],
    onClose: fn(),
  },
  parameters: {},
} satisfies Meta<typeof DatabaseCellEditor>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Multiple: Story = {};
export const Rating: Story = {
  args: { column: films.columns[3]!, value: 2 },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const half = await body.findByRole("radio", { name: "4,5 von 5 Sternen" });
    await userEvent.hover(half);
    await expect(body.getByText("4,5 von 5 Sternen")).toBeVisible();
    await userEvent.click(half);
    await userEvent.unhover(half);
    await expect(half).toBeChecked();
  },
};
export const WholeStars: Story = {
  args: { column: { ...films.columns[3]!, halfStars: false }, value: 2 },
};
export const Link: Story = {
  args: {
    column: reviews.columns[0]!,
    value: films.rows[0]!.id,
    tableId: reviews.id,
  },
};
export const UnavailableLink: Story = {
  args: { ...Link.args, value: "unavailable-row" },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(await body.findByRole("combobox")).toHaveTextContent(
      "Nicht verfügbar",
    );
  },
};
const screening = {
  tableId: reviews.id,
  rowId: reviews.rows[0]!.id,
  column: { ...reviews.columns[2]!, name: "Vorstellung", timeColumnId: "time" },
  value: "2026-03-30",
};
export const LinkedDate: Story = {
  args: { ...screening, timeValue: null },
};
export const LinkedDateWithTime: Story = {
  args: { ...screening, timeValue: "19:30" },
};
export const Attachment: Story = {
  args: {
    column: {
      id: "files",
      type: "attachment",
      name: "Filmplakate",
      multiple: true,
      imagesOnly: true,
    },
    value: [
      { name: "Plakat.png", size: 14042, path: "plakat", type: "image/png" },
    ],
  },
};
export const Error: Story = { parameters: { scenario: "error" } };
export const ResumeConflict: Story = {
  args: {
    column: films.columns[0]!,
    value: "Mondreise",
    conflict: { value: "Die Reise zum Mond" },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(await body.findByDisplayValue("Mondreise")).toBeVisible();
    await expect(body.getByText("Die Reise zum Mond")).toBeVisible();
    await expect(
      body.getByRole("button", { name: "Speichern" }),
    ).toBeDisabled();
  },
};
export const ResumeLocked: Story = {
  args: {
    column: films.columns[0]!,
    value: "Mondreise",
    recovery: "failed",
    retry: fn(),
  },
};
