import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseCard } from "../../../../app/(main)/app/databases/_components/DatabaseCard";
import { database, workspace, favorites } from "./fixtures";

const meta = {
  title: "Web/(main)/app/databases/DatabaseCard",
  component: DatabaseCard,
  args: { database, workspace, favorites },
} satisfies Meta<typeof DatabaseCard>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Preview: Story = { args: { preview: true } };
