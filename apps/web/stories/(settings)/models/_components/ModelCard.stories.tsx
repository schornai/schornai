import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ModelCard } from "../../../../app/(settings)/models/_components/ModelCard";
import type { ModelSummary } from "../../../../app/(settings)/models/modelSummary";
import { expect } from "storybook/test";
const meta = {
  title: "Web/(settings)/models/ModelCard",
  component: ModelCard,
  args: {
    model: {
      id: "local",
      name: "Qwen3 8B",
      description: null,
      identifier: "qwen3:8b",
      ollama: { availability: "available", discovered: true },
      type: "ollama_llm_v1",
    } as ModelSummary,
  },
} satisfies Meta<typeof ModelCard>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Local: Story = {
  play: async ({ canvas }) => {
    const foreground = getComputedStyle(canvas.getByRole("heading")).color;
    const status = getComputedStyle(canvas.getByText("Verfügbar"));
    await expect(status.color).toBe(foreground);
    await expect(status.borderTopColor).toBe(foreground);
  },
};
export const RegistryName: Story = {
  args: {
    model: {
      ...meta.args.model,
      name: "local_registry.schorn.ai/library/gemma4:31b-mlx",
      identifier: "local_registry.schorn.ai/library/gemma4:31b-mlx",
    },
  },
};
export const External: Story = {
  args: {
    model: {
      id: "external",
      name: "Team model",
      description: null,
      identifier: "external:demo",
      modelId: "example-chat",
      provider: "openai",
      type: "external_llm_v1",
    } as ModelSummary,
  },
};
