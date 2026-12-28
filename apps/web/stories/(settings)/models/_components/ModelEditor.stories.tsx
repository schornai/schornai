import { SidebarProvider } from "@schornio/aibox-package-ui/components/sidebar";
import { expect } from "storybook/test";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ModelEditor } from "../../../../app/(settings)/models/_components/ModelEditor";
import type {
  ModelDetail,
  ModelSummary,
} from "../../../../app/(settings)/models/modelSummary";
const meta = {
  title: "Web/(settings)/models/ModelEditor",
  component: ModelEditor,
  decorators: [
    (Story) => (
      <SidebarProvider>
        <div className="w-full">
          <Story />
        </div>
      </SidebarProvider>
    ),
  ],
  args: {
    model: {
      id: "external",
      name: "Team model",
      description: "## Verwendung\nFür Gespräche und Dokumente.",
      identifier: "external:demo",
      type: "external_llm_v1",
      provider: "openai",
      modelId: "example-chat",
      baseUrl: "https://api.openai.com/v1",
    } as ModelSummary,
  },
} satisfies Meta<typeof ModelEditor>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Overview: Story = {};
export const Connection: Story = {
  play: async ({ canvas }) => {
    await canvas.findByText("1 Modelle gefunden", {}, { timeout: 5000 });
  },
  parameters: { nextjs: { navigation: { query: { view: "connection" } } } },
};
export const Settings: Story = {
  parameters: { nextjs: { navigation: { query: { view: "settings" } } } },
};
const localModel = {
  id: "local",
  name: "Qwen3",
  description: null,
  type: "ollama_llm_v1",
  identifier: "qwen3",
  ollama: {
    availability: "available",
    discovered: false,
    digest: "example-digest",
  },
} as ModelSummary;
export const Local: Story = {
  args: {
    model: { ...localModel, usage: { agents: [], indexes: [] } } as ModelDetail,
  },
};
export const DiscoveredWorkspaceAdmin: Story = {
  args: {
    model: {
      ...localModel,
      ollama: { availability: "available", discovered: true },
    },
    readOnly: true,
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryByRole("button", { name: /XRAG exportieren/ }),
    ).toBeNull();
    await expect(
      canvas.queryByRole("button", { name: /Paket hinzufügen/ }),
    ).toBeNull();
  },
};
export const WorkspaceAdmin: Story = {
  args: { model: localModel, readOnly: true },
  parameters: { nextjs: { navigation: { query: { view: "settings" } } } },
  play: async ({ canvas, canvasElement }) => {
    await expect(
      canvas.getByRole("button", { name: /XRAG exportieren/ }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: /Paket hinzufügen/ }),
    ).toBeVisible();
    await expect(
      canvasElement.querySelector('a[href*="view=settings"]'),
    ).toBeNull();
  },
};
