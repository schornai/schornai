import { generateText, isStepCount } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { expect, it, vi } from "vitest";
import { createDelegationTools } from "../apps/realtime/src/chat/agentDelegation";
import { agentSchema } from "../packages/database/src/agent/_schemas";
import { getAgentChoices } from "@schornio/aibox-database/agent/getAgentChoices";
import {
  estimateContextTokens,
  withContextCompression,
} from "../packages/realtime/src/models/withContextCompression";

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

async function setup(
  count: number,
  contextSize: number | undefined,
  model = new MockLanguageModelV4(),
) {
  const wrapped = withContextCompression(model, async () => contextSize);
  vi.mocked(getAgentChoices).mockClear();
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
  const delegation = await createDelegationTools(source, role, {
    getInputBudget: wrapped.getInputBudget,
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
  return { ...delegation, choices, model: wrapped };
}

it.each([
  { count: 10, input: { query: "Zürich" } },
  { count: 2000, input: { query: "Zürich" } },
  { count: 2000, input: {} },
])(
  "fits a lookup $input and its result in a 4096-token context with $count agents",
  async ({ count, input }) => {
    const model = new MockLanguageModelV4({
      doGenerate: [
        {
          content: [
            {
              type: "tool-call",
              toolName: "agent-search",
              toolCallId: "lookup",
              input: JSON.stringify(input),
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
    const {
      tools,
      directory,
      choices,
      model: wrapped,
    } = await setup(count, 4096, model);
    expect(directory).toBeUndefined();
    const result = await generateText({
      model: wrapped,
      tools,
      instructions: source.roles[0]!.prompt,
      prompt: input.query ? "Find the Zürich agent." : "Who can help?",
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
            value: input.query
              ? { ok: true, agents: [{ agentId: choices.at(-1)!.id }] }
              : {
                  ok: true,
                  nextOffset: expect.any(Number),
                  agents: expect.arrayContaining([
                    expect.objectContaining({ agentId: choices[0]!.id }),
                  ]),
                },
          },
        },
      ],
    });
  },
);

it("includes the entire directory up to 10% of the role model's input budget", async () => {
  const { directory, tools, choices, model } = await setup(20, 32768);
  expect(await model.getInputBudget()).toBe(19660);
  expect(directory).toContain(choices.at(-1)!.id);
  expect(estimateContextTokens(directory)).toBeLessThanOrEqual(1966);
  expect(tools["agent-search"]).toBeUndefined();

  const larger = await setup(25, 32768);
  expect(larger.directory).toBeUndefined();
  expect(larger.tools["agent-search"]).toBeDefined();
  expect((await setup(25, 131072)).directory).toBeDefined();
});

it("browses a large directory without guessing a query and scales page size with context", async () => {
  const call = { toolCallId: "browse", messages: [], context: {} };
  let previousSize = 0;
  for (const contextSize of [4096, 32768, 131072]) {
    const { tools, directory, choices } = await setup(2000, contextSize);
    expect(directory).toBeUndefined();
    const search = tools["agent-search"]!;
    const first = await search.execute!({}, call);
    expect(first.agents.length).toBeGreaterThan(previousSize);
    if (contextSize === 32768) expect(first.agents.length).toBeGreaterThan(20);
    expect(first.nextOffset).toBe(first.agents.length);
    const next = await search.execute!({ offset: first.nextOffset }, call);
    expect(next.agents[0].agentId).toBe(choices[first.nextOffset]!.id);
    previousSize = first.agents.length;
  }
});

it("reads past the database row limit if the whole directory fits", async () => {
  const { tools, directory, choices } = await setup(1001, 1500000);
  expect(directory).toContain(choices.at(-1)!.id);
  expect(tools["agent-search"]).toBeUndefined();
  expect(vi.mocked(getAgentChoices).mock.calls.length).toBeGreaterThan(1);
});

it("offers direct handoff without setting a model limit when the context size is unknown", async () => {
  const { tools, directory, choices, model } = await setup(30, undefined);
  expect(directory).toContain(choices.at(-1)!.id);
  expect(tools["agent-handoff"]).toBeDefined();
  expect(tools["agent-search"]).toBeUndefined();
  expect(await model.getInputBudget()).toBeUndefined();
});

it("uses the same search page size as a 128k model when the context size is unknown", async () => {
  async function firstPageSize(contextSize: number | undefined) {
    const { tools, directory } = await setup(2000, contextSize);
    expect(directory).toBeUndefined();
    const page = await tools["agent-search"]!.execute!(
      {},
      {
        toolCallId: "browse",
        messages: [],
        context: {},
      },
    );
    expect(page.nextOffset).toBe(page.agents.length);
    return page.agents.length;
  }
  expect(await firstPageSize(undefined)).toBe(await firstPageSize(131072));
});
