import { repeatFixtures } from "../../../../.storybook/repeat-fixtures";
import { connectionFixtures } from "../../../../.storybook/connection-fixtures";
import { expect } from "storybook/test";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { AgentEditorRole } from "../../../../app/(main)/agent/_components/AgentEditorRole";

const meta = {
  title: "Web/(main)/agent/AgentEditorRole",
  component: AgentEditorRole,
  args: {
    role: {
      documentRepositoryMounts: [
        {
          documentRepositoryIdentifier: "11111111-1111-4111-8111-111111111111",
          id: "11111111-1111-4111-8111-111111111111",
          mount: "Beispiel",
          pathRepository: "/",
          permission: "read-only",
        },
      ],
      id: "11111111-1111-4111-8111-111111111111",
      prompt: "Beantworte die Frage verständlich.",
      mcps: [
        {
          headers: {},
          id: "11111111-1111-4111-8111-111111111111",
          type: "http",
          url: "/brand/squared.png",
          name: "Beispiel",
        },
      ],
      modelIdentifierOverride: "11111111-1111-4111-8111-111111111111",
      modelThinkingOverride: "mandatory-on",
      name: "Beispiel",
      roleSelectionHint: "Beispiel",
      toolCalculator: { active: false },
      toolChatAwareness: {
        active: false,
        recommendNextMessages: false,
        updateChatLabel: false,
      },
      toolWebAccess: {
        active: false,
        webFetchAccess: "allow-all",
        webFetchAllowList: ["Beispiel"],
        webFetch: "on",
        webSearch: "on",
      },
    },
    roleIndex: 1,
  },
} satisfies Meta<typeof AgentEditorRole>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Role_modelThinkingOverride_mandatory_on: Story = { args: {} };
export const Role_modelThinkingOverride_optional_on: Story = {
  args: {
    role: {
      documentRepositoryMounts: [
        {
          documentRepositoryIdentifier: "11111111-1111-4111-8111-111111111111",
          id: "11111111-1111-4111-8111-111111111111",
          mount: "Beispiel",
          pathRepository: "/",
          permission: "read-only",
        },
      ],
      id: "11111111-1111-4111-8111-111111111111",
      prompt: "Beantworte die Frage verständlich.",
      mcps: [
        {
          headers: {},
          id: "11111111-1111-4111-8111-111111111111",
          type: "http",
          url: "/brand/squared.png",
          name: "Beispiel",
        },
      ],
      modelIdentifierOverride: "11111111-1111-4111-8111-111111111111",
      modelThinkingOverride: "optional-on",
      name: "Beispiel",
      roleSelectionHint: "Beispiel",
      toolCalculator: { active: false },
      toolChatAwareness: {
        active: false,
        recommendNextMessages: false,
        updateChatLabel: false,
      },
      toolWebAccess: {
        active: false,
        webFetchAccess: "allow-all",
        webFetchAllowList: ["Beispiel"],
        webFetch: "on",
        webSearch: "on",
      },
    },
  },
};
export const Role_modelThinkingOverride_mandatory_off: Story = {
  args: {
    role: {
      documentRepositoryMounts: [
        {
          documentRepositoryIdentifier: "11111111-1111-4111-8111-111111111111",
          id: "11111111-1111-4111-8111-111111111111",
          mount: "Beispiel",
          pathRepository: "/",
          permission: "read-only",
        },
      ],
      id: "11111111-1111-4111-8111-111111111111",
      prompt: "Beantworte die Frage verständlich.",
      mcps: [
        {
          headers: {},
          id: "11111111-1111-4111-8111-111111111111",
          type: "http",
          url: "/brand/squared.png",
          name: "Beispiel",
        },
      ],
      modelIdentifierOverride: "11111111-1111-4111-8111-111111111111",
      modelThinkingOverride: "mandatory-off",
      name: "Beispiel",
      roleSelectionHint: "Beispiel",
      toolCalculator: { active: false },
      toolChatAwareness: {
        active: false,
        recommendNextMessages: false,
        updateChatLabel: false,
      },
      toolWebAccess: {
        active: false,
        webFetchAccess: "allow-all",
        webFetchAllowList: ["Beispiel"],
        webFetch: "on",
        webSearch: "on",
      },
    },
  },
};
export const Role_modelThinkingOverride_optional_off: Story = {
  args: {
    role: {
      documentRepositoryMounts: [
        {
          documentRepositoryIdentifier: "11111111-1111-4111-8111-111111111111",
          id: "11111111-1111-4111-8111-111111111111",
          mount: "Beispiel",
          pathRepository: "/",
          permission: "read-only",
        },
      ],
      id: "11111111-1111-4111-8111-111111111111",
      prompt: "Beantworte die Frage verständlich.",
      mcps: [
        {
          headers: {},
          id: "11111111-1111-4111-8111-111111111111",
          type: "http",
          url: "/brand/squared.png",
          name: "Beispiel",
        },
      ],
      modelIdentifierOverride: "11111111-1111-4111-8111-111111111111",
      modelThinkingOverride: "optional-off",
      name: "Beispiel",
      roleSelectionHint: "Beispiel",
      toolCalculator: { active: false },
      toolChatAwareness: {
        active: false,
        recommendNextMessages: false,
        updateChatLabel: false,
      },
      toolWebAccess: {
        active: false,
        webFetchAccess: "allow-all",
        webFetchAllowList: ["Beispiel"],
        webFetch: "on",
        webSearch: "on",
      },
    },
  },
};
export const Empty: Story = { parameters: { scenario: "empty" } };
export const Pending: Story = { parameters: { scenario: "pending" } };
export const Error: Story = { parameters: { scenario: "error" } };
export const Success: Story = { parameters: { scenario: "success" } };
export const RoleDocumentRepositoryMountsEmpty: Story = {
  args: { role: { ...meta.args["role"], documentRepositoryMounts: [] } },
};
export const RoleDocumentRepositoryMountsMultiple: Story = {
  args: {
    role: {
      ...meta.args["role"],
      documentRepositoryMounts: repeatFixtures(
        meta.args["role"]["documentRepositoryMounts"],
      ),
    },
  },
};
export const RoleMcpsEmpty: Story = {
  args: { role: { ...meta.args["role"], mcps: [] } },
};
export const RoleMcpsMultiple: Story = {
  args: {
    role: {
      ...meta.args["role"],
      mcps: repeatFixtures(meta.args["role"]["mcps"]),
    },
  },
};
export const RoleToolWebAccessWebFetchAllowListEmpty: Story = {
  args: {
    role: {
      ...meta.args["role"],
      toolWebAccess: {
        ...meta.args["role"]["toolWebAccess"],
        webFetchAllowList: [],
      },
    },
  },
};
export const RoleToolWebAccessWebFetchAllowListMultiple: Story = {
  args: {
    role: {
      ...meta.args["role"],
      toolWebAccess: {
        ...meta.args["role"]["toolWebAccess"],
        webFetchAllowList: repeatFixtures(
          meta.args["role"]["toolWebAccess"]["webFetchAllowList"],
        ),
      },
    },
  },
};

export const PlatformAccess: Story = {
  args: {
    role: {
      ...meta.args.role,
      toolPlatformAccess: { active: true, level: "editor" },
    },
  },
  parameters: {
    nextjs: {
      navigation: {
        query: { "role-11111111-1111-4111-8111-111111111111": "tool-platform" },
      },
    },
  },
};

const asana = {
  ...connectionFixtures[0]!,
  name: "Asana Demo",
  issuer: "https://app.asana.com",
};

export const AsanaMCP: Story = {
  args: {
    role: {
      ...meta.args.role,
      documentRepositoryMounts: [],
      mcps: [
        {
          ...meta.args.role.mcps[0]!,
          name: "Asana",
          url: "https://mcp.asana.com/v2/mcp",
          oauthConnectionId: asana.id,
        },
      ],
    },
  },
  parameters: {
    contextFixtures: {
      useAgentEditor: {
        relations: {
          connections: [asana],
          documentRepositories: [],
          models: [],
        },
      },
    },
    nextjs: {
      navigation: { query: { [`role-${meta.args.role.id}`]: "mcps" } },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("combobox", { name: "OAuth-App" }),
    ).toHaveTextContent("Asana Demo (OAuth)");
  },
};
