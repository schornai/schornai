import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { WorkspaceList } from "../../../../app/(main)/workspace/_components/WorkspaceList";
import { WorkspaceListProvider } from "../../../../app/(main)/workspace/_components/WorkspaceListProvider";

const meta = {
  title: "Web/(main)/workspace/WorkspaceList",
  component: WorkspaceList,
  args: {
    favorites: { version: "favorites-v2", showInSidebar: false, favorites: [] },
  },
  decorators: [
    (Story) => (
      <WorkspaceListProvider
        id="/workspace"
        userPreferences={{ view: "cards", group: "first-letter" }}
        workspaces={[
          {
            id: "demo-workspace",
            name: "Dokumentation",
            description: "Anleitungen für das Team",
            createdAt: new Date("2026-01-15T12:00:00Z"),
            autoJoin: false,
            claim: "user",
            favorite: false,
          },
        ]}
      >
        <div className="mx-auto w-[393px] max-w-full">
          <Story />
        </div>
      </WorkspaceListProvider>
    ),
  ],
} satisfies Meta<typeof WorkspaceList>;
export default meta;
type Story = StoryObj<typeof meta>;

export const MobileGrouped: Story = {};
