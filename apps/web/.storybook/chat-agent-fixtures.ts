import type { ChatAgents } from "../app/(main)/agent/[agentId]/[activityId]/_components/chatAgents";
import { platformPreviewAgent } from "./platform-tool-fixtures";

const agent = {
  ...platformPreviewAgent,
  id: "expert",
  name: "Reiseplanung",
  description: "Plant Ausflüge und berechnet die Reisekosten.",
  documentation: "Plant Reisen mit öffentlichen Verkehrsmitteln.",
  icon: { type: "icon-lucide", iconName: "compass" },
  color: { type: "color-oklch-hue", oklchHue: 166 },
  roles: [
    {
      id: "role",
      prompt: "Plane eine Reise.",
      documentRepositoryMounts: [],
      toolCalculator: { active: true },
    },
  ],
  recommendedMessages: [],
} as const;

export const chatAgents: ChatAgents = {
  byId: new Map([[agent.id, agent]]),
  favorites: { version: "favorites-v2", showInSidebar: true, favorites: [] },
};
export const handoffInfo = {
  agent,
  editable: true,
  documentRepositoryMap: new Map(),
  modelMap: new Map([
    [
      agent.modelIdentifier,
      {
        id: "model",
        name: "Beispielmodell",
        type: "ollama_llm_v1",
        description: "",
        identifier: agent.modelIdentifier,
        createdAt: new Date("2026-01-15T12:00:00.000Z"),
        config: {
          contextSize: 8192,
          featureThinking: false,
          featureTools: true,
          featureVision: false,
          ollamaIdentifier: "example",
        },
      },
    ],
  ]),
  workspace: {
    id: agent.workspaceId,
    name: "Beispiel",
    description: "",
    documentation: "",
    autoJoin: false,
    createdAt: new Date("2026-01-15T12:00:00.000Z"),
    samlMappingUser: "",
    samlMappingEditor: "",
    samlMappingWorkspaceAdmin: "",
    claim: "workspace-admin",
  },
};
