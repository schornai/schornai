import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { DashboardStartPage } from "../../../app/(main)/_components/DashboardStartPage";

const meta = {
  tags: ["async-component"],
  title: "Web/(main)/DashboardStartPage",
  component: DashboardStartPage,
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("button", { name: "Standardagent wählen" }),
    ).toHaveAttribute("href", "/me/start-page");
  },
} satisfies Meta<typeof DashboardStartPage>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
