import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Folder } from "../../../../../../../app/(main)/app/documents/[documentRepositoryId]/files/_components/Folder";
import { HtmlPreviewRedirect } from "../../../../../../../app/(main)/app/documents/[documentRepositoryId]/files/_components/HtmlPreviewRedirect";
import { getRouter } from "@storybook/nextjs-vite/navigation.mock";
import { expect, within } from "storybook/test";
import {
  htmlFile,
  htmlStorage,
} from "../../../../../../../.storybook/storage-html-preview-fixtures";

const meta = {
  tags: ["async-component"],
  title: "Web/(main)/app/documents/[documentRepositoryId]/files/Folder",
  component: Folder,
  args: {
    path: "/beispiel.txt",
    repository: {
      type: "database-v2",
      description: "Eine Beschreibung für Storybook.",
      id: "11111111-1111-4111-8111-111111111111",
      name: "Beispiel",
      workspaceId: "11111111-1111-4111-8111-111111111111",
      identifier: "11111111-1111-4111-8111-111111111111",
      color: { type: "color-oklch-hue", oklchHue: 284 },
      icon: { type: "icon-lucide", iconName: "bot" },
      index: {
        embedding: {
          active: false,
          modelIdentifier: "example-model",
          modelVectorSize: 384,
        },
        keyword: { active: false },
      },
      transcriberIdentifier: "11111111-1111-4111-8111-111111111111",
    },
  },
} satisfies Meta<typeof Folder>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const HtmlFiles: Story = {
  args: {
    path: "Filme",
    filesOnly: true,
    repository: {
      ...meta.args.repository,
      htmlPreview: { autoOpen: true, startFiles: ["index.html"] },
    },
  },
  parameters: {
    nextjs: { navigation: { query: { preview: "off" } } },
    serviceFixtures: { list: [htmlFile] },
    contextFixtures: {
      useFileUpload: { uploads: [], progress: 0 },
      useStorageView: {
        basePathStorage: "Filme",
        basePathApp: `/app/documents/${htmlStorage.documentRepositoryId}/files`,
        storage: htmlStorage,
        group: "no-group",
        itemGroups: [["no-group", [htmlFile]]],
      },
    },
  },
  // The router can reactivate the previous redirect while loading the list.
  decorators: [
    (Story) => (
      <>
        <HtmlPreviewRedirect
          fileHref={`/app/documents/${htmlStorage.documentRepositoryId}/files/Filme/index.html`}
        />
        <Story />
      </>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole("button", { name: /Vorschau|Preview/i }),
    ).toHaveAttribute(
      "href",
      `/app/documents/${htmlStorage.documentRepositoryId}/files/Filme/index.html`,
    );
    await expect(
      canvas.getByRole("link", { name: /index.html/ }),
    ).toBeVisible();
    await expect(canvasElement.querySelector("iframe")).toBeNull();
    await expect(getRouter().replace).not.toHaveBeenCalled();
  },
};
export const Repository_color_color_oklch_hue_color_oklch_hue: Story = {
  args: {},
};
export const Repository_color_color_rgb_color_rgb: Story = {
  args: {
    repository: {
      type: "database-v2",
      description: "Eine Beschreibung für Storybook.",
      id: "11111111-1111-4111-8111-111111111111",
      name: "Beispiel",
      workspaceId: "11111111-1111-4111-8111-111111111111",
      identifier: "11111111-1111-4111-8111-111111111111",
      color: {
        type: "color-rgb",
        blue: 200,
        green: 80,
        red: 100,
        opacity: 0.6,
      },
      icon: { type: "icon-lucide", iconName: "bot" },
      index: {
        embedding: {
          active: false,
          modelIdentifier: "example-model",
          modelVectorSize: 384,
        },
        keyword: { active: false },
      },
      transcriberIdentifier: "11111111-1111-4111-8111-111111111111",
    },
  },
};
export const Repository_icon_icon_lucide_icon_lucide: Story = { args: {} };

export const Empty: Story = { parameters: { scenario: "empty" } };
