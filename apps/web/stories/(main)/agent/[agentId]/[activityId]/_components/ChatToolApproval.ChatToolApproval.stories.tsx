import { expect, within } from "storybook/test";
import {
  databaseCatalog,
  databaseRowInput,
} from "../../../../../../.storybook/agent-database-fixtures";
import {
  platformPreviewAgent,
  platformPreviewRepository,
} from "../../../../../../.storybook/platform-tool-fixtures";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ChatToolApproval } from "../../../../../../app/(main)/agent/[agentId]/[activityId]/_components/ChatToolApproval";

const meta = {
  title: "Web/(main)/agent/[agentId]/[activityId]/ChatToolApproval",
  component: ChatToolApproval,
  args: {
    agentColor: { type: "color-oklch-hue", oklchHue: 284 },
    request: {
      approvalId: "11111111-1111-4111-8111-111111111111",
      toolName: "Beispiel",
      input: {},
    },
  },
} satisfies Meta<typeof ChatToolApproval>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const AgentColor_color_oklch_hue_color_oklch_hue: Story = { args: {} };
export const AgentColor_color_rgb_color_rgb: Story = {
  args: {
    agentColor: {
      type: "color-rgb",
      blue: 200,
      green: 80,
      red: 100,
      opacity: 0.6,
    },
  },
};
export const AgentColor_missing: Story = { args: { agentColor: undefined } };
export const Empty: Story = { parameters: { scenario: "empty" } };
export const Pending: Story = { parameters: { scenario: "pending" } };
export const Error: Story = { parameters: { scenario: "error" } };
export const Success: Story = { parameters: { scenario: "success" } };
export const ChatIdle: Story = {
  parameters: {
    contextFixtures: { useChatStatus: "idle", useCanSendMessage: true },
  },
};
export const ChatQueued: Story = {
  parameters: {
    contextFixtures: { useChatStatus: "queued", useCanSendMessage: false },
  },
};
export const ChatGenerating: Story = {
  parameters: {
    contextFixtures: { useChatStatus: "generating", useCanSendMessage: false },
  },
};
export const ChatError: Story = {
  parameters: {
    contextFixtures: { useChatStatus: "error", useCanSendMessage: true },
  },
};
export const MessageQueued: Story = {
  parameters: {
    contextFixtures: {
      useChatComposeMessage: {
        selectedCurrentMessage: {
          id: "message-1",
          state: "queued",
          content: { type: "text", text: "Beispielnachricht", thinking: false },
        },
        messageBatch: [
          {
            id: "message-1",
            state: "queued",
            content: {
              type: "text",
              text: "Beispielnachricht",
              thinking: false,
            },
          },
        ],
      },
    },
  },
};
export const MessagePaused: Story = {
  parameters: {
    contextFixtures: {
      useChatComposeMessage: {
        selectedCurrentMessage: {
          id: "message-1",
          state: "paused",
          content: { type: "text", text: "Beispielnachricht", thinking: false },
        },
        messageBatch: [
          {
            id: "message-1",
            state: "paused",
            content: {
              type: "text",
              text: "Beispielnachricht",
              thinking: false,
            },
          },
        ],
      },
    },
  },
};
export const MessageSubmitted: Story = {
  parameters: {
    contextFixtures: {
      useChatComposeMessage: {
        selectedCurrentMessage: {
          id: "message-1",
          state: "submitted",
          content: { type: "text", text: "Beispielnachricht", thinking: false },
        },
        messageBatch: [
          {
            id: "message-1",
            state: "submitted",
            content: {
              type: "text",
              text: "Beispielnachricht",
              thinking: false,
            },
          },
        ],
      },
    },
  },
};
export const MessageClaimed: Story = {
  parameters: {
    contextFixtures: {
      useChatComposeMessage: {
        selectedCurrentMessage: {
          id: "message-1",
          state: "claimed",
          content: { type: "text", text: "Beispielnachricht", thinking: false },
        },
        messageBatch: [
          {
            id: "message-1",
            state: "claimed",
            content: {
              type: "text",
              text: "Beispielnachricht",
              thinking: false,
            },
          },
        ],
      },
    },
  },
};
export const MessageFinished: Story = {
  parameters: {
    contextFixtures: {
      useChatComposeMessage: {
        selectedCurrentMessage: {
          id: "message-1",
          state: "finished",
          content: { type: "text", text: "Beispielnachricht", thinking: false },
        },
        messageBatch: [
          {
            id: "message-1",
            state: "finished",
            content: {
              type: "text",
              text: "Beispielnachricht",
              thinking: false,
            },
          },
        ],
      },
    },
  },
};
export const NoSelectedMessage: Story = {
  parameters: {
    contextFixtures: {
      useChatComposeMessage: {
        selectedCurrentMessage: undefined,
        messageBatch: [],
      },
    },
  },
};
export const Thinking: Story = {
  parameters: {
    contextFixtures: {
      useChatComposeMessage: {
        defaultThinking: true,
        selectedCurrentMessage: {
          id: "message-1",
          state: "queued",
          content: { type: "text", text: "Beispielnachricht", thinking: true },
        },
      },
    },
  },
};
export const SubmittedApproval: Story = {
  parameters: {
    contextFixtures: { useChatComposeMessage: { approvalSubmitted: true } },
  },
};
export const RetryApproval: Story = {
  parameters: {
    scenario: "error",
    contextFixtures: { useChatComposeMessage: { approvalSubmitted: true } },
  },
};
export const StorageWrite: Story = {
  args: {
    request: {
      approvalId: "approval-1",
      toolName: "storage-write-file",
      input: { path: "/example.md", content: "# Beispiel" },
    },
  },
};
export const Unavailable: Story = {
  parameters: { contextFixtures: { useCanSendMessage: false } },
};

export const WebFetchChat: Story = {
  args: {
    request: {
      approvalId: "fetch-chat",
      toolName: "web-fetch",
      input: { url: "https://example.com/report.pdf" },
    },
  },
};
export const WebFetchRepository: Story = {
  args: {
    request: {
      approvalId: "fetch-repo",
      toolName: "web-fetch",
      input: {
        url: "https://example.com/report.pdf",
        path: "docs/research/report.pdf",
      },
    },
  },
};

export const MCPConnection: Story = {
  args: {
    mcpServers: [
      { id: "mail", name: "Gmail", host: "gmailmcp.googleapis.com" },
    ],
    request: {
      approvalId: "approval",
      toolName: "mcp",
      input: { serverId: "mail", toolName: "search_threads" },
    },
  },
  parameters: { contextFixtures: { useCanSendMessage: true } },
};

export const PlatformAgent: Story = {
  args: {
    request: {
      approvalId: "platform-agent",
      toolName: "platform_agent_create",
      input: { agent: platformPreviewAgent },
    },
  },
};
export const PlatformRepository: Story = {
  args: {
    request: {
      approvalId: "platform-repository",
      toolName: "platform_repository_create",
      input: { repository: platformPreviewRepository },
    },
  },
};
export const PlatformFile: Story = {
  args: {
    request: {
      approvalId: "platform-file",
      toolName: "platform_file_write",
      input: {
        path: "team/Onboarding.md",
        text: "# Willkommen\n\nEin Beispiel für die Vorschau.",
      },
    },
  },
};

export const DatabaseAdd: Story = {
  args: {
    databases: databaseCatalog,
    request: {
      approvalId: "database",
      toolName: "database-add-row",
      input: databaseRowInput,
    },
  },
};

export const HandoffDatabase: Story = {
  args: {
    request: {
      approvalId: "database-handoff",
      agentId: "expert",
      toolName: "database-add-row",
      input: databaseRowInput,
    },
  },
  parameters: {
    serviceFixtures: {
      actionResult: {
        databaseName: databaseCatalog[0]!.name,
        tableName: databaseCatalog[0]!.tables[0]!.name,
      },
    },
    contextFixtures: { useCanSendMessage: true },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText("Filmtagebuch · Filme")).toBeVisible();
    await expect(canvas.getByText("Die Reise zum Mond")).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: /^Erlauben$|^Allow$/i }),
    ).toBeEnabled();
  },
};

export const HandoffDatabaseUnavailable: Story = {
  args: HandoffDatabase.args,
  parameters: {
    contextFixtures: { useCanSendMessage: true },
  },
  play: async ({ canvasElement, userEvent }) => {
    const canvas = within(canvasElement);
    const retry = { name: /^Erneut versuchen$|^Try again$/i };
    await userEvent.click(await canvas.findByRole("button", retry));
    await expect(await canvas.findByRole("button", retry)).toBeEnabled();
    await expect(canvas.getByText(databaseRowInput.tableId)).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: /^Ablehnen$|^Deny$/i }),
    ).toBeEnabled();
  },
};
