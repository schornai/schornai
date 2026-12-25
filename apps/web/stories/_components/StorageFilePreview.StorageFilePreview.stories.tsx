import { expect, waitFor, within } from "storybook/test";
import { fileVersions, historyStorage } from "./storageHistoryFixtures";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { StorageFilePreview } from "../../app/_components/StorageFilePreview";
import { FILE_READING_WIDTH_KEY } from "../../app/_components/useFileViewPreferences";

const meta = {
  title: "Web/StorageFilePreview",
  component: StorageFilePreview,
  beforeEach: () => {
    const resetWidth = () =>
      window.localStorage.removeItem(FILE_READING_WIDTH_KEY);
    resetWidth();
    return resetWidth;
  },
  args: {
    fileContent: {
      type: "markdown",
      current: "Beispiel",
    },
    fileObject: {
      type: "text",
      name: "Beispiel",
      path: "/beispiel.txt",
      createdAtISO: "2026-01-15T12:00:00.000Z",
      file: true,
      readableContent: "text",
      size: 1,
      updatedAtISO: "2026-01-15T12:00:00.000Z",
    },
    storage: {
      type: "activity",
      activityId: "11111111-1111-4111-8111-111111111111",
      agentId: "11111111-1111-4111-8111-111111111111",
    },
  },
} satisfies Meta<typeof StorageFilePreview>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const FileContent_markdown_markdown: Story = { args: {} };
export const FileContent_transcript_transcript: Story = {
  args: {
    fileContent: {
      type: "transcript",
      segments: [
        {
          noSpeechProbability: 1,
          timeEnd: 1,
          timeStart: 1,
          words: [
            {
              probability: 1,
              timeEnd: 1,
              timeStart: 1,
              word: "Beispiel",
              wordOverride: "11111111-1111-4111-8111-111111111111",
            },
          ],
          reviewed: false,
          segmentOverride: "11111111-1111-4111-8111-111111111111",
        },
      ],
    },
  },
};
export const Storage_activity_activity: Story = { args: {} };
export const Storage_activity_transcription_activity_transcription: Story = {
  args: {
    storage: {
      type: "activity-transcription",
      activityId: "11111111-1111-4111-8111-111111111111",
      transcriberId: "11111111-1111-4111-8111-111111111111",
    },
  },
};
export const Storage_documentRepository_documentRepository: Story = {
  args: {
    storage: {
      type: "documentRepository",
      documentRepositoryId: "11111111-1111-4111-8111-111111111111",
      workspaceId: "11111111-1111-4111-8111-111111111111",
    },
  },
};

export const Document: Story = {
  args: {
    detailView: true,
    fileObject: {
      ...meta.args.fileObject,
      name: "Bericht.pdf",
      path: "Bericht.pdf",
      type: "application/pdf",
    },
    fileContent: {
      type: "markdown",
      current:
        "# Filmbericht\n\n## Auswahl\n\n- Nachtzug nach Wien\n- Das letzte Kino",
    },
  },
};
export const Image: Story = {
  args: {
    detailView: true,
    fileObject: {
      ...meta.args.fileObject,
      name: "Kino.svg",
      path: "Kino.svg",
      type: "image/svg+xml",
    },
    storage: { type: "activity", agentId: "agent", activityId: "chat" },
    fileContent: { type: "markdown", current: "Kino" },
  },
};

const textFile = {
  canWrite: true,
  detailView: true,
  source: "Beispiel",
  storage: historyStorage,
  fileObject: {
    ...meta.args.fileObject,
    name: "Notizen.txt",
    path: "Filme/Notizen.txt",
  },
};
export const ReadingWidth: Story = {
  args: {
    ...textFile,
    fileObject: {
      ...textFile.fileObject,
      name: "Filmabend.md",
      path: "Filme/Filmabend.md",
    },
    source:
      "# Filmabend\n\n## Nachtzug nach Wien\n\nKurz vor Mitternacht trifft eine junge Pianistin im Speisewagen auf einen alten Bekannten. Als der Zug am nächsten Morgen in Wien ankommt, fehlt von ihm jede Spur.\n\n- Beginn um 20 Uhr\n- Dauer 94 Minuten",
  },
  play: async ({ canvasElement, userEvent }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: /Lesebreite|Reading width/ }),
    );
    await expect(
      canvas.getByRole("button", { name: /Volle Breite|Full width/ }),
    ).toBeVisible();
    const heading = canvas.getByRole("heading", { name: "Filmabend" });
    const sheet = heading.closest('[data-slot="text-page"]')!;
    const page = sheet.getBoundingClientRect();
    const area = sheet.parentElement!.getBoundingClientRect();
    await expect(page.width).toBeLessThan(area.width);
    await expect(page.left - area.left).toBeCloseTo(area.right - page.right, 0);
    await expect(
      heading.getBoundingClientRect().left - page.left,
    ).toBeGreaterThan(40);
    await expect(getComputedStyle(sheet).backgroundColor).not.toBe(
      getComputedStyle(sheet.parentElement!).backgroundColor,
    );
  },
};
const waitForEditor: Story["play"] = async ({ canvasElement }) => {
  await waitFor(
    () =>
      expect(
        canvasElement.querySelector(".monaco-editor .view-line"),
      ).toBeVisible(),
    { timeout: 10000 },
  );
};
export const SourceReadingWidth: Story = {
  tags: ["async-component"],
  args: ReadingWidth.args,
  play: async (context) => {
    const canvas = within(context.canvasElement);
    await context.userEvent.click(
      canvas.getByRole("tab", { name: /Quelltext|Source/ }),
    );
    await waitForEditor(context);
    await context.userEvent.click(
      canvas.getByRole("button", { name: /Lesebreite|Reading width/ }),
    );
    await waitFor(() => {
      const sheet = context.canvasElement.querySelector(
        '[data-slot="text-page"]',
      )!;
      const editor = sheet.querySelector(".monaco-editor")!;
      expect(editor.clientWidth).toBeLessThan(sheet.clientWidth);
      expect(getComputedStyle(editor).backgroundColor).toBe(
        getComputedStyle(sheet).backgroundColor,
      );
    });
  },
};
export const Pending: Story = {
  args: textFile,
  parameters: { scenario: "pending" },
  play: waitForEditor,
};
export const SaveError: Story = {
  args: textFile,
  parameters: { scenario: "error" },
  play: waitForEditor,
};
export const History: Story = {
  args: {
    ...textFile,
    fileObject: { ...meta.args.fileObject, path: fileVersions[0]!.path },
  },
  parameters: { serviceFixtures: { actionResult: { entries: fileVersions } } },
  play: async ({ canvasElement, userEvent }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("tab", { name: /Versionsverlauf|Version history/ }),
    );
    await expect(await canvas.findByText("Anna König")).toBeVisible();
  },
};
