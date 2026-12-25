import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseChoice } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseChoice";
import { journal, films } from "./fixtures";
import { fn } from "storybook/test";
const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseChoice",
  component: DatabaseChoice,
  args: {
    label: "Zieltabelle",
    value: films.id,
    options: journal.tables.map(({ id, name }) => ({ value: id, label: name })),
    onChange: fn(),
  },
  parameters: {},
} satisfies Meta<typeof DatabaseChoice>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
