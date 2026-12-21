import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { StorageBreadcrumbs } from "../../app/_components/StorageBreadcrumbs";
import { expect, within } from "storybook/test";

const meta = {
  title: "Web/StorageBreadcrumbs",
  component: StorageBreadcrumbs,
  args: { basePathApp: "/files", path: "/beispiel.txt" },
} satisfies Meta<typeof StorageBreadcrumbs>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const FilesOnly: Story = {
  args: { filesOnly: true, path: "Filme/index.html" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("link", { name: "Filme" })).toHaveAttribute(
      "href",
      "/files/Filme?preview=off",
    );
    await expect(
      canvas.getByRole("link", { name: "index.html" }),
    ).toHaveAttribute("href", "/files/Filme/index.html");
  },
};
