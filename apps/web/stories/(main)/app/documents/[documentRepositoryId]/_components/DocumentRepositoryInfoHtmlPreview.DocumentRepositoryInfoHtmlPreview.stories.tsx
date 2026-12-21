import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DocumentRepositoryInfoHtmlPreview } from "../../../../../../app/(main)/app/documents/[documentRepositoryId]/_components/DocumentRepositoryInfoHtmlPreview";

const meta = {
  title:
    "Web/(main)/app/documents/[documentRepositoryId]/DocumentRepositoryInfoHtmlPreview",
  component: DocumentRepositoryInfoHtmlPreview,
  args: {
    htmlPreview: {
      autoOpen: true,
      startFiles: ["dashboard.html", "index.html"],
    },
    editHref: "?view=settings#html-preview",
  },
} satisfies Meta<typeof DocumentRepositoryInfoHtmlPreview>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Manual: Story = {
  args: {
    htmlPreview: { ...meta.args.htmlPreview, autoOpen: false },
    editHref: undefined,
  },
};
