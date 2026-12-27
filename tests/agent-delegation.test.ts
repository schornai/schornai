import { beforeEach, describe, expect, it, vi } from "vitest";
import { agentSchema } from "../packages/database/src/agent/_schemas";
import type { ChatMessage } from "../packages/database/src/chat/_types";
import { validateChatMessages } from "../packages/database/src/chat/_schema";
import {
  createDelegationTools,
  finishHandoff,
} from "../apps/realtime/src/chat/agentDelegation";
import { getChatAgentStyles } from "../packages/database/src/agent/getChatAgentStyles";
import { resolveChatAgent } from "../packages/realtime/src/documents/chat/resolveChatAgent";
import { getChatInteraction } from "../packages/realtime/src/documents/chat/getChatInteraction";
import { finalizeInterruptedToolInputs } from "../packages/realtime/src/documents/chat/finalizeInterruptedToolInputs";
import { getResponseSuggestions } from "../packages/realtime/src/documents/chat/getResponseSuggestions";
import { contextBudget } from "../packages/realtime/src/models/withContextCompression";

const mocks = vi.hoisted(() => ({
  agent: vi.fn(),
  model: vi.fn(),
  generate: vi.fn(),
}));
vi.mock("@schornio/aibox-database/agent/getAgentById", () => ({
  getAgentById: mocks.agent,
}));
vi.mock("@schornio/aibox-realtime/models/getChatModel", () => ({
  getChatModel: mocks.model,
}));
vi.mock("ai", async (original) => ({
  ...(await original<typeof import("ai")>()),
  generateText: mocks.generate,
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
      prompt: "Guide",
      documentRepositoryMounts: [],
      toolDelegation: { active: true, scope: "workspace" },
    },
  ],
});
const expert = agentSchema.parse({
  ...source,
  id: "expert",
  name: "Planner",
  description: "Plans trips",
  workspaceId: "home",
  modelIdentifier: "route-model",
  modelThinking: "optional-off",
  roles: [
    {
      id: "planner",
      name: "Planner",
      prompt: "Plan",
      documentRepositoryMounts: [],
      modelIdentifierOverride: "specialist",
      modelThinkingOverride: "mandatory-on",
      toolCalculator: { active: true },
      toolDelegation: { active: true, scope: "user" },
      toolChatAwareness: {
        active: true,
        updateChatLabel: true,
        currentDateTime: true,
        recommendNextMessages: true,
      },
      toolWebAccess: {
        active: true,
        webSearch: "ask",
        webFetch: "ask",
        webFetchAccess: "allow-all",
        webFetchAllowList: [],
      },
      mcps: [
        {
          id: crypto.randomUUID(),
          type: "http",
          headers: {},
          url: "https://example.org",
        },
      ],
    },
  ],
});
const outside = {
  ...expert,
  id: "outside",
  name: "Other",
  workspaceId: "another",
};
type Context = Parameters<typeof createDelegationTools>[2];
const options = {
  chat: { agentId: source.id, activityId: "one-chat" },
  thinking: false,
  userId: "person",
  userClaims: "admin",
  supabaseServiceRole: {} as Context["supabaseServiceRole"],
  serverToken: "Worker test",
  websocketProvider: {} as Context["websocketProvider"],
  onHandoff: vi.fn(),
} as const;
const query = {
  select: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(),
  gt: vi.fn().mockReturnThis(),
  limit: vi.fn().mockReturnThis(),
  neq: vi.fn().mockReturnThis(),
  range: vi.fn().mockReturnThis(),
  or: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  abortSignal: vi.fn().mockReturnThis(),
  throwOnError: vi.fn(),
};
const supabase = { from: vi.fn(() => query) } as any;
let controller: AbortController;
function delegation(
  scope: "workspace" | "user" = "workspace",
  allow = true,
  active = true,
) {
  return createDelegationTools(
    source,
    { ...source.roles[0]!, toolDelegation: { active, scope } },
    {
      ...options,
      getInputBudget: async () => contextBudget(4096).inputBudget,
      authorizeTools: async () => ({
        claims: "admin",
        supabase,
        level: "admin",
      }),
      supabase,
      abortSignal: controller.signal,
      onHandoff: allow ? options.onHandoff : undefined,
    },
  );
}
const input = { agentId: "expert", context: "Plan a trip to Vienna" };
const call = { toolCallId: "handoff", messages: [], context: {} };
const handoff: ChatMessage = {
  id: "marker",
  role: "assistant",
  metadata: { roleId: "sender", thinking: true },
  parts: [
    {
      type: "tool-agent-handoff",
      state: "output-available",
      input,
      toolCallId: call.toolCallId,
      output: { ok: true, agentName: expert.name },
    },
  ],
};
beforeEach(() => {
  vi.clearAllMocks();
  controller = new AbortController();
  query.throwOnError.mockResolvedValue({ data: [source, expert, outside] });
  mocks.agent.mockImplementation(async (id: string) =>
    [source, expert, outside].find((agent) => agent.id === id),
  );
  mocks.model.mockImplementation(async (id) => id);
  mocks.generate.mockResolvedValue({ text: "  Answer  " });
});

describe("role delegation", () => {
  it("keeps handoff cards and colors beyond the first 1000 agents without loading their configurations", async () => {
    const icon = { type: "icon-lucide", iconName: "bot" };
    const color = { type: "color-oklch-hue", oklchHue: 42 };
    const rows = Array.from({ length: 1001 }, (_, index) => ({
      id: String(index).padStart(4, "0"),
      icon,
      color,
    }));
    query.throwOnError
      .mockResolvedValueOnce({ data: rows.slice(0, 500) })
      .mockResolvedValueOnce({ data: rows.slice(500, 1000) })
      .mockResolvedValueOnce({ data: rows.slice(1000) });
    const styles = await getChatAgentStyles({ supabase, workspaceId: "home" });
    expect(query.select).toHaveBeenCalledWith(
      "id, icon:config->icon, color:config->color",
    );
    expect(query.eq).toHaveBeenCalledTimes(3);
    expect(query.gt.mock.calls).toEqual([
      ["id", "0499"],
      ["id", "0999"],
    ]);
    expect(styles).toHaveLength(1001);
    expect(styles.at(-1)).toEqual(rows.at(-1));
  });

  it("omits both tools when disabled or when no other agent is visible", async () => {
    expect(await delegation("workspace", true, false)).toEqual({ tools: {} });
    expect(supabase.from).not.toHaveBeenCalled();
    query.throwOnError.mockResolvedValueOnce({ data: [source] });
    expect(await delegation()).toEqual({ tools: {} });
  });

  it("lists only eligible metadata and checks the caller's current access on every call", async () => {
    const { tools: available, directory } = await delegation();
    expect(query.eq).toHaveBeenCalledWith("organization_id", "home");
    expect(query.select.mock.calls[0]![0]).not.toMatch(
      /(?:^|,\s*)(?:config|roles|\*)(?:,|$)/,
    );
    expect(query.abortSignal).toHaveBeenCalledWith(controller.signal);
    expect(directory).toContain("Plans trips");
    expect(directory).not.toContain("outside");
    expect(directory).not.toContain("Guide");
    expect(available["agent-search"]).toBeUndefined();
    const ask = available["agent-ask"]!;
    expect(
      (ask.inputSchema as any).safeParse({ agentId: expert.id, question: "  " })
        .success,
    ).toBe(false);
    expect(
      await ask.execute!({ agentId: outside.id, question: "test" }, call),
    ).toMatchObject({ ok: false });
    expect(mocks.agent).not.toHaveBeenCalled();
    mocks.agent.mockResolvedValueOnce({ ...expert, workspaceId: "moved" });
    expect(
      await available["agent-handoff"]!.execute!(input, call),
    ).toMatchObject({ ok: false });
    mocks.agent.mockRejectedValueOnce(new Error("secret"));
    expect(
      await ask.execute!({ agentId: expert.id, question: "test" }, call),
    ).toEqual({ ok: false, error: "AGENT_CONSULTATION_FAILED" });
    expect(options.onHandoff).not.toHaveBeenCalled();
    expect(mocks.generate).not.toHaveBeenCalled();
  });

  it("pages a large directory, scopes each lookup and rechecks the selected target", async () => {
    const choices = Array.from({ length: 9 }, (_, i) => ({
      ...expert,
      id: "agent-" + i,
      description: "Plans trips".repeat(10),
    }));
    query.throwOnError.mockImplementation(async () => {
      const [start, end] = query.range.mock.lastCall!;
      return { data: choices.slice(start, end + 1) };
    });
    const { tools: available, directory } = await delegation();
    const search = available["agent-search"]!;
    expect(directory).toBeUndefined();
    const first = await search.execute!({}, call);
    expect(first.nextOffset).toBe(first.agents.length);
    const last = await search.execute!({ offset: first.nextOffset }, call);
    expect(last.nextOffset).toBeUndefined();
    expect([...first.agents, ...last.agents]).toEqual(
      choices.map(({ id, name, description }) => ({
        agentId: id,
        name,
        description,
      })),
    );
    expect(query.neq).toHaveBeenLastCalledWith("id", source.id);
    expect(query.eq).toHaveBeenCalledTimes(3);
    expect(query.range).toHaveBeenLastCalledWith(
      first.nextOffset,
      expect.any(Number),
    );
    expect(query.order).toHaveBeenLastCalledWith("id");
    expect(
      await available["agent-ask"]!.execute!(
        { agentId: outside.id, question: "test" },
        call,
      ),
    ).toMatchObject({ ok: false });
    expect(
      await available["agent-handoff"]!.execute!(input, call),
    ).toMatchObject({ ok: true });
  });

  it("keeps Unicode search results bounded and never forwards query errors", async () => {
    const long = {
      ...expert,
      name: "旅".repeat(100),
      description: "🧾".repeat(200),
    };
    const data = [long, { ...long, id: "other" }];
    query.throwOnError
      .mockResolvedValueOnce({ data })
      .mockResolvedValueOnce({ data })
      .mockRejectedValueOnce(new Error("internal"));
    const search = (await delegation("workspace", false)).tools[
      "agent-search"
    ]!;
    expect(
      await search.execute!({ query: 'Reise*, "東京" (2)' }, call),
    ).toEqual({
      ok: true,
      agents: [
        {
          agentId: expert.id,
          name: "旅".repeat(64),
          description: "🧾".repeat(140),
        },
      ],
      nextOffset: 1,
    });
    const term = JSON.stringify('***=Reise*, "東京" (2)');
    expect(query.or).toHaveBeenCalledWith(
      `name.imatch.${term},description.imatch.${term}`,
    );
    expect(await search.execute!({}, call)).toEqual({
      ok: false,
      error: "AGENT_SEARCH_FAILED",
    });
    controller.abort();
    await expect(search.execute!({}, call)).rejects.toMatchObject({
      name: "AbortError",
    });
  });

  it("consults across workspaces with only the question, target role model and noninteractive tools", async () => {
    const { tools: available, directory } = await delegation("user");
    expect(query.eq).not.toHaveBeenCalled();
    expect(directory).toContain("outside");
    expect(
      await available["agent-ask"]!.execute!(
        { agentId: "outside", question: "cost?" },
        call,
      ),
    ).toEqual({
      ok: true,
      agentName: "Other",
      answer: "Answer",
    });
    expect(mocks.agent).toHaveBeenCalledWith("outside", {
      supabase,
      abortSignal: controller.signal,
    });
    expect(mocks.generate).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: [{ role: "user", content: "cost?" }],
        instructions: "Plan",
        reasoning: "high",
        model: "specialist",
        abortSignal: controller.signal,
      }),
    );
    expect(Object.keys(mocks.generate.mock.calls[0]![0].tools).sort()).toEqual([
      "calculator",
      "chat-current-date-time",
      "storage-list",
      "storage-read-file",
    ]);
    expect(options.onHandoff).not.toHaveBeenCalled();
  });

  it("allows enabled automatic search, sanitizes failure and propagates cancellation", async () => {
    const { tools: available } = await delegation();
    const ask = () =>
      available["agent-ask"]!.execute!(
        { agentId: expert.id, question: "cost?" },
        call,
      );
    const role = expert.roles[0]!;
    mocks.agent.mockResolvedValueOnce({
      ...expert,
      roles: [
        { ...role, toolWebAccess: { ...role.toolWebAccess, webSearch: "on" } },
      ],
    });
    mocks.generate.mockResolvedValueOnce({ text: " " });
    expect(await ask()).toEqual({
      ok: false,
      error: "AGENT_CONSULTATION_FAILED",
    });
    expect(mocks.generate.mock.calls[0]![0].tools["web-search"]).toBeDefined();
    mocks.generate.mockImplementationOnce(async () => {
      controller.abort();
      return { text: "late" };
    });
    await expect(ask()).rejects.toMatchObject({ name: "AbortError" });
    await expect(
      available["agent-handoff"]!.execute!(input, call),
    ).rejects.toMatchObject({ name: "AbortError" });
  });

  it("takes only one successful handoff and prevents another in the same turn", async () => {
    const { tools: available } = await delegation();
    const transfer = available["agent-handoff"]!;
    expect(await transfer.execute!(input, call)).toEqual({
      ok: true,
      agentName: "Planner",
    });
    expect(
      await transfer.execute!(input, { ...call, toolCallId: "second" }),
    ).toEqual({ ok: false, error: "AGENT_HANDOFF_CONFLICT" });
    expect(options.onHandoff).toHaveBeenCalledExactlyOnceWith(call.toolCallId);
    expect(
      (await delegation("user", false)).tools["agent-handoff"],
    ).toBeUndefined();
  });

  it("keeps all visible history but resumes only from the last completed handoff", async () => {
    const before: ChatMessage = {
      id: "secret",
      role: "user",
      parts: [{ type: "text", text: "private" }],
    };
    const marker = finishHandoff(handoff, call.toolCallId);
    const history = await validateChatMessages([before, marker]);
    const current = await resolveChatAgent("source", history, { supabase });
    expect(current.agent.id).toBe("expert");
    expect(current.allowHandoff).toBe(false);
    expect(current.messages).toEqual([
      {
        id: "marker",
        role: "user",
        metadata: { thinking: true },
        parts: [{ type: "text", text: input.context }],
      },
    ]);
    expect(history[0]).toEqual(before);
    expect(history[1]?.parts).toEqual([
      {
        type: "data-agentHandoff",
        id: "handoff",
        data: { ...input, agentName: "Planner" },
      },
    ]);
    const followUp: ChatMessage = {
      id: "follow",
      role: "user",
      parts: [{ type: "text", text: "follow up" }],
    };
    const reply: ChatMessage = {
      id: "expert-reply",
      role: "assistant",
      parts: [
        { type: "reasoning", text: "hidden" },
        {
          type: "text",
          text: "Three days",
          providerMetadata: { other: { itemId: "private" } },
        },
      ],
    };
    mocks.agent.mockClear();
    const next = await resolveChatAgent(
      "source",
      [...history, reply, followUp],
      { supabase },
    );
    expect(mocks.agent).toHaveBeenCalledTimes(1);
    expect(next.agent).toBe(source);
    expect(next.messages[0]).toEqual(before);
    expect(next.messages.at(-2)).toEqual({
      id: reply.id,
      role: "assistant",
      parts: [{ type: "text", text: "Three days" }],
    });
    expect(next.messages.at(-1)).toEqual(followUp);
    expect(next.allowHandoff).toBe(true);
    expect(reply.parts).toHaveLength(2);
  });

  it("rechecks the original role and user access before resuming or retrying", async () => {
    const marker = finishHandoff(handoff, call.toolCallId);
    for (const changed of [
      { ...source, roles: [] },
      { ...source, roles: [{ id: "sender" }] },
    ]) {
      mocks.agent.mockResolvedValueOnce(changed);
      await expect(
        resolveChatAgent("source", [marker], { supabase }),
      ).rejects.toThrow("AGENT_HANDOFF_UNAVAILABLE");
    }
    mocks.agent
      .mockResolvedValueOnce(source)
      .mockRejectedValueOnce(new Error("secret"));
    await expect(
      resolveChatAgent("source", [marker], { supabase }),
    ).rejects.toThrow("AGENT_HANDOFF_UNAVAILABLE");
    expect(
      (await resolveChatAgent("source", [handoff], { supabase })).agent,
    ).toBe(source);
    expect(() => finishHandoff(handoff, "not-the-call")).toThrow(
      "AGENT_HANDOFF_UNAVAILABLE",
    );
  });

  it("ends interrupted background calls and uncommitted transfers without replaying either", async () => {
    const aborted = finalizeInterruptedToolInputs({
      ...handoff,
      parts: [
        { type: "reasoning", text: "unfinished" },
        {
          type: "tool-agent-search",
          state: "input-available",
          toolCallId: "search",
          input: { query: "trip" },
        },
        {
          type: "tool-agent-ask",
          state: "input-available",
          toolCallId: "question",
          input: { agentId: "expert", question: "cost?" },
        },
        {
          type: "tool-agent-handoff",
          state: "input-available",
          toolCallId: "queued",
          input,
        },
        ...handoff.parts,
      ],
    });
    expect(aborted.parts.map((part) => "state" in part && part.state)).toEqual([
      "output-error",
      "output-error",
      "output-error",
      "output-error",
    ]);
    expect(finalizeInterruptedToolInputs(aborted)).toBe(aborted);
    expect(
      (await resolveChatAgent("source", [aborted], { supabase })).agent.id,
    ).toBe("source");
    const committed = finishHandoff(handoff, call.toolCallId);
    expect(finalizeInterruptedToolInputs(committed)).toBe(committed);
  });

  it("preserves an outstanding approval on the requesting role and clears old suggestions on transfer", () => {
    const mcpServers = [{ id: "service", host: "example.org" }];
    const pending = finishHandoff(
      {
        ...handoff,
        metadata: { ...handoff.metadata, mcpServers },
        parts: [
          ...handoff.parts,
          {
            type: "tool-mcp",
            state: "approval-requested",
            toolCallId: "pending",
            approval: { id: "oauth" },
            input: { serverId: "service" },
          },
        ],
      },
      call.toolCallId,
    );
    expect(pending.parts[0]).toMatchObject({
      output: { ok: false, error: "AGENT_HANDOFF_CONFLICT" },
    });
    expect(getChatInteraction([pending])).toMatchObject({
      type: "tool-approval",
      request: { mcpServers, approvalId: "oauth" },
    });
    expect(
      getResponseSuggestions([
        {
          role: "assistant",
          id: "previous",
          parts: [
            {
              type: "tool-chat-response-suggestions",
              state: "output-available",
              toolCallId: "suggest",
              input: { suggestions: ["Old"] },
              output: { ok: true, suggestions: ["Old"] },
            },
          ],
        },
        finishHandoff(handoff, call.toolCallId),
      ]),
    ).toEqual([]);
  });
});
