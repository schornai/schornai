import { expect, within } from "storybook/test";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { openMenu } from "../../../../.storybook/interaction-helpers";
import { ModelsOverview } from "../../../../app/(settings)/models/_components/ModelsOverview";
import type { ModelSummary } from "../../../../app/(settings)/models/modelSummary";
const optionalMetadata = {
  contextSize: undefined,
  embeddingVectorSize: undefined,
  featureThinking: undefined,
  featureTools: undefined,
  featureVision: undefined,
  fileSystemIdentifier: undefined,
  provider: undefined,
  baseUrl: undefined,
  modelId: undefined,
};
const models: ModelSummary[] = [
  {
    ...optionalMetadata,
    id: "local-chat",
    name: "Qwen3 8B",
    description: "Lokales Sprachmodell für Gespräche und Werkzeuge.",
    identifier: "qwen3:8b",
    type: "ollama_llm_v1",
    ollama: { availability: "available", discovered: true },
    contextSize: 32768,
    featureThinking: true,
    featureTools: true,
    featureVision: false,
  },
  {
    ...optionalMetadata,
    id: "external-demo",
    name: "Team-Modell",
    identifier: "external:demo",
    type: "external_llm_v1",
    description: null,
    modelId: "team-chat",
    baseUrl: "https://api.example.com/v1",
    provider: "openai-compatible",
  },
  {
    ...optionalMetadata,
    id: "embedding",
    name: "nomic-embed-text:latest",
    description: null,
    identifier: "nomic-embed-text:latest",
    type: "ollama_embedding_v1",
    ollama: { availability: "unsupported", discovered: true },
    embeddingVectorSize: 768,
  },
  {
    ...optionalMetadata,
    id: "transcription",
    name: "Whisper Tiny",
    description: null,
    identifier: "whisper-tiny",
    type: "mlx_whisper_v1",
    fileSystemIdentifier: "whisper-tiny",
  },
];
const meta = {
  title: "Web/(settings)/models/ModelsOverview",
  component: ModelsOverview,
  parameters: { nextjs: { navigation: { pathname: "/models", query: {} } } },
  args: { models, ollama: { enabled: true, offline: false } },
} satisfies Meta<typeof ModelsOverview>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Cards: Story = {};
export const WorkspaceAdmin: Story = {
  args: {
    models: models.map(({ baseUrl, modelId, ...model }) => model),
    readOnly: true,
    ollama: undefined,
  },
  play: async ({ canvasElement }) => {
    await expect(
      canvasElement.querySelector('a[href="/models/local-chat"]'),
    ).toBeVisible();
    await expect(
      canvasElement.querySelector('a[href*="view=settings"]'),
    ).toBeNull();
    await expect(
      within(canvasElement).queryByRole("button", {
        name: "Ollama-Modelle aktualisieren",
      }),
    ).toBeNull();
  },
};
export const Empty: Story = { args: { models: [] } };
export const OllamaDisabled: Story = {
  args: {
    models: models.filter((model) => !model.ollama),
    ollama: { enabled: false, offline: false },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryByRole("button", { name: "Ollama-Modelle aktualisieren" }),
    ).toBeNull();
    await expect(canvas.queryByRole("alert")).toBeNull();
  },
};
export const OllamaOffline: Story = {
  args: {
    models: models.map((model) =>
      model.ollama
        ? { ...model, ollama: { ...model.ollama, availability: "offline" } }
        : model,
    ),
    ollama: { enabled: true, offline: true },
  },
};
export const OllamaOlder: Story = {
  args: {
    ollama: {
      enabled: true,
      offline: false,
      warning: { kind: "older", current: "0.15.0", bundled: "0.17.1" },
    },
  },
};
export const OllamaUnknown: Story = {
  args: {
    ollama: {
      enabled: true,
      offline: false,
      warning: { kind: "unknown", bundled: "0.17.1" },
    },
  },
};
export const Table: Story = {
  parameters: { nextjs: { navigation: { query: { view: "table" } } } },
};
export const GroupedByType: Story = {
  parameters: { nextjs: { navigation: { query: { group: "type" } } } },
};
export const GroupedByOrigin: Story = {
  parameters: {
    nextjs: { navigation: { query: { group: "origin", view: "table" } } },
  },
};
export const GroupedByProvider: Story = {
  parameters: {
    nextjs: { navigation: { query: { group: "provider", view: "table" } } },
  },
};
export const FirstLetter: Story = {
  parameters: { nextjs: { navigation: { query: { group: "first-letter" } } } },
};
export const MenuOpened: Story = {
  play: async (context) => {
    await openMenu(context);
    const body = within(context.canvasElement.ownerDocument.body);
    await expect(
      await body.findByRole("menuitem", { name: "Externes Modell hinzufügen" }),
    ).toHaveAttribute("href", "/models/new");
  },
};
