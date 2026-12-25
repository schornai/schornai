import { openDisclosure } from "../../../../../../.storybook/interaction-helpers";
import { ChatAgentsContext } from "../../../../../../app/(main)/agent/[agentId]/[activityId]/_components/chatAgents";
import { within, expect } from "storybook/test";
import {
  chatAgents,
  handoffInfo,
} from "../../../../../../.storybook/chat-agent-fixtures";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ChatMessagePartHandoff } from "../../../../../../app/(main)/agent/[agentId]/[activityId]/_components/ChatMessagePartHandoff";
const meta = {
  title: "Web/(main)/agent/[agentId]/[activityId]/ChatMessagePartHandoff",
  component: ChatMessagePartHandoff,
  decorators: [
    (Story) => (
      <ChatAgentsContext value={chatAgents}>
        <Story />
      </ChatAgentsContext>
    ),
  ],
} satisfies Meta<typeof ChatMessagePartHandoff>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Completed: Story = {
  args: {
    part: {
      type: "data-agentHandoff",
      data: {
        agentId: "expert",
        agentName: "Reiseplanung",
        context: "Plane eine Reise nach Wien.",
      },
    },
  },
};
export const Pending: Story = {
  args: {
    part: {
      type: "tool-agent-handoff",
      toolCallId: "transfer",
      state: "input-streaming",
    },
  },
};
export const Failed: Story = {
  args: {
    part: {
      type: "tool-agent-handoff",
      toolCallId: "transfer",
      state: "output-error",
      errorText: "AGENT_HANDOFF_UNAVAILABLE",
      input: { agentId: "expert", context: "Reise" },
    },
  },
};

export const AgentInfoLoading: Story = {
  ...Completed,
  parameters: { scenario: "pending" },
  play: async (context) => {
    await openDisclosure(context);
    await expect(
      context.canvasElement.querySelector('[aria-busy="true"]'),
    ).toBeVisible();
    await expect(
      within(context.canvasElement).getByRole("button", {
        name: /^Schließen$|^Close$/i,
      }),
    ).toBeEnabled();
  },
};

export const AgentCardExpanded: Story = {
  ...Completed,
  parameters: { serviceFixtures: { actionResult: handoffInfo } },
  play: async (context) => {
    await openDisclosure(context);
    const canvas = within(context.canvasElement);
    await expect(
      await canvas.findByRole("heading", { name: "Reiseplanung" }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: /^Prompt$/i }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: /^Schließen$|^Close$/i }),
    ).toBeVisible();
  },
};
