import { ChatAgentsContext } from "../../../../../../app/(main)/agent/[agentId]/[activityId]/_components/chatAgents";
import {
  chatAgents,
  handoffInfo,
} from "../../../../../../.storybook/chat-agent-fixtures";
import { useState, type ComponentProps } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { repeatFixtures } from "../../../../../../.storybook/repeat-fixtures";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ChatMessage } from "../../../../../../app/(main)/agent/[agentId]/[activityId]/_components/ChatMessage";

const meta = {
  title: "Web/(main)/agent/[agentId]/[activityId]/ChatMessage",
  component: ChatMessage,
  args: {
    agentColor: { type: "color-oklch-hue", oklchHue: 284 },
    message: {
      id: "11111111-1111-4111-8111-111111111111",
      role: "user",
      metadata: {
        roleName: "Beispiel",
        roleId: "11111111-1111-4111-8111-111111111111",
        thinking: false,
        timing: { inputDuration: 1, outputDuration: 1, totalDuration: 1 },
        usage: {
          inputTokens: 1,
          inputTokenDetails: {
            noCacheTokens: 1,
            cacheReadTokens: 1,
            cacheWriteTokens: 1,
          },
          outputTokens: 1,
          outputTokenDetails: { textTokens: 1, reasoningTokens: 1 },
          totalTokens: 1,
          raw: {},
        },
      },
      parts: [
        {
          state: "streaming",
          type: "text",
          text: "Eine Beispielnachricht.",
          providerMetadata: {},
        },
      ],
    },
  },
} satisfies Meta<typeof ChatMessage>;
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
export const Message_role_user: Story = { args: {} };
export const Message_role_system: Story = {
  args: {
    message: {
      id: "11111111-1111-4111-8111-111111111111",
      role: "system",
      metadata: {
        roleName: "Beispiel",
        roleId: "11111111-1111-4111-8111-111111111111",
        thinking: false,
        timing: { inputDuration: 1, outputDuration: 1, totalDuration: 1 },
        usage: {
          inputTokens: 1,
          inputTokenDetails: {
            noCacheTokens: 1,
            cacheReadTokens: 1,
            cacheWriteTokens: 1,
          },
          outputTokens: 1,
          outputTokenDetails: { textTokens: 1, reasoningTokens: 1 },
          totalTokens: 1,
          raw: {},
        },
      },
      parts: [
        {
          state: "streaming",
          type: "text",
          text: "Eine Beispielnachricht.",
          providerMetadata: {},
        },
      ],
    },
  },
};
export const Message_role_assistant: Story = {
  args: {
    message: {
      id: "11111111-1111-4111-8111-111111111111",
      role: "assistant",
      metadata: {
        roleName: "Beispiel",
        roleId: "11111111-1111-4111-8111-111111111111",
        thinking: false,
        timing: { inputDuration: 1, outputDuration: 1, totalDuration: 1 },
        usage: {
          inputTokens: 1,
          inputTokenDetails: {
            noCacheTokens: 1,
            cacheReadTokens: 1,
            cacheWriteTokens: 1,
          },
          outputTokens: 1,
          outputTokenDetails: { textTokens: 1, reasoningTokens: 1 },
          totalTokens: 1,
          raw: {},
        },
      },
      parts: [
        {
          state: "streaming",
          type: "text",
          text: "Eine Beispielnachricht.",
          providerMetadata: {},
        },
      ],
    },
  },
};
export const AgentColor_missing: Story = { args: { agentColor: undefined } };
export const MessagePartsEmpty: Story = {
  args: { message: { ...meta.args["message"], parts: [] } },
};
export const MessagePartsMultiple: Story = {
  args: {
    message: {
      ...meta.args["message"],
      parts: repeatFixtures(meta.args["message"]["parts"]),
    },
  },
};

export const MCP: Story = {
  args: {
    message: {
      id: "mcp",
      role: "assistant",
      parts: [
        {
          type: "tool-mcp",
          toolCallId: "mcp",
          state: "output-available",
          input: { serverId: "service", toolName: "list_tasks" },
          output: { content: [] },
        },
        { type: "reasoning", state: "done", text: "Aufgaben wurden geprüft." },
      ],
    },
  },
};

export const AsanaRead: Story = {
  args: {
    message: {
      id: "asana",
      role: "assistant",
      parts: [
        {
          type: "tool-mcp",
          toolCallId: "discover",
          state: "output-available",
          input: { serverId: "asana" },
          output: { content: [] },
        },
        {
          type: "tool-mcp",
          toolCallId: "read",
          state: "output-available",
          input: { serverId: "asana", toolName: "get_user" },
          output: {
            content: [
              {
                type: "text",
                text: JSON.stringify({ workspaces: [{ name: "Demo" }] }),
              },
            ],
          },
        },
        { type: "text", state: "done", text: "1" },
      ],
    },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: /2 Schritte|2 steps/i }),
    );
    await expect(await canvas.findByText(/get_user/)).toBeVisible();
  },
};

type Message = ComponentProps<typeof ChatMessage>["message"];
const calculation = {
  type: "tool-calculator",
  toolCallId: "first",
  state: "output-available",
  input: { expression: "6 * 7" },
  output: { ok: true, expression: "6 * 7", result: 42 },
} as const;
const clock = {
  type: "tool-chat-current-date-time",
  toolCallId: "second",
  state: "input-available",
  input: { timeZone: "Europe/Vienna" },
} as const;
const failedClock = {
  ...clock,
  state: "output-error",
  errorText: "Unbekannte Zeitzone.",
} as const;
const thinking = {
  type: "reasoning",
  state: "streaming",
  text: "Ich prüfe die nötigen Schritte.",
} as const;
const beforeTools = { ...thinking, state: "done" } as const;
const afterTools = { ...thinking, text: "Die Rechnung ergibt 42." } as const;
const phases: Message["parts"][] = [
  [thinking],
  [beforeTools, calculation],
  [beforeTools, calculation, clock],
  [beforeTools, calculation, failedClock],
  [beforeTools, calculation, failedClock, afterTools],
  [
    beforeTools,
    calculation,
    failedClock,
    { ...afterTools, state: "done" },
    { type: "text", state: "streaming", text: "Das Ergebnis ist 42." },
  ],
];

function ToolCallSequence() {
  const [phase, setPhase] = useState(0);
  return (
    <div className="flex flex-col gap-6">
      <ChatMessage
        generationPending
        message={{
          id: "tool-sequence",
          role: "assistant",
          parts: phases[phase]!,
        }}
      />
      <Button
        className="self-start"
        variant="outline"
        onClick={() => setPhase((phase + 1) % phases.length)}
      >
        {
          [
            "Berechnung starten",
            "Nächster Werkzeugaufruf",
            "Fehler anzeigen",
            "Weiter nachdenken",
            "Antworttext starten",
            "Erneut abspielen",
          ][phase]
        }
      </Button>
    </div>
  );
}

export const LiveToolCalls: Story = {
  render: () => <ToolCallSequence />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const preview = () =>
      canvasElement.querySelector('[aria-live="polite"][aria-atomic="true"]');
    await expect(preview()).toHaveTextContent(/Nachdenken|Thinking/i);
    await expect(canvas.queryByText(thinking.text)).not.toBeInTheDocument();
    await userEvent.click(
      canvas.getByRole("button", { name: "Berechnung starten" }),
    );
    await expect(preview()).toHaveTextContent("6 * 7");
    await userEvent.click(
      canvas.getByRole("button", { name: "Nächster Werkzeugaufruf" }),
    );
    await waitFor(() => expect(preview()).toHaveTextContent("Europe/Vienna"));
    await userEvent.click(
      canvas.getByRole("button", { name: "Fehler anzeigen" }),
    );
    await waitFor(() =>
      expect(preview()?.querySelector(".text-destructive")).toBeVisible(),
    );
    await userEvent.click(
      canvas.getByRole("button", { name: "Weiter nachdenken" }),
    );
    await expect(preview()).toHaveTextContent(/Nachdenken|Thinking/i);
    await expect(canvas.queryByText(afterTools.text)).not.toBeInTheDocument();
    await userEvent.click(
      canvas.getByRole("button", { name: "Antworttext starten" }),
    );
    await expect(preview()).toBeNull();
    await userEvent.click(
      canvas.getByRole("button", { name: /4 Schritte|4 steps/i }),
    );
    await expect(
      canvas.getByRole("button", { name: /Europe\/Vienna/ }),
    ).toBeVisible();
    await userEvent.click(
      canvas.getByRole("button", { name: /4 Schritte|4 steps/i }),
    );
    await userEvent.click(
      canvas.getByRole("button", { name: "Erneut abspielen" }),
    );
  },
};

export const HandoffAfterAgentSearch: Story = {
  decorators: [
    (Story) => (
      <ChatAgentsContext value={chatAgents}>
        <Story />
      </ChatAgentsContext>
    ),
  ],
  args: {
    message: {
      id: "handoff",
      role: "assistant",
      metadata: meta.args.message.metadata,
      parts: [
        { type: "text", text: "Ich suche einen Agenten für deine Wien-Reise." },
        {
          type: "tool-agent-search",
          toolCallId: "search",
          state: "output-available",
          input: { query: "Reise" },
          output: {
            ok: true,
            agents: [
              {
                agentId: handoffInfo.agent.id,
                name: handoffInfo.agent.name,
                description: handoffInfo.agent.description,
              },
            ],
          },
        },
        {
          type: "data-agentHandoff",
          data: {
            agentId: handoffInfo.agent.id,
            agentName: handoffInfo.agent.name,
            context: "Plane drei Tage in Wien.",
          },
        },
      ],
    },
  },
};
