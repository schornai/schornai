import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";
import { DocumentRepositoryEditorSettingsHtmlPreview } from "../../../../../../app/(main)/app/documents/[documentRepositoryId]/_components/DocumentRepositoryEditorSettingsHtmlPreview";

const meta = {
  title:
    "Web/(main)/app/documents/[documentRepositoryId]/DocumentRepositoryEditorSettingsHtmlPreview",
  component: DocumentRepositoryEditorSettingsHtmlPreview,
} satisfies Meta<typeof DocumentRepositoryEditorSettingsHtmlPreview>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Enabled: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole("switch");
    const names = canvas.getByRole("textbox");
    await expect(toggle).not.toBeChecked();
    await expect(names).toHaveValue("index.html\nindex.htm");
    await userEvent.click(toggle);
    await userEvent.clear(names);
    await userEvent.type(names, "dashboard.html{enter}index.html");
    await expect(toggle).toBeChecked();
    await expect(names).toHaveValue("dashboard.html\nindex.html");
    await expect(names).toHaveAttribute("aria-invalid", "false");
  },
};
export const Invalid: Story = {
  parameters: {
    contextFixtures: {
      useDocumentRepositoryEditor: {
        documentRepository: {
          htmlPreview: { autoOpen: true, startFiles: ["../index.html"] },
        },
      },
    },
  },
};
