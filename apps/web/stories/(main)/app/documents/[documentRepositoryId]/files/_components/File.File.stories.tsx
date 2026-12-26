import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { File } from "../../../../../../../app/(main)/app/documents/[documentRepositoryId]/files/_components/File";
import {
  htmlFile,
  htmlPreviewResult,
  htmlSource,
} from "../../../../../../../.storybook/storage-html-preview-fixtures";
import { expect, waitFor, within, userEvent } from "storybook/test";

const meta = {
  tags: ["async-component"],
  title: "Web/(main)/app/documents/[documentRepositoryId]/files/File",
  component: File,
  play: async ({ canvasElement }) => {
    await waitFor(
      () =>
        expect(
          canvasElement.querySelector(".monaco-editor .view-line"),
        ).toBeVisible(),
      { timeout: 10000 },
    );
  },
  args: {
    file: {
      type: "text",
      name: "Beispiel",
      path: "/beispiel.txt",
      createdAtISO: "2026-01-15T12:00:00.000Z",
      file: true,
      readableContent: "text",
      size: 1,
      updatedAtISO: "2026-01-15T12:00:00.000Z",
    },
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
} satisfies Meta<typeof File>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Html: Story = {
  args: { file: htmlFile },
  parameters: {
    serviceFixtures: {
      getDocumentBlob: htmlSource,
      actionResult: htmlPreviewResult,
    },
  },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(canvasElement.querySelector("iframe")).toBeVisible(),
    );
  },
};
export const HtmlFileFavorite: Story = {
  args: {
    ...Html.args,
    repository: {
      ...meta.args.repository,
      htmlPreview: { autoOpen: true, startFiles: ["index.html"] },
    },
  },
  parameters: Html.parameters,
  play: async (context) => {
    await Html.play?.(context);
    await userEvent.click(
      context.canvas.getByRole("button", { name: /^(Optionen|Options)$/ }),
    );
    const body = within(context.canvasElement.ownerDocument.body);
    await expect(
      await body.findByRole("menuitem", {
        name: /Datei als Favorit speichern|Add file to favorites/,
      }),
    ).toBeVisible();
    expect(
      body.queryByRole("menuitem", {
        name: /Ordner .*Favorit|folder .*favorites/i,
      }),
    ).toBeNull();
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

export const Source: Story = {
  ...Html,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      await canvas.findByRole("tab", { name: /Quelltext|Source/ }),
    );
    await waitFor(
      () =>
        expect(
          canvasElement.querySelector(".monaco-editor .view-line"),
        ).toBeVisible(),
      { timeout: 10000 },
    );
  },
};
export const Markdown: Story = {
  args: { file: htmlFile },
  parameters: {
    serviceFixtures: {
      getDocumentBlob: htmlSource,
      getDocumentContent: {
        type: "markdown",
        current:
          "# Filmstatistik\n\n## Übersicht\n\n- 12 Filme\n- 5 auf der Watchlist",
      },
      actionResult: htmlPreviewResult,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      await canvas.findByRole("tab", { name: /^(Text für KI|Text for AI)$/ }),
    );
    await expect(canvas.getByText(/# Filmstatistik/)).toBeVisible();
  },
};
