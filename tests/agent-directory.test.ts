import { generateText, isStepCount } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { expect, it, vi } from "vitest";
import { createDelegationTools } from "../apps/realtime/src/chat/agentDelegation";
import { agentSchema } from "../packages/database/src/agent/_schemas";
import { getAgentChoices } from "@schornio/aibox-database/agent/getAgentChoices";
import { withContextCompression } from "../packages/realtime/src/models/withContextCompression";

vi.mock("@schornio/aibox-database/agent/getAgentChoices", () => ({
  getAgentChoices: vi.fn(),
}));

const source = agentSchema.parse({
  id: "source",
  name: "Guide",
  description: "",
  workspaceId: "home",
  version: "agent-config-version-4",
  modelIdentifier: "test",
  modelThinking: "mandatory-off",
  additionalFunctions: {},
  color: { type: "color-oklch-hue", oklchHue: 200 },
  icon: { type: "icon-lucide", iconName: "bot" },
  documentation: "",
  recommendedMessages: [],
  roles: [
    {
      id: "sender",
      prompt: "Find the right agent.",
      documentRepositoryMounts: [],
      toolDelegation: { active: true, scope: "workspace" },
    },
  ],
});
const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
};

it.each([10, 2000])(
  "fits a search and its result in a 4096-token context with %i agents",
  async (count) => {
    const choices = Array.from({ length: count }, (_, index) => ({
      id: crypto.randomUUID(),
      workspaceId: source.workspaceId,
      name: index === count - 1 ? 'Zürich "東京" 🧾' : `Agent ${index}`,
      description: 'Prüft Angebote für "Reisen" und berechnet die Kosten.',
    }));
    vi.mocked(getAgentChoices).mockImplementation(
      async ({ workspaceId, page }) => {
        const matches = choices.filter(
          ({ id, workspaceId: home, name, description }) =>
            (!workspaceId || home === workspaceId) &&
            id !== page.excludeId &&
            `${name} ${description}`
              .toLowerCase()
              .includes(page.query?.toLowerCase() ?? ""),
        );
        return matches.slice(page.offset, page.offset + page.limit);
      },
    );
    const role = source.roles[0]!;
    type Context = Parameters<typeof createDelegationTools>[2];
    const supabase = {} as Context["supabase"];
    const tools = await createDelegationTools(source, role, {
      abortSignal: new AbortController().signal,
      onHandoff: vi.fn(),
      chat: { agentId: source.id, activityId: "chat" },
      thinking: false,
      userId: "person",
      userClaims: "admin",
      serverToken: "Worker test",
      supabase,
      supabaseServiceRole: supabase,
      websocketProvider: {} as Context["websocketProvider"],
      authorizeTools: async () => ({
        claims: "admin",
        level: "admin",
        supabase,
      }),
    });

    const model = new MockLanguageModelV4({
      doGenerate: [
        {
          content: [
            {
              type: "tool-call",
              toolName: "agent-search",
              toolCallId: "lookup",
              input: JSON.stringify({ query: "Zürich" }),
            },
          ],
          finishReason: { unified: "tool-calls", raw: "tool-calls" },
          usage,
          warnings: [],
        },
        {
          content: [{ type: "text", text: "Found" }],
          finishReason: { unified: "stop", raw: "stop" },
          usage,
          warnings: [],
        },
      ],
    });
    const result = await generateText({
      model: withContextCompression(model, async () => 4096),
      tools,
      instructions: role.prompt,
      prompt: "Find the Zürich agent.",
      stopWhen: isStepCount(2),
    });
    expect(result.text).toBe("Found");
    expect(Object.keys(tools)).toEqual(
      expect.arrayContaining(["agent-ask", "agent-handoff", "agent-search"]),
    );
    expect(model.doGenerateCalls[1]?.prompt.at(-1)).toMatchObject({
      role: "tool",
      content: [
        {
          output: {
            value: { ok: true, agents: [{ agentId: choices.at(-1)!.id }] },
          },
        },
      ],
    });
  },
);
