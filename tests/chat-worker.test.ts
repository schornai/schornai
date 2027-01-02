import { TranscriberConfigurationError } from "../packages/database/src/transcriber/requireTranscriber";
import type { UserClaims } from "../packages/database/src/auth/_types";
import { Doc } from "yjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { chatWorker } from "../apps/realtime/src/chat/worker";
import { getChatCurrentMessageBatch } from "../packages/realtime/src/documents/chatCurrentMessage/getChatCurrentMessageBatch";
import { getChat } from "../packages/realtime/src/documents/chat/getChat";
import { getActivities } from "../packages/realtime/src/documents/activity/getActivities";
import { withContextCompression } from "../packages/realtime/src/models/withContextCompression";
import type { TaskTypeChat } from "../packages/realtime/src/documents/taskQueue/_types";
const mocks = vi.hoisted(() => ({
  handler: undefined as any,
  choices: vi.fn(),
  getAgent: vi.fn(),
  docs: [] as any[],
  activityDocs: [] as any[],
  stream: vi.fn(),
  processingTask: vi.fn(),
  runTranscription: vi.fn(),
  content: vi.fn(),
  dispose: vi.fn(),
  load: vi.fn(),
  select: vi.fn(),
  messages: [] as any[],
  streamError: undefined as any,
  realUIStream: false,
  realProviderStream: false,
  model: vi.fn(),
  tools: vi.fn(),
  approval: vi.fn(),
  convert: vi.fn(),
  sync: vi.fn(),
  repositories: vi.fn(),
  storageAccess: vi.fn(),
  getUserById: vi.fn(),
  allowedUsers: vi.fn(),
  claims: vi.fn(),
  client: vi.fn(),
  session: vi.fn(),
  roles: [] as any[],
}));
vi.mock(
  "@schornio/aibox-realtime/documents/storage/createStorageProcessingTask",
  () => ({ createStorageProcessingTask: mocks.processingTask }),
);
vi.mock("@schornio/aibox-realtime/documents/taskQueue/runTask", () => ({
  runTask: mocks.runTranscription,
}));
vi.mock("@schornio/aibox-database/storage/getDocumentContent", () => ({
  getDocumentContent: mocks.content,
}));
vi.mock("@schornio/aibox-realtime/documents/taskQueue/TaskQueue", () => ({
  TaskQueue: class {
    handleTask(handler: any) {
      mocks.handler = handler;
      return Promise.resolve();
    }
  },
}));
vi.mock(
  "@schornio/aibox-realtime/server/ServerRealtimeWebsocketProvider",
  () => ({ ServerRealtimeWebsocketProvider: class {} }),
);
vi.mock("@schornio/aibox-realtime/server/ServerRealtimeProvider", () => ({
  ServerRealtimeProvider: class {
    document = mocks.docs.shift();
    static getServerToken(token: string) {
      return token;
    }
    waitForSynced = mocks.sync;
    [Symbol.asyncDispose]() {
      mocks.dispose();
      return Promise.resolve();
    }
  },
  ServerBatchRealtimeProvider: class {
    documents = mocks.activityDocs;
    batch(fn: any, ...args: any[]) {
      this.documents.forEach((doc) => fn(doc, ...args));
    }
    waitForSynced = mocks.sync;
    [Symbol.asyncDispose]() {
      mocks.dispose();
      return Promise.resolve();
    }
  },
}));
vi.mock("@schornio/aibox-database/auth/createClientWithClaims", () => ({
  createClientWithClaims: mocks.client,
}));
vi.mock("@schornio/aibox-database/user/buildAccessToken", () => ({
  buildAccessToken: mocks.claims,
}));
vi.mock("@schornio/aibox-database/workspace/getWorkspaces", () => ({
  getWorkspaces: async () => [{ id: "chat" }, { id: "table" }],
}));
vi.mock(
  "@schornio/aibox-realtime/_lib/getAllowedUserIdsByDocumentName",
  () => ({ getAllowedUserIdsByDocumentName: mocks.allowedUsers }),
);
vi.mock("@schornio/aibox-database/agent/getAgentById", () => ({
  getAgentById: mocks.getAgent,
}));
vi.mock("@schornio/aibox-database/agent/getAgentChoices", () => ({
  getAgentChoices: mocks.choices,
}));
vi.mock(
  "@schornio/aibox-database/documentRepositories/getDocumentRepositories",
  () => ({ getDocumentRepositories: mocks.repositories }),
);
vi.mock("@schornio/aibox-database/storage/requireStorageAccess", () => ({
  requireStorageAccess: mocks.storageAccess,
}));
vi.mock("@schornio/aibox-database/chat/loadMessageFiles", () => ({
  loadMessageFiles: mocks.load,
}));
vi.mock("../apps/realtime/src/chat/selectRole", () => ({
  selectRole: mocks.select,
}));
vi.mock("@schornio/aibox-realtime/models/getChatModel", () => ({
  getChatModel: mocks.model,
}));
vi.mock("../apps/realtime/src/chat/AgentToolSession", () => ({
  AgentToolSession: class {
    constructor(...args: unknown[]) {
      mocks.session(...args);
    }
    tools = mocks.tools;
    toolApproval = mocks.approval;
    [Symbol.asyncDispose]() {
      mocks.dispose();
      return Promise.resolve();
    }
  },
}));
vi.mock("ai-sdk-ollama", () => ({ streamText: mocks.stream }));
vi.mock("ai", async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...(await importOriginal<any>()),
    convertToModelMessages: mocks.convert,
    toUIMessageStream: (value: any) => {
      if (mocks.realProviderStream) return actual.toUIMessageStream(value);
      return value.stream instanceof ReadableStream
        ? value.stream
        : new ReadableStream({
            start(controller) {
              controller.close();
            },
          });
    },
    readUIMessageStream: async function* (options: any) {
      if (mocks.realUIStream) {
        const actual = await importOriginal<any>();
        yield* actual.readUIMessageStream(options);
        return;
      }
      let metadata;
      for await (const chunk of options.stream) {
        if (chunk.type === "error") throw new Error(chunk.errorText);
        if (chunk.type === "message-metadata") metadata = chunk.messageMetadata;
      }
      if (mocks.streamError) throw mocks.streamError;
      for (const message of mocks.messages)
        yield { ...message, metadata: { ...message.metadata, ...metadata } };
    },
  };
});
let chat: Doc, current: Doc, activities: Doc, taskQueue: Doc;
const chatRole = { organization_id: "chat", role: "user" } as const;
const tableRole = { organization_id: "table", role: "editor" } as const;
const task = {
  id: "generation",
  claimedAtISO: "2026-01-01",
  parameters: {
    activityId: "activity",
    agentId: "agent",
    userId: "user",
    userClaims: [chatRole, tableRole] as UserClaims,
    retry: false,
  },
};
function queue(content: any) {
  getChatCurrentMessageBatch(current).push([
    { id: crypto.randomUUID(), state: "queued", content },
  ]);
}
function run(
  abortSignal = new AbortController().signal,
  parameters: TaskTypeChat["parameters"] = task.parameters,
) {
  chatWorker({
    supabaseServiceRole: {
      auth: { admin: { getUserById: mocks.getUserById } },
    } as any,
    token: "token",
    workerIdentifier: "worker",
  });
  return mocks.handler(
    { ...task, parameters },
    abortSignal,
    taskQueue,
    (operation: () => Promise<unknown>) => operation(),
  );
}
function activity() {
  return getActivities(activities).activities?.get("activity");
}
beforeEach(() => {
  for (const mock of Object.values(mocks))
    if (vi.isMockFunction(mock)) mock.mockReset();
  task.parameters.retry = false;
  chat = new Doc();
  taskQueue = new Doc();
  current = new Doc();
  activities = new Doc();
  mocks.docs = [chat, current];
  mocks.activityDocs = [activities];
  mocks.messages = [
    {
      id: "answer",
      role: "assistant",
      parts: [{ type: "text", text: "Answer" }],
    },
  ];
  mocks.streamError = undefined;
  mocks.realUIStream = false;
  mocks.realProviderStream = false;
  mocks.sync.mockResolvedValue(undefined);
  mocks.allowedUsers.mockResolvedValue(["user"]);
  mocks.getUserById.mockResolvedValue({
    data: { user: { id: "user", app_metadata: {} } },
    error: null,
  });
  mocks.claims.mockResolvedValue("admin");
  mocks.client.mockImplementation(async () => ({
    storage: { from: () => ({}) },
  }));
  mocks.roles = [
    {
      id: "role",
      name: "Writer",
      prompt: "Write",
      modelIdentifierOverride: "override",
      documentRepositoryMounts: [],
    },
  ];
  mocks.getAgent.mockImplementation(async () => ({
    id: "agent",
    workspaceId: "chat",
    roles: mocks.roles,
    modelIdentifier: "default",
    modelThinking: "optional-on",
  }));
  mocks.repositories.mockResolvedValue([]);
  mocks.storageAccess.mockResolvedValue(undefined);
  mocks.load.mockImplementation(async (messages) => messages);
  mocks.convert.mockImplementation(async (messages) => messages);
  mocks.select.mockResolvedValue({
    id: "role",
    name: "Writer",
    prompt: "Write",
    modelIdentifierOverride: "override",
  });
  mocks.model.mockImplementation((id) => ({ id }));
  mocks.tools.mockResolvedValue({});
  mocks.approval.mockResolvedValue({});
  mocks.stream.mockResolvedValue({
    stream: {},
    usage: Promise.resolve({ inputTokens: 10, outputTokens: 5 }),
  });
});
describe("chat worker orchestration", () => {
  it("drops demoted editor workspaces and never adds new memberships to a queued batch", async () => {
    const readOnly = { ...tableRole, role: "user" };
    const currentClaims = [
      { ...chatRole, role: "editor" },
      readOnly,
      { organization_id: "new", role: "editor" },
    ];
    mocks.claims
      .mockResolvedValueOnce(currentClaims)
      .mockResolvedValueOnce([chatRole]);
    queue({ type: "text", text: "First" });
    queue({ type: "text", text: "Second" });
    await run();
    expect(mocks.client.mock.calls).toEqual([
      ["user", [chatRole], { currentClaims }],
      ["user", [chatRole], { currentClaims: [chatRole] }],
    ]);
    expect(mocks.session.mock.calls.map((call) => call[3].userClaims)).toEqual([
      [chatRole],
      [chatRole],
    ]);
  });
  it("limits the platform client to the configured tool level even for a global administrator", async () => {
    const calls: unknown[] = [];
    mocks.tools.mockImplementation(async () => {
      const { authorizeTools } = mocks.session.mock.lastCall![3];
      calls.push(await authorizeTools("user"), await authorizeTools("editor"));
      return {};
    });
    queue({ type: "text", text: "First" });
    await run(undefined, { ...task.parameters, userClaims: "admin" });
    expect(calls).toMatchObject([
      { claims: [chatRole, { ...tableRole, role: "user" }], level: "user" },
      { claims: [{ ...chatRole, role: "editor" }, tableRole], level: "editor" },
    ]);
    expect(mocks.client.mock.calls.map((call) => call[1])).toEqual([
      "admin",
      [chatRole, { ...tableRole, role: "user" }],
      [{ ...chatRole, role: "editor" }, tableRole],
    ]);
  });
  it("rechecks active chat membership, account, agent role and delegated permissions between tool calls", async () => {
    const calls: unknown[] = [];
    mocks.tools.mockImplementation(async () => {
      const { authorizeTools } = mocks.session.mock.lastCall![3];
      calls.push(await authorizeTools("user"));
      mocks.claims.mockResolvedValue([
        chatRole,
        { ...tableRole, role: "user" },
      ]);
      calls.push(await authorizeTools());
      mocks.roles = [{ ...mocks.roles[0], databaseMounts: [] }];
      await expect(authorizeTools()).rejects.toThrow("NOT_AUTHORIZED");
      mocks.roles = [{ id: "role", toolPlatformAccess: { active: false } }];
      await expect(authorizeTools("user")).rejects.toThrow("NOT_AUTHORIZED");
      mocks.roles = [{ id: "role" }];
      mocks.claims.mockResolvedValue([tableRole]);
      await expect(authorizeTools()).rejects.toThrow("NOT_AUTHORIZED");
      mocks.claims.mockResolvedValue("admin");
      mocks.allowedUsers.mockResolvedValue([]);
      await expect(authorizeTools()).rejects.toThrow("NOT_AUTHORIZED");
      mocks.allowedUsers.mockResolvedValue(["user"]);
      mocks.getUserById.mockResolvedValue({ data: { user: null } });
      await expect(authorizeTools()).rejects.toThrow("NOT_AUTHORIZED");
      return {};
    });
    queue({ type: "text", text: "First" });
    await run();
    expect(calls).toMatchObject([
      {
        claims: [chatRole, { ...tableRole, role: "user" }],
        databaseEditorWorkspaces: ["table"],
        level: "user",
        chatTaskAuthorization: {
          userClaims: [chatRole, tableRole],
          databaseEditorWorkspaces: [],
        },
      },
      { claims: [chatRole], chatTaskAuthorization: { userClaims: [chatRole] } },
    ]);
    expect(mocks.client.mock.calls[1]?.[2]).toEqual({
      currentClaims: "admin",
      databaseEditorWorkspaces: ["table"],
    });
  });
  it("keeps an incoming user-only grant and its editor read restriction across native delegation", async () => {
    const userClaims = [chatRole, { ...tableRole, role: "user" as const }];
    const databaseEditorWorkspaces = ["table"];
    mocks.claims.mockResolvedValue([chatRole, tableRole]);
    const grants: unknown[] = [];
    mocks.tools.mockImplementation(async () => {
      const { authorizeTools } = mocks.session.mock.lastCall![3];
      grants.push((await authorizeTools("user")).chatTaskAuthorization);
      return {};
    });
    queue({ type: "text", text: "Delegate" });
    await run(undefined, {
      ...task.parameters,
      userClaims,
      databaseEditorWorkspaces,
    });
    expect(grants).toEqual([{ userClaims, databaseEditorWorkspaces }]);
  });
  it("retains a delegated editor's restriction even after another job has been queued as a user", async () => {
    const parameters = {
      ...task.parameters,
      databaseEditorWorkspaces: ["table"],
      userClaims: [chatRole, { ...tableRole, role: "user" as const }],
    };
    mocks.claims.mockResolvedValue(parameters.userClaims);
    queue({ type: "text", text: "First" });
    await run(undefined, parameters);
    expect(mocks.client.mock.calls[0]?.[1]).toEqual([chatRole]);
  });
  it("rechecks the receiving role and the sender's delegation grant during a handoff", async () => {
    const sender = {
      ...mocks.roles[0],
      toolDelegation: { active: true, scope: "user" },
    };
    const role = { ...mocks.roles[0], id: "expert-role" };
    let activeSender = sender;
    let activeRole = role;
    mocks.getAgent.mockImplementation(async (id) =>
      id === "expert"
        ? { id, workspaceId: "table", roles: [activeRole] }
        : { id, workspaceId: "chat", roles: [activeSender] },
    );
    mocks.select.mockResolvedValue(role);
    chat.getArray("messages").push([
      {
        id: "handoff",
        role: "assistant",
        metadata: { roleId: sender.id },
        parts: [
          {
            type: "data-agentHandoff",
            data: { agentId: "expert", agentName: "Expert", context: "Check" },
          },
        ],
      },
    ]);
    task.parameters.retry = true;
    const checks: unknown[] = [];
    mocks.tools.mockImplementation(async () => {
      const { actingAgentId, authorizeTools } = mocks.session.mock.lastCall![3];
      checks.push(actingAgentId, await authorizeTools("user"));
      activeRole = { ...role, databaseMounts: [] };
      await expect(authorizeTools()).rejects.toThrow("NOT_AUTHORIZED");
      activeRole = role;
      mocks.claims.mockResolvedValueOnce([chatRole]);
      await expect(authorizeTools()).rejects.toThrow("NOT_AUTHORIZED");
      activeSender = {
        ...sender,
        toolDelegation: { active: true, scope: "workspace" },
      };
      await expect(authorizeTools()).rejects.toThrow(
        "AGENT_HANDOFF_UNAVAILABLE",
      );
      return {};
    });
    await run();
    expect(checks).toMatchObject([
      "expert",
      {
        claims: [chatRole, { ...tableRole, role: "user" }],
        level: "user",
        chatTaskAuthorization: { userClaims: [chatRole, tableRole] },
      },
    ]);
  });
  it.each([
    "removed membership",
    "banned account",
    "removed participant",
    "role lookup failed",
  ])(
    "rejects a queued request before consuming its draft for %s",
    async (reason) => {
      if (reason === "removed membership")
        mocks.claims.mockResolvedValue([tableRole]);
      if (reason === "banned account")
        mocks.getUserById.mockResolvedValue({
          data: { user: { id: "user", banned_until: "2099-01-01T00:00:00Z" } },
        });
      if (reason === "removed participant")
        mocks.allowedUsers.mockResolvedValue(["other"]);
      if (reason === "role lookup failed")
        mocks.claims.mockRejectedValue(new Error("internal auth detail"));
      chat.getMap("state").set("generationId", task.id);
      chat.getMap("state").set("type", "queued");
      queue({ type: "text", text: "Unprocessed" });
      await expect(run()).rejects.toThrow("NOT_AUTHORIZED");
      expect(chat.getMap("state").get("error")).toBe("NOT_AUTHORIZED");
      expect(getChatCurrentMessageBatch(current).length).toBe(1);
      expect(mocks.session).not.toHaveBeenCalled();
      expect(mocks.stream).not.toHaveBeenCalled();
    },
  );
  it("does not let a stale retry overwrite a newer generation", async () => {
    task.parameters.retry = true;
    chat.getMap("state").set("generationId", "newer-generation");
    chat.getMap("state").set("type", "queued");
    await run();
    expect(mocks.stream).not.toHaveBeenCalled();
    expect(chat.getMap("state").get("generationId")).toBe("newer-generation");
    expect(chat.getMap("state").get("type")).toBe("queued");
  });
  it("retries stored history without duplicating the user message or consuming queued drafts", async () => {
    task.parameters.retry = true;
    const original = {
      id: "original",
      role: "user",
      parts: [{ type: "text", text: "Question" }],
    };
    chat.getArray("messages").push([original]);
    queue({ type: "text", text: "Do not send this draft" });
    const before = getChatCurrentMessageBatch(current).toArray();
    await run();
    expect(mocks.convert).toHaveBeenCalledWith([original]);
    expect(mocks.stream).toHaveBeenCalledTimes(1);
    expect(
      getChat(chat)
        .messages?.toArray()
        .filter((message) => message.role === "user"),
    ).toEqual([original]);
    expect(getChatCurrentMessageBatch(current).toArray()).toEqual(before);
    expect(chat.getMap("state").get("type")).toBe("idle");
  });
  it("retries a stored web download using a preview and the original tool call", async () => {
    task.parameters.retry = true;
    const path = "/this_conversation/web/example.com/cards.json";
    const content = "x".repeat(10_485_761);
    const part = {
      type: "tool-web-fetch",
      toolCallId: "download",
      state: "output-available",
      input: { url: "https://example.com/cards.json" },
      output: { ok: true, file: { path }, path, content },
    };
    chat
      .getArray("messages")
      .push([{ id: "stored", role: "assistant", parts: [part] }]);
    const ai = await vi.importActual<typeof import("ai")>("ai");
    mocks.convert.mockImplementation(ai.convertToModelMessages);
    mocks.realUIStream = true;
    mocks.stream.mockResolvedValueOnce({
      usage: Promise.resolve({}),
      stream: new ReadableStream({
        start(controller) {
          controller.enqueue({ type: "text-start", id: "answer" });
          controller.enqueue({
            type: "text-delta",
            id: "answer",
            delta: "Continued",
          });
          controller.enqueue({ type: "text-end", id: "answer" });
          controller.close();
        },
      }),
    });
    await run();
    const messages = mocks.stream.mock.calls[0]![0].messages;
    const result = messages.find(
      (message: { role: string }) => message.role === "tool",
    ).content[0];
    expect(result).toMatchObject({
      toolName: "web-fetch",
      toolCallId: "download",
      output: {
        type: "json",
        value: {
          path,
          content: content.slice(0, 10_000),
          nextOffset: 10_000,
          totalLength: content.length,
        },
      },
    });
    expect(chat.getArray("messages").toArray()).toMatchObject([
      {
        id: "stored",
        parts: [
          { toolCallId: "download", output: result.output.value },
          { type: "text", text: "Continued" },
        ],
      },
    ]);
    expect(part.output.content).toBe(content);
    expect(chat.getMap("state").get("type")).toBe("idle");
  });
  it("bounds stored chat reads before retry and preserves pagination on subsequent turns", async () => {
    task.parameters.retry = true;
    const message = {
      id: "latest",
      role: "assistant",
      parts: [{ type: "text", text: "Last answer" }],
    };
    const previousPage = {
      messages: [message],
      state: { type: "idle" },
      truncated: true,
      nextBefore: 42,
      total: 43,
    };
    const legacy = {
      messages: [
        {
          role: "assistant",
          parts: [
            {
              type: "tool-platform_chat_read",
              output: { messages: ["nested content".repeat(100_000)] },
            },
          ],
        },
      ],
    };
    const call = {
      type: "tool-platform_chat_read",
      state: "output-available",
      toolCallId: "old",
      input: { agentId: "agent", activityId: "other" },
      output: legacy,
    };
    chat.getArray("messages").push([
      {
        id: "saved",
        role: "assistant",
        parts: [
          call,
          {
            ...call,
            type: "dynamic-tool",
            toolName: "platform_chat_read",
            toolCallId: "page",
            output: previousPage,
          },
        ],
      },
    ]);
    const ai = await vi.importActual<typeof import("ai")>("ai");
    mocks.convert.mockImplementation(ai.convertToModelMessages);
    await run();
    const [old, page] = mocks.convert.mock.calls[0]![0][0].parts;
    expect(old.output).toEqual({ status: "history_omitted", total: 1 });
    expect(page.output).toEqual(previousPage);
    const prompt = JSON.stringify(mocks.stream.mock.calls[0]![0].messages);
    expect(prompt).not.toContain("nested content");
    expect(prompt).toContain("Last answer");
    expect(legacy.messages[0]?.parts[0]?.output.messages[0]).toContain(
      "nested content",
    );
  });

  it("repairs interrupted historical input before continuing, without replaying its reasoning", async () => {
    chat.getArray("messages").push([
      {
        id: "old",
        role: "assistant",
        parts: [
          { type: "step-start" },
          {
            type: "reasoning",
            text: "",
            state: "done",
            providerMetadata: { openai: { itemId: "rs_missing" } },
          },
          {
            type: "tool-platform_agent_create",
            toolCallId: "create",
            state: "input-streaming",
            input: { agent: { name: "Demo" } },
          },
        ],
      },
    ]);
    queue({ type: "text", text: "weiter" });
    await run();
    const history = mocks.convert.mock.calls[0]![0];
    expect(history[0].parts).toEqual([
      { type: "step-start" },
      expect.objectContaining({ state: "output-error" }),
    ]);
    expect(getChat(chat).messages?.toArray()[0]).toEqual(history[0]);
    expect(chat.getMap("state").get("type")).toBe("idle");
  });

  it("marks a silently truncated stream as an error instead of leaving the tool running", async () => {
    mocks.messages = [
      {
        id: "partial",
        role: "assistant",
        parts: [
          {
            type: "reasoning",
            text: "",
            state: "done",
            providerMetadata: { openai: { itemId: "rs_missing" } },
          },
          {
            type: "tool-platform_agent_create",
            toolCallId: "create",
            state: "input-streaming",
            input: { agent: { name: "Demo" } },
          },
        ],
      },
    ];
    queue({ type: "text", text: "create demo" });
    await expect(run()).rejects.toThrow("TOOL_INPUT_INTERRUPTED");
    expect(getChat(chat).messages?.toArray().at(-1)?.parts).toEqual([
      expect.objectContaining({ state: "output-error" }),
    ]);
    expect(chat.getMap("state").get("type")).toBe("error");
  });

  it("keeps partial text without wrongly reporting a tool input failure", async () => {
    mocks.messages = [
      {
        id: "partial",
        role: "assistant",
        parts: [
          {
            type: "text",
            text: "Started",
            state: "streaming",
            providerMetadata: { openai: { itemId: "msg_lost" } },
          },
        ],
      },
    ];
    queue({ type: "text", text: "continue" });
    await expect(run()).rejects.toThrow("An error occurred.");
    expect(getChat(chat).messages?.toArray().at(-1)?.parts).toEqual([
      { type: "text", text: "Started", state: "done" },
    ]);
  });

  it("turns queued text and attachments into messages and publishes usage and activity state", async () => {
    queue({
      type: "text",
      text: "Question",
      thinking: true,
      files: [
        { path: "a.txt", name: "a.txt", file: true, type: "text/plain" },
        { path: "folder", name: "Folder", folder: true },
      ],
    });
    await run();
    const messages = getChat(chat).messages!.toArray();
    expect(messages[0]).toMatchObject({
      role: "user",
      parts: [
        { type: "text", text: "Question" },
        { type: "data-file", data: { type: "text/plain", url: "a.txt" } },
        { type: "data-file", data: { type: "application/octet-stream" } },
      ],
    });
    expect(messages[1]).toMatchObject({
      metadata: {
        roleId: "role",
        roleName: "Writer",
        thinking: true,
        usage: { inputTokens: 10, outputTokens: 5 },
      },
    });
    expect(mocks.stream).toHaveBeenCalledWith(
      expect.objectContaining({
        instructions: "Write",
        model: { id: "override" },
      }),
    );
    expect(getChat(chat).state!.get("type")).toBe("idle");
    expect(activity()).toMatchObject({
      id: "activity",
      state: "success",
      label: "Question",
    });
    expect(mocks.dispose).toHaveBeenCalledTimes(4);
  });
  it("allows tool use past five steps and stops at twenty", async () => {
    queue({ type: "text", text: "Use the tools" });
    await run();
    const { stopWhen } = mocks.stream.mock.lastCall![0];
    for (let count = 1; count <= 20; count++) {
      expect(await stopWhen({ steps: Array(count) })).toBe(count === 20);
    }
  });
  it("finishes an empty queue without contacting a model", async () => {
    await run();
    expect(mocks.stream).not.toHaveBeenCalled();
    expect(activity()?.state).toBe("success");
    expect(mocks.dispose).toHaveBeenCalledTimes(3);
  });
  it("handles blank text, absent role overrides and streams without messages", async () => {
    queue({ type: "text" });
    mocks.messages = [];
    mocks.select.mockResolvedValue({ id: "role", prompt: "" });
    await run();
    expect(getChat(chat).messages!.toArray()[0]!.parts).toEqual([
      { type: "text", text: "" },
    ]);
    expect(mocks.stream.mock.lastCall![0].model).toEqual({ id: "default" });
    expect(activity()?.state).toBe("success");
  });
  it.each([
    new Error("remote failure"),
    "string failure",
    new DOMException("cancelled", "AbortError"),
  ])(
    "publishes model failure or cancellation %s and disposes all sessions",
    async (error) => {
      queue({ type: "text", text: "Question" });
      mocks.stream.mockRejectedValue(error);
      if ((error as any).name === "AbortError") {
        await run();
        expect(getChat(chat).state!.get("type")).toBe("idle");
        expect(activity()?.state).toBe("idle");
      } else {
        await expect(run()).rejects.toBe(error);
        expect(getChat(chat).state!.getObject()).toMatchObject({
          type: "error",
          error: error instanceof Error ? error.message : error,
        });
        expect(activity()?.state).toBe("error");
      }
      expect(mocks.dispose).toHaveBeenCalledTimes(4);
    },
  );
  it("propagates errors from the UI stream instead of reporting success", async () => {
    queue({ type: "text", text: "Question" });
    mocks.streamError = new Error("invalid stream");
    await expect(run()).rejects.toThrow("invalid stream");
    expect(activity()?.state).toBe("error");
  });
  it("waits for every tool approval before resuming generation", async () => {
    getChat(chat).messages!.push([
      {
        id: "assistant",
        role: "assistant",
        metadata: { thinking: true },
        parts: [
          {
            type: "tool-first",
            toolCallId: "first",
            state: "approval-requested",
            input: {},
            approval: { id: "a" },
          },
          {
            type: "tool-second",
            toolCallId: "second",
            state: "approval-requested",
            input: {},
            approval: { id: "b" },
          },
        ],
      } as any,
    ]);
    queue({ type: "tool-approval", approvalId: "a", approved: true });
    queue({ type: "tool-approval", approvalId: "b", approved: false });
    await run();
    expect(mocks.stream).toHaveBeenCalledOnce();
    expect(mocks.select.mock.lastCall![2].thinking).toBe(true);
    expect(getChat(chat).messages!.toArray()[0]!.parts).toMatchObject([
      { state: "approval-responded", approval: { approved: true } },
      { state: "approval-responded", approval: { approved: false } },
    ]);
  });
  it("keeps an activity idle when the generated response requests tool approval", async () => {
    queue({ type: "text", text: "Question" });
    mocks.messages = [
      {
        id: "answer",
        role: "assistant",
        parts: [
          {
            type: "tool-first",
            toolCallId: "first",
            state: "approval-requested",
            input: {},
            approval: { id: "approval" },
          },
        ],
      },
    ];
    await run();
    expect(activity()?.state).toBe("idle");
  });
});

it.each(["allowed", "unmounted", "denied", "local"])(
  "resolves attachment references only through current mounts and read access (%s)",
  async (mode) => {
    const storage = {
      type: "documentRepository",
      workspaceId: "workspace",
      documentRepositoryId: "repo",
    };
    const attachment =
      mode === "local" ? undefined : { storage, agentPath: "docs/file.txt" };
    mocks.repositories.mockResolvedValue([
      {
        id: "repo",
        workspaceId: "workspace",
        identifier: "docs",
        name: "Documents",
      },
    ]);
    if (mode !== "unmounted")
      mocks.roles[0].documentRepositoryMounts = [
        {
          mount: "docs",
          pathRepository: "",
          documentRepositoryIdentifier: "docs",
          permission: "read",
        },
      ];
    if (mode === "denied")
      mocks.storageAccess.mockRejectedValue(new Error("access revoked"));
    queue({
      type: "text",
      text: "Read file",
      files: [
        {
          file: true,
          path: "file.txt",
          name: "file.txt",
          type: "text/plain",
          attachment,
        },
      ],
    });
    let reference: any;
    mocks.load.mockImplementation(async (messages, _session, options) => {
      reference = await options.resolveReference({
        url: "file.txt",
        name: "file.txt",
        attachment,
      });
      return messages;
    });
    await run();
    if (mode === "allowed") {
      expect(reference.agentPath).toBe("docs/file.txt");
      expect(reference.storageSession.storage).toEqual(storage);
    } else expect(reference).toBeUndefined();
    expect(mocks.storageAccess).toHaveBeenCalledTimes(
      ["allowed", "denied"].includes(mode) ? 1 : 0,
    );
    if (mode === "allowed")
      expect(mocks.storageAccess).toHaveBeenCalledWith(
        storage,
        "read",
        expect.any(Object),
      );
    expect(mocks.repositories).toHaveBeenCalledTimes(mode === "local" ? 0 : 1);
  },
);

it("rejects approval resumption when its original agent role has been removed", async () => {
  getChat(chat).messages!.push([
    {
      id: "assistant",
      role: "assistant",
      metadata: { roleId: "removed-role" },
      parts: [
        {
          type: "tool-first",
          toolCallId: "call",
          state: "approval-requested",
          input: {},
          approval: { id: "approval" },
        },
      ],
    } as any,
  ]);
  queue({ type: "tool-approval", approvalId: "approval", approved: true });
  await expect(run()).rejects.toThrow("Agent role no longer available");
  expect(mocks.stream).not.toHaveBeenCalled();
  expect(mocks.select).not.toHaveBeenCalled();
  expect(activity()?.state).toBe("error");
});

// The retired draft worker was removed; exercise cancellation on the live worker.
it("stops before claiming another queued draft and preserves the partial answer", async () => {
  queue({ type: "text", text: "First" });
  queue({ type: "text", text: "Next draft" });
  const controller = new AbortController();
  mocks.stream.mockImplementationOnce(async () => {
    controller.abort();
    return {
      stream: {},
      usage: Promise.resolve({ inputTokens: 1, outputTokens: 1 }),
    };
  });
  await run(controller.signal);
  expect(mocks.stream).toHaveBeenCalledOnce();
  expect(getChatCurrentMessageBatch(current).length).toBe(1);
  expect(getChat(chat).messages?.toArray().at(-1)?.parts).toEqual([
    { type: "text", text: "Answer" },
  ]);
  expect(activity()?.state).toBe("running");
  expect(getChat(chat).state!.get("type")).toBe("aborting");
});

it("preserves the first draft when cancellation arrives during initial synchronization", async () => {
  queue({ type: "text", text: "Unprocessed" });
  const controller = new AbortController();
  mocks.sync.mockImplementationOnce(async () => {
    controller.abort();
  });
  await run(controller.signal);
  expect(getChatCurrentMessageBatch(current).length).toBe(1);
  expect(getChat(chat).messages!.length).toBe(0);
  expect(mocks.stream).not.toHaveBeenCalled();
});

it("preserves approval responses when cancelled while flushing an earlier response", async () => {
  getChat(chat).messages!.push([
    {
      id: "assistant",
      role: "assistant",
      parts: ["a", "b"].map((id) => ({
        type: "tool-first",
        toolCallId: id,
        state: "approval-requested",
        input: {},
        approval: { id },
      })),
    } as any,
  ]);
  queue({ type: "tool-approval", approvalId: "a", approved: true });
  queue({ type: "tool-approval", approvalId: "b", approved: true });
  const controller = new AbortController();
  mocks.sync
    .mockResolvedValueOnce(undefined)
    .mockResolvedValueOnce(undefined)
    .mockResolvedValueOnce(undefined)
    .mockImplementationOnce(async () => {
      controller.abort();
    });
  await run(controller.signal);
  expect(getChatCurrentMessageBatch(current).toArray()).toMatchObject([
    { content: { approvalId: "b" } },
  ]);
  expect(getChat(chat).messages!.get(0).parts).toMatchObject([
    { state: "approval-responded" },
    { state: "approval-requested" },
  ]);
  expect(mocks.stream).not.toHaveBeenCalled();
});

describe("chat worker approval continuation", () => {
  it("processes queued text and resumes after the generated tool request is approved", async () => {
    queue({ type: "text", text: "Question" });
    queue({ type: "tool-approval", approvalId: "approval", approved: true });
    const answer = mocks.messages;
    const request = {
      id: "tool-request",
      role: "assistant",
      parts: [
        {
          type: "tool-first",
          toolCallId: "first",
          state: "approval-requested",
          input: {},
          approval: { id: "approval" },
        },
      ],
    };
    const streamResult = () => ({
      stream: {},
      usage: Promise.resolve({ inputTokens: 10, outputTokens: 5 }),
    });
    mocks.stream
      .mockImplementationOnce(async () => {
        mocks.messages = [request];
        return streamResult();
      })
      .mockImplementationOnce(async () => {
        mocks.messages = answer;
        return streamResult();
      });

    await run();

    expect(mocks.stream).toHaveBeenCalledTimes(2);
    expect(mocks.select).toHaveBeenCalledTimes(1);
    expect(mocks.stream.mock.lastCall![0].messages.at(-1)).toMatchObject({
      role: "assistant",
      parts: [
        {
          type: "tool-first",
          state: "approval-responded",
          approval: { id: "approval", approved: true },
        },
      ],
    });
    expect(getChatCurrentMessageBatch(current).toArray()).toEqual([]);
    expect(getChat(chat).messages!.toArray().at(-1)).toMatchObject(answer[0]);
    expect(activity()?.state).toBe("success");
  });
});

it.each(["lease-lost", "new-generation"])(
  "ignores a late model result after %s",
  async (reason) => {
    queue({ type: "text", text: "First" });
    queue({ type: "text", text: "Waiting" });
    const controller = new AbortController();
    mocks.stream.mockImplementationOnce(async () => {
      if (reason === "lease-lost")
        controller.abort(new Error("TASK_LEASE_LOST"));
      else {
        chat.getMap("state").set("generationId", "new-generation");
        chat.getMap("state").set("type", "queued");
      }
      return {
        stream: {},
        usage: Promise.resolve({ inputTokens: 1, outputTokens: 1 }),
      };
    });
    await run(controller.signal);
    expect(
      getChat(chat)
        .messages!.toArray()
        .some((message) => message.id === "answer"),
    ).toBe(false);
    expect(getChatCurrentMessageBatch(current).length).toBe(1);
    expect(getChat(chat).state!.get("type")).toBe(
      reason === "new-generation" ? "queued" : "generating",
    );
    if (reason === "new-generation")
      expect(getChat(chat).state!.get("generationId")).toBe("new-generation");
  },
);

it("resumes approved platform tools from immutable stored messages through the real SDK stream", async () => {
  mocks.realUIStream = true;
  chat.getArray("messages").push([
    {
      id: "tool-request",
      role: "assistant",
      metadata: { roleId: "role" },
      parts: [
        {
          type: "tool-platform_repository_create",
          toolCallId: "create",
          state: "approval-requested",
          input: { repository: { name: "Demo" } },
          approval: { id: "approval" },
        },
      ],
    },
  ]);
  queue({ type: "tool-approval", approvalId: "approval", approved: true });
  let saved: any;
  mocks.stream.mockImplementationOnce(async () => {
    saved = chat.getArray<any>("messages").get(0);
    const freeze = (value: any) => {
      if (value && typeof value === "object") {
        Object.values(value).forEach(freeze);
        Object.freeze(value);
      }
    };
    freeze(saved);
    return {
      usage: Promise.resolve({ inputTokens: 1, outputTokens: 1 }),
      stream: new ReadableStream({
        start(controller) {
          for (const chunk of [
            { type: "start", messageId: "tool-request" },
            {
              type: "tool-output-available",
              toolCallId: "create",
              output: { documentRepositoryId: "created" },
            },
            { type: "text-start", id: "text" },
            { type: "text-delta", id: "text", delta: "Created" },
            { type: "text-end", id: "text" },
            { type: "finish" },
          ])
            controller.enqueue(chunk);
          controller.close();
        },
      }),
    };
  });
  await run();
  expect(getChat(chat).state?.get("type")).toBe("idle");
  expect(getChat(chat).messages?.toArray().at(-1)?.parts).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        type: "tool-platform_repository_create",
        state: "output-available",
        output: { documentRepositoryId: "created" },
      }),
      expect.objectContaining({ type: "text", text: "Created" }),
    ]),
  );
  expect(saved.parts[0].state).toBe("approval-responded");
});

it("streams routing and answer compression markers through the same persisted SDK message", async () => {
  mocks.realUIStream = true;
  mocks.model.mockImplementation((id, context) => ({
    id,
    onCompression: context.onCompression,
  }));
  mocks.select.mockImplementationOnce(async (_agent, _messages, { model }) => {
    model.onCompression({ id: "routing", state: "pending" });
    model.onCompression({ id: "routing", state: "completed" });
    return {
      id: "role",
      name: "Writer",
      prompt: "Write",
      modelIdentifierOverride: "override",
    };
  });
  mocks.stream.mockImplementationOnce(async ({ model }) => {
    model.onCompression({ id: "answer-compression", state: "pending" });
    await vi.waitFor(() =>
      expect(getChat(chat).messages?.toArray().at(-1)?.parts).toContainEqual({
        type: "data-contextCompression",
        id: "answer-compression",
        data: { state: "pending" },
      }),
    );
    model.onCompression({ id: "answer-compression", state: "completed" });
    return {
      usage: Promise.resolve({ inputTokens: 1, outputTokens: 1 }),
      stream: new ReadableStream({
        start(controller) {
          controller.enqueue({ type: "text-start", id: "text" });
          controller.enqueue({
            type: "text-delta",
            id: "text",
            delta: "Continued answer",
          });
          controller.enqueue({ type: "text-end", id: "text" });
          controller.enqueue({ type: "finish" });
          controller.close();
        },
      }),
    };
  });
  queue({ type: "text", text: "Continue" });
  await run();
  const messages = getChat(chat).messages!.toArray();
  expect(messages).toHaveLength(2);
  expect(messages[0]?.parts).toContainEqual(
    expect.objectContaining({ type: "text", text: "Continue" }),
  );
  expect(messages[1]?.parts).toEqual([
    {
      type: "data-contextCompression",
      id: "routing",
      data: { state: "completed" },
    },
    {
      type: "data-contextCompression",
      id: "answer-compression",
      data: { state: "completed" },
    },
    expect.objectContaining({ type: "text", text: "Continued answer" }),
  ]);
  expect(messages[1]?.metadata).toMatchObject({
    roleId: "role",
    roleName: "Writer",
  });
});

it.each([
  "CONTEXT_COMPRESSION_FAILED",
  "CONTEXT_BUDGET_EXCEEDED",
  "private provider detail",
])(
  "keeps recognized compression errors through the real SDK stream: %s",
  async (code) => {
    mocks.realUIStream = true;
    mocks.realProviderStream = true;
    mocks.stream.mockResolvedValueOnce({
      usage: Promise.resolve({ inputTokens: 0, outputTokens: 0 }),
      stream: new ReadableStream({
        start(controller) {
          controller.enqueue({ type: "error", error: new Error(code) });
          controller.close();
        },
      }),
    });
    queue({ type: "text", text: "Continue" });
    const expected = code.startsWith("CONTEXT_") ? code : "An error occurred.";
    await expect(run()).rejects.toThrow(expected);
    expect(getChat(chat).state!.getObject()).toMatchObject({
      type: "error",
      error: expected,
    });
  },
);

describe("background voice messages", () => {
  const voice = { path: "clip.webm", duration: 21, peaks: [0.2, 1] };
  function send(signal = new AbortController().signal) {
    const parameters = { ...task.parameters, voice, thinking: true };
    return run(signal, parameters);
  }
  beforeEach(() => {
    mocks.processingTask.mockResolvedValue({
      type: "transcribe",
      parameters: { path: voice.path },
      requiredCapabilities: ["transcriber:model"],
    });
    mocks.content.mockResolvedValue({
      type: "transcript",
      textOverride: "My question",
      segments: [],
    });
  });
  it("limits the transcription task and rechecks permissions after transcription", async () => {
    const readOnly = { ...tableRole, role: "user" };
    mocks.claims
      .mockResolvedValueOnce([chatRole, tableRole])
      .mockResolvedValueOnce([chatRole, readOnly]);
    await send();
    expect(mocks.processingTask).toHaveBeenCalledWith(
      expect.objectContaining({ userClaims: [chatRole, tableRole] }),
      expect.anything(),
    );
    expect(mocks.session.mock.calls[0]![3].userClaims).toEqual([chatRole]);
  });
  it("publishes a playable recording before transcription, then sends its text without consuming another draft", async () => {
    const deferred = Promise.withResolvers<void>();
    mocks.runTranscription.mockReturnValue(deferred.promise);
    queue({ type: "text", text: "Keep my draft" });
    const finished = send();
    await vi.waitFor(() => expect(mocks.runTranscription).toHaveBeenCalled());
    expect(getChat(chat).messages?.toArray()[0]?.parts).toEqual([
      { type: "data-voice", data: voice },
    ]);
    expect(mocks.stream).not.toHaveBeenCalled();
    deferred.resolve();
    await finished;
    expect(getChat(chat).messages?.toArray()[0]?.parts).toEqual([
      { type: "data-voice", data: voice },
      { type: "text", text: "My question" },
    ]);
    expect(getChatCurrentMessageBatch(current).length).toBe(1);
    expect(mocks.runTranscription).toHaveBeenCalledWith(
      "transcribe",
      { path: voice.path, voiceMessage: true },
      ["transcriber:model"],
      expect.objectContaining({
        chat: { agentId: "agent", activityId: "activity" },
      }),
    );
    expect(mocks.stream).toHaveBeenCalledTimes(1);
  });
  it.each([
    "missing transcriber",
    "worker failure",
    "missing transcript",
    "silence",
  ])(
    "preserves the recording and retries %s without a second message",
    async (kind) => {
      if (kind === "missing transcriber")
        mocks.processingTask.mockRejectedValueOnce(
          new TranscriberConfigurationError("TRANSCRIBER_NOT_FOUND"),
        );
      if (kind === "worker failure")
        mocks.runTranscription.mockRejectedValueOnce(new Error("failed"));
      if (kind === "missing transcript")
        mocks.content.mockResolvedValueOnce(undefined);
      if (kind === "silence")
        mocks.content.mockResolvedValueOnce({
          type: "transcript",
          segments: [],
        });
      await expect(send()).rejects.toThrow(
        kind === "missing transcriber"
          ? "TRANSCRIBER_NOT_FOUND"
          : kind === "silence"
            ? "VOICE_NO_SPEECH"
            : "VOICE_TRANSCRIPTION_FAILED",
      );
      expect(mocks.stream).not.toHaveBeenCalled();
      expect(getChat(chat).messages?.length).toBe(1);
      mocks.docs = [chat, current];
      task.parameters.retry = true;
      chat.getMap("state").set("type", "queued");
      await run();
      expect(
        getChat(chat)
          .messages?.toArray()
          .filter((m) => m.role === "user"),
      ).toHaveLength(1);
      expect(getChat(chat).messages?.toArray()[0]?.parts.at(-1)).toEqual({
        type: "text",
        text: "My question",
      });
    },
  );
  it("honors cancellation before a late transcript is sent", async () => {
    const controller = new AbortController();
    mocks.runTranscription.mockImplementationOnce(() => {
      controller.abort();
      throw controller.signal.reason;
    });
    await send(controller.signal);
    expect(mocks.stream).not.toHaveBeenCalled();
    expect(getChat(chat).messages?.toArray()[0]?.parts).toHaveLength(1);
  });
});

describe("attachments still processing at submission", () => {
  const storage = {
    type: "activity",
    agentId: "agent",
    activityId: "activity",
  } as const;
  const job = (path: string, state = "pending") => ({
    id: path,
    type: path.endsWith(".wav") ? "transcribe" : "process-file",
    state,
    parameters: { storage, path },
  });
  beforeEach(async () => {
    const { loadMessageFiles } = await vi.importActual<
      typeof import("../packages/database/src/chat/loadMessageFiles")
    >("../packages/database/src/chat/loadMessageFiles");
    mocks.load.mockImplementation(loadMessageFiles);
    const files = ["nested/report.pdf", "audio.wav"].map((path) => ({
      file: true,
      path,
      name: path,
      type: path.endsWith(".pdf") ? "application/pdf" : "audio/wav",
    }));
    queue({ type: "text", text: "", files });
    taskQueue.getArray("tasks").push(files.map((file) => job(file.path)));
    mocks.content.mockImplementation(async (path) => ({
      type: "markdown",
      current: "from " + path,
    }));
  });
  it("publishes the message, waits for every attachment and reads its finished content exactly once", async () => {
    const jobs = taskQueue.getArray("tasks");
    jobs.push([
      job("unrelated.pdf"),
      {
        ...job("nested/report.pdf", "error"),
        parameters: {
          storage: { ...storage, activityId: "other" },
          path: "nested/report.pdf",
        },
      },
    ]);
    const running = run();
    await vi.waitFor(() => expect(mocks.load).toHaveBeenCalledOnce());
    expect(
      getChat(chat)
        .messages!.toArray()[0]
        ?.parts.filter((part) => part.type === "data-file"),
    ).toHaveLength(2);
    expect(mocks.content).not.toHaveBeenCalled();
    taskQueue.transact(() => {
      jobs.delete(0);
      jobs.insert(0, [job("nested/report.pdf", "finished")]);
    });
    await vi.waitFor(() => expect(mocks.content).toHaveBeenCalledTimes(1));
    expect(mocks.convert).not.toHaveBeenCalled();
    taskQueue.transact(() => {
      jobs.delete(1);
      jobs.insert(1, [job("audio.wav", "finished")]);
    });
    await running;
    expect(mocks.convert.mock.calls[0]?.[0][0].parts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          text: expect.stringContaining("from nested/report.pdf"),
        }),
        expect.objectContaining({
          text: expect.stringContaining("from audio.wav"),
        }),
      ]),
    );
    expect(mocks.stream).toHaveBeenCalledOnce();
  });
  it("keeps a failed message for retry and does not generate an answer without the attachment", async () => {
    const jobs = taskQueue.getArray("tasks");
    const running = run();
    await vi.waitFor(() => expect(mocks.load).toHaveBeenCalledOnce());
    taskQueue.transact(() => {
      jobs.delete(0, 2);
      jobs.push([
        job("nested/report.pdf", "error"),
        job("audio.wav", "finished"),
      ]);
    });
    await expect(running).rejects.toThrow("CHAT_FILE_PROCESSING_FAILED");
    expect(mocks.stream).not.toHaveBeenCalled();
    jobs.push([job("nested/report.pdf", "finished")]);
    mocks.docs = [chat, current];
    task.parameters.retry = true;
    chat.getMap("state").set("type", "queued");
    await run();
    expect(
      getChat(chat)
        .messages!.toArray()
        .filter((message) => message.role === "user"),
    ).toHaveLength(1);
    expect(mocks.stream).toHaveBeenCalledOnce();
  });
  it("reports a timeout even when an attachment starts waiting after the deadline", async () => {
    const { waitForFileProcessing } =
      await import("../packages/realtime/src/documents/storage/waitForFileProcessing.ts");
    const controller = new AbortController();
    const waiting = waitForFileProcessing(
      taskQueue,
      storage,
      "audio.wav",
      controller.signal,
    );
    controller.abort(new DOMException("Timeout", "TimeoutError"));
    await expect(waiting).rejects.toThrow("CHAT_FILE_PROCESSING_TIMEOUT");
    await expect(
      waitForFileProcessing(taskQueue, storage, "audio.wav", controller.signal),
    ).rejects.toThrow("CHAT_FILE_PROCESSING_TIMEOUT");
    expect(taskQueue.getArray("tasks").length).toBe(2);
  });
  it("stops waiting when the chat is cancelled and leaves both upload jobs pending", async () => {
    const controller = new AbortController();
    const running = run(controller.signal);
    await vi.waitFor(() => expect(mocks.load).toHaveBeenCalledOnce());
    controller.abort();
    await running;
    expect(mocks.stream).not.toHaveBeenCalled();
    expect(taskQueue.getArray("tasks").toArray()).toEqual([
      job("nested/report.pdf"),
      job("audio.wav"),
    ]);
  });
});

it.each([false, true])(
  "hands off one reply and returns queued input to the main agent (prior research: %s)",
  async (research) => {
    const role = {
      ...mocks.roles[0],
      toolDelegation: { active: true, scope: "workspace" },
    };
    const expert = {
      id: "expert",
      name: "Expert",
      description: "",
      workspaceId: "chat",
      modelIdentifier: "target-model",
      modelThinking: "optional-off",
      roles: [
        {
          id: "target",
          prompt: "Target instructions",
          toolDelegation: { active: true, scope: "user" },
          documentRepositoryMounts: [],
        },
      ],
    };
    const source = {
      ...expert,
      id: "agent",
      name: "Guide",
      modelIdentifier: "routing-model",
      roles: [role],
    };
    mocks.getAgent.mockImplementation(async (id) =>
      id === expert.id ? expert : source,
    );
    const choices = [
      ...Array.from({ length: 9 }, (_, i) => ({
        id: `specialist-${i}`,
        name: `Specialist ${i}`,
        description: `Handles requests for department ${i}.`,
        workspaceId: "chat",
      })),
      expert,
    ];
    mocks.choices.mockImplementation(async ({ page }) =>
      choices.slice(page.offset, page.offset + page.limit),
    );
    mocks.select.mockImplementation(async (agent) => agent.roles[0]);
    mocks.realUIStream = mocks.realProviderStream = true;
    const ai = await vi.importActual<typeof import("ai")>("ai");
    const { MockLanguageModelV4 } = await import("ai/test");
    const { z } = await import("zod");
    mocks.convert.mockImplementation(ai.convertToModelMessages);
    mocks.stream.mockImplementation(ai.streamText);
    mocks.approval.mockResolvedValue(undefined);
    const input = { agentId: "expert", context: "Gross 703. Subtract 8." };
    const step = (toolName: string, args: Record<string, string>) => ({
      stream: ai.simulateReadableStream({
        initialDelayInMs: null,
        chunkDelayInMs: null,
        chunks: [
          {
            type: "tool-call" as const,
            toolName,
            toolCallId: toolName,
            input: JSON.stringify(args),
          },
          finish("tool-calls"),
        ],
      }),
    });
    const reply = (delta: string) => ({
      stream: ai.simulateReadableStream({
        initialDelayInMs: null,
        chunkDelayInMs: null,
        chunks: [
          { type: "text-start" as const, id: "answer" },
          { type: "text-delta" as const, id: "answer", delta },
          { type: "text-end" as const, id: "answer" },
          finish("stop"),
        ],
      }),
    });
    function finish(unified: "stop" | "tool-calls") {
      return {
        type: "finish" as const,
        finishReason: { unified, raw: unified },
        usage: {
          inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
          outputTokens: { total: 1, text: 1, reasoning: 0 },
        },
      };
    }
    const lookup = (content: string) =>
      ai.tool({
        inputSchema: z.object({ path: z.string() }),
        execute: async () => ({ ok: true, content }),
      });
    mocks.tools.mockResolvedValueOnce({
      "storage-list": lookup("report.txt"),
      "storage-read-file": lookup("37 packages of 19, deduct 8"),
      calculator: ai.tool({
        inputSchema: z.object({ expression: z.string() }),
        execute: async () => ({ ok: true, result: 703 }),
      }),
    });
    const investigation = research
      ? [
          step("storage-list", { path: "this_conversation" }),
          step("storage-read-file", { path: "this_conversation/report.txt" }),
          step("calculator", { expression: "37 * 19" }),
        ]
      : [];
    const mainModel = new MockLanguageModelV4({
      doStream: [
        ...investigation,
        step("agent-handoff", input),
        reply("Main reply"),
      ],
    });
    const expertModel = new MockLanguageModelV4({
      doStream: [reply("Expert answer 695")],
    });
    const routingModel = new MockLanguageModelV4();
    mocks.model.mockImplementation(async (id) => {
      if (id === "override")
        return withContextCompression(mainModel, async () => 32768);
      if (id === "routing-model")
        return withContextCompression(routingModel, async () => 4096);
      return withContextCompression(expertModel, async () => 4096);
    });
    queue({
      type: "text",
      text: "Do not repeat the raw history",
      thinking: true,
    });
    queue({ type: "text", text: "Follow up" });
    await run();
    expect(mocks.stream).toHaveBeenCalledTimes(3);
    expect(mainModel.doStreamCalls).toHaveLength(investigation.length + 2);
    expect(expertModel.doStreamCalls).toHaveLength(1);
    const directoryValues = choices.flatMap(({ id, name }) => [id, name]);
    const recipient = expertModel.doStreamCalls[0]!;
    const received = JSON.stringify([recipient.prompt, recipient.tools]);
    for (const value of directoryValues) expect(received).not.toContain(value);
    expect(received).not.toContain("agent-search");
    expect(received).not.toContain("agent-handoff");
    for (const { prompt, tools } of mainModel.doStreamCalls) {
      const instructions = prompt
        .filter((message) => message.role === "system")
        .map((message) => message.content)
        .join("\n");
      const definitions = JSON.stringify(tools);
      expect(definitions).not.toContain("agent-search");
      for (const value of directoryValues) {
        expect(instructions.split(JSON.stringify(value))).toHaveLength(2);
        expect(definitions).not.toContain(value);
      }
    }
    expect(mocks.stream.mock.calls[1]![0]).toMatchObject({
      instructions: "Target instructions",
      messages: [
        { role: "user", content: [{ type: "text", text: input.context }] },
      ],
      reasoning: "high",
    });
    const followUp = mocks.stream.mock.calls[2]![0];
    expect(followUp.instructions).toContain(role.prompt);
    expect(followUp.messages.slice(-2)).toEqual([
      {
        role: "assistant",
        content: [{ type: "text", text: "Expert answer 695" }],
      },
      { role: "user", content: [{ type: "text", text: "Follow up" }] },
    ]);
    expect(JSON.stringify(followUp.messages)).not.toContain("agent-handoff");
    const messages = getChat(chat).messages!.toArray();
    expect(messages).toMatchObject([
      { role: "user" },
      { role: "assistant", metadata: { roleId: "role" } },
      { role: "assistant", metadata: { roleId: "target" } },
      { role: "user" },
      { role: "assistant", metadata: { roleId: "role" } },
    ]);
    expect(
      messages[1]!.parts.filter((part) => part.type !== "step-start"),
    ).toMatchObject([
      ...(research
        ? [
            {
              type: "tool-storage-list",
              state: "output-available",
              output: { content: "report.txt" },
            },
            {
              type: "tool-storage-read-file",
              state: "output-available",
              output: { content: "37 packages of 19, deduct 8" },
            },
            {
              type: "tool-calculator",
              state: "output-available",
              output: { result: 703 },
            },
          ]
        : []),
      { type: "data-agentHandoff", data: { ...input, agentName: "Expert" } },
    ]);
    if (research)
      expect(JSON.stringify(followUp.messages)).toContain("report.txt");
    expect(getActivities(activities).activities.size).toBe(1);
    expect(activity()).toMatchObject({
      id: "activity",
      content: { type: "chat", chatbotId: "agent" },
      state: "success",
    });
    expect(getChat(chat).state!.get("type")).toBe("idle");
  },
);
