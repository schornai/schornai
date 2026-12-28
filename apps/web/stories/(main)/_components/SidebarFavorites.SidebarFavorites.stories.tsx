import { savedAutomation } from "../app/automation/fixtures";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { SidebarFavorites } from "../../../app/(main)/_components/SidebarFavorites";
import { folderFavorites } from "./folderFavorites";

const meta = {
  tags: ["async-component"],
  title: "Web/(main)/SidebarFavorites",
  component: SidebarFavorites,
  args: {},
  async play({ canvas }) {
    await expect(await canvas.findByRole("list")).toBeVisible();
  },
} satisfies Meta<typeof SidebarFavorites>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = { parameters: { scenario: "empty" } };

export const Transcriber: Story = {
  parameters: {
    serviceFixtures: {
      getCurrentUserConfigFavorites: {
        favorites: [
          { id: "11111111-1111-4111-8111-111111111111", type: "transcriber" },
        ],
      },
    },
  },
};

export const DocumentRepository: Story = {
  parameters: {
    serviceFixtures: {
      getCurrentUserConfigFavorites: {
        favorites: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            type: "documentRepository",
          },
        ],
      },
    },
  },
};

export const Folders: Story = {
  parameters: {
    serviceFixtures: {
      getCurrentUserConfigFavorites: { favorites: folderFavorites },
    },
  },
  async play({ canvas }) {
    const links = await canvas.findAllByRole("link", {
      name: /Angebote|Entwurf|Projektübersicht/,
    });
    await expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/app/documents/11111111-1111-4111-8111-111111111111/files/Vertrieb/Angebote",
      "/app/documents/11111111-1111-4111-8111-111111111111/files/Einkauf/Angebote",
      "/app/documents/11111111-1111-4111-8111-111111111111/files/Einkauf/Angebote/Entwurf%20%231.pdf",
      "/app/documents/11111111-1111-4111-8111-111111111111/files/Planung/index.html",
    ]);
  },
};

export const Hidden: Story = {
  parameters: {
    serviceFixtures: {
      getCurrentUserConfigFavorites: { showInSidebar: false },
    },
  },
  async play({ canvas }) {
    await expect(canvas.queryByRole("list")).not.toBeInTheDocument();
  },
};

export const Automation: Story = {
  parameters: {
    serviceFixtures: {
      getCurrentUserConfigFavorites: {
        favorites: [{ id: savedAutomation.id, type: "automation" }],
        automations: [savedAutomation],
      },
    },
  },
};
