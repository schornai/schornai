import type { StartPageSettings } from "@schornio/aibox-package-database/config/startPage";

export const startPageSettings = {
  agents: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      name: "Assistent",
      workspaceName: "Allgemein",
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      name: "Assistent",
      workspaceName: "Vertrieb",
    },
    {
      id: "33333333-3333-4333-8333-333333333333",
      name: "Recherche",
      workspaceName: "Redaktion",
    },
  ],
  system: {
    agentId: "11111111-1111-4111-8111-111111111111",
    allowUserOverride: true,
  },
  personal: { mode: "system", agentId: null },
} satisfies StartPageSettings;
