import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseInfo } from "../../../../app/(main)/app/databases/_components/DatabaseInfo";
import { database, workspace, favorites } from "./fixtures";

const meta = {
  title: "Web/(main)/app/databases/DatabaseInfo",
  component: DatabaseInfo,
  args: { database, workspace, favorites },
} satisfies Meta<typeof DatabaseInfo>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
