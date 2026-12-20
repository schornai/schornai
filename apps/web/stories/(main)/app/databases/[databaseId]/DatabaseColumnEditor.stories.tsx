import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseColumnEditor } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseColumnEditor";
import { journal, films, reviews } from "./fixtures";
import { fn } from "storybook/test";
const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseColumnEditor",
  component: DatabaseColumnEditor,
  args: { database: journal, table: films, onRemove: fn(), onClose: fn() },
  parameters: {},
} satisfies Meta<typeof DatabaseColumnEditor>;
export default meta;
type Story = StoryObj<typeof meta>;
export const NewColumn: Story = {};
export const Currency: Story = {
  args: { table: reviews, column: reviews.columns[3]! },
};
export const Selection: Story = { args: { column: films.columns[2]! } };
export const Attachment: Story = {
  args: {
    column: {
      id: "file",
      type: "attachment",
      name: "Plakate",
      multiple: true,
      imagesOnly: true,
    },
  },
};
