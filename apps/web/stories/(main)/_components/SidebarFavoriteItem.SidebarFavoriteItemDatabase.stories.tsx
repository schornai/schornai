import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { SidebarMenu } from "@schornio/aibox-package-ui/components/sidebar";
import { expect, userEvent, within } from "storybook/test";
import { SidebarFavoriteItemDatabase } from "../../../app/(main)/_components/SidebarFavoriteItem";
import { database, workspace, favorites } from "../app/databases/fixtures";
const meta = {
  title: "Web/(main)/SidebarFavoriteItemDatabase",
  component: SidebarFavoriteItemDatabase,
  args: { database, workspace, favorites },
} satisfies Meta<typeof SidebarFavoriteItemDatabase>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};

export const Actions: Story = {
  render: (args) => (
    <SidebarMenu className="max-w-56">
      <SidebarFavoriteItemDatabase {...args} />
    </SidebarMenu>
  ),
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Filmtagebuch/ }));
    const menu = await within(canvasElement.ownerDocument.body).findByRole(
      "menu",
    );
    const items = within(menu).getAllByRole("menuitem");
    await expect(items).toHaveLength(3);
    for (const item of items) {
      await expect(item.scrollWidth).toBeLessThanOrEqual(item.clientWidth);
    }
  },
};
