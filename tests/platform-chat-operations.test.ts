import { TranscriberConfigurationError } from "../packages/database/src/transcriber/requireTranscriber";
import { Doc } from "yjs";
import { AgentToolSession } from "../apps/realtime/src/chat/AgentToolSession";
import { beforeEach, describe, expect, it, vi } from "vitest";
const io = vi.hoisted(() => ({
  docs: new Map<string, any>(),
  permission: vi.fn(),
  ensure: vi.fn(),
  select: vi.fn(),
  inspect: vi.fn(),
  transcriber: vi.fn(),
  storageAccess: vi.fn(),
  abort: vi.fn(),
  remove: vi.fn(),
  users: vi.fn(),
  profile: vi.fn(),
  admin: vi.fn(),
  memberships: vi.fn(),
}));
vi.mock(
  "../packages/realtime/src/documents/chat/queueChat.ts",
  async (original) => ({
    ...(await original<
      typeof import("../packages/realtime/src/documents/chat/queueChat")
    >()),
    queueChat: (await import("./helpers/chat-admission")).queueChatInMemory,
  }),
);
vi.mock(
  "../packages/realtime/src/server/ServerRealtimeProvider.ts",
  async () => {
    const { Doc } = await import("yjs");
    return {
      ServerRealtimeProvider: class {
        document: any;
        constructor({ documentName }: any) {
          if (!io.docs.has(documentName)) io.docs.set(documentName, new Doc());
          this.document = io.docs.get(documentName);
        }
        async waitForSynced() {}
        async [Symbol.asyncDispose]() {}
      },
    };
  },
);
vi.mock("@schornio/aibox-database/storage/inspect", () => ({
  inspect: io.inspect,
}));
vi.mock("@schornio/aibox-database/storage/requireStorageAccess", () => ({
  requireStorageAccess: io.storageAccess,
}));
vi.mock("@schornio/aibox-database/agent/getAgentById", () => ({
  getAgentById: async () => ({
    workspaceId: "workspace",
    transcriberIdentifier: "whisper",
  }),
}));
vi.mock(
  "@schornio/aibox-database/transcriber/requireTranscriber",
  async (original) => ({
    ...(await original<
      typeof import("../packages/database/src/transcriber/requireTranscriber")
    >()),
    requireTranscriber: io.transcriber,
  }),
);
vi.mock("@schornio/aibox-database/transcriber/getTranscriberById", () => ({
  getTranscriberById: async () => ({ workspaceId: "workspace" }),
}));
vi.mock("@schornio/aibox-database/workspace/getWorkspaces", () => ({
  getWorkspaces: async () => [{ id: "workspace" }],
}));
vi.mock(
  "@schornio/aibox-database/realtime/getRealtimeDocumentPermission",
  () => ({ getRealtimeDocumentPermission: io.permission }),
);
vi.mock("@schornio/aibox-database/realtime/ensureRealtimeDocument", () => ({
  ensureRealtimeDocument: io.ensure,
}));
vi.mock(
  "../packages/realtime/src/documents/storage/selectChatFile.ts",
  async (original) => ({
    ...(await original<any>()),
    selectChatFile: io.select,
  }),
);
vi.mock(
  "../packages/realtime/src/documents/chat/abortChatGeneration.ts",
  () => ({ abortChatGeneration: io.abort }),
);
vi.mock(
  "../packages/realtime/src/documents/activity/removeActivityFromHistory.ts",
  () => ({ removeActivityFromHistory: io.remove }),
);
vi.mock("@schornio/aibox-database/user/getUsersWithWorkspaceClaim", () => ({
  getUsersWithWorkspaceClaim: io.users,
}));
vi.mock("@schornio/aibox-database/user/getUserById", () => ({
  getUserById: io.profile,
}));
vi.mock("@schornio/aibox-database/user/getUserIsAdmin", () => ({
  getUserIsAdmin: io.admin,
}));
vi.mock(
  "@schornio/aibox-database/workspace/getWorkspacesWithUserClaim",
  () => ({ getWorkspacesWithUserClaim: io.memberships }),
);
import {
  platformRegistry,
  type PlatformContext,
} from "../packages/realtime/src/platform/registry.ts";
import { addChatTools } from "../packages/realtime/src/platform/chatTools.ts";
import { addWorkflowTools } from "../packages/realtime/src/platform/workflowTools.ts";
import { addMonitoringTools } from "../packages/realtime/src/platform/monitoringTools.ts";
import { getChatDocumentName } from "../packages/realtime/src/documents/chat/_utils.ts";
import { getChatCurrentMessageDocumentName } from "../packages/realtime/src/documents/chatCurrentMessage/_utils.ts";
import { getChatCurrentMessageBatch } from "../packages/realtime/src/documents/chatCurrentMessage/getChatCurrentMessageBatch.ts";
import { getActivitiesDocumentName } from "../packages/realtime/src/documents/activity/_utils.ts";
import { getActivities } from "../packages/realtime/src/documents/activity/getActivities.ts";
import { getTaskQueue } from "../packages/realtime/src/documents/taskQueue/getTaskQueue.ts";
const userId = "11111111-1111-4111-8111-111111111111",
  activityId = "22222222-2222-4222-8222-222222222222",
  input = { agentId: "agent", activityId };
const storage = { type: "activity" as const, ...input };
const c: PlatformContext = {
  userId,
  level: "admin",
  claims: "admin",
  supabase: {} as any,
  supabaseServiceRole: {} as any,
  serverToken: "Worker test",
  websocketProvider: {} as any,
};
function execute(name: string, args: unknown = {}, context = c) {
  const r = platformRegistry(context);
  addChatTools(context, r);
  addWorkflowTools(context, r);
  addMonitoringTools(context, r);
  return r.tools.find((t) => t.name === name)!.execute(args) as Promise<any>;
}
const drafts = () =>
  getChatCurrentMessageBatch(
    io.docs.get(getChatCurrentMessageDocumentName(input)),
  );
beforeEach(() => {
  vi.clearAllMocks();
  io.docs.clear();
  io.permission.mockResolvedValue("read");
  io.select.mockResolvedValue({
    file: {
      file: true,
      name: "file.md",
      path: "file.md",
      type: "text/markdown",
      size: 1,
      createdAtISO: "",
      updatedAtISO: "",
    },
  });
});
describe("platform chat and monitoring integration", () => {
  it("retries only failed chats, keeps history and limits delegated claims", async () => {
    const chat = new Doc();
    io.docs.set(getChatDocumentName(input), chat);
    const message = {
      id: "question",
      role: "user",
      parts: [{ type: "text", text: "Hello" }],
    };
    chat.getArray("messages").push([message]);
    await expect(execute("platform_chat_retry", input)).rejects.toThrow(
      "CHAT_NOT_FAILED",
    );
    chat.getMap("state").set("type", "error");
    await execute("platform_chat_retry", input, { ...c, level: "user" });
    expect(chat.getArray("messages").toArray()).toEqual([message]);
    expect(chat.getMap("state").get("type")).toBe("queued");
    expect(
      getTaskQueue(io.docs.get("taskQueue")).tasks.toArray()[0],
    ).toMatchObject({
      parameters: {
        retry: true,
        userClaims: [{ organization_id: "workspace", role: "user" }],
      },
    });
    await expect(execute("platform_chat_retry", input)).rejects.toThrow(
      "CHAT_BUSY",
    );
    expect(getTaskQueue(io.docs.get("taskQueue")).tasks.length).toBe(1);
  });
  it("rejects retry without document access or workspace membership", async () => {
    io.permission.mockResolvedValue(undefined);
    await expect(execute("platform_chat_retry", input)).rejects.toThrow(
      "NOT_AUTHORIZED",
    );
    expect(io.docs.size).toBe(0);
    io.permission.mockResolvedValue("read");
    await expect(
      execute("platform_chat_retry", input, {
        ...c,
        level: "user",
        claims: [{ organization_id: "another", role: "user" }],
      }),
    ).rejects.toThrow("NOT_AUTHORIZED");
    expect(io.docs.size).toBe(0);
  });
  it("does not bypass pending approvals when retrying", async () => {
    const chat = new Doc();
    io.docs.set(getChatDocumentName(input), chat);
    chat.getMap("state").set("type", "error");
    chat.getArray("messages").push([
      { id: "q", role: "user", parts: [{ type: "text", text: "Hello" }] },
      {
        id: "a",
        role: "assistant",
        parts: [
          {
            type: "tool-web-fetch",
            toolCallId: "call",
            state: "approval-requested",
            input: { url: "https://example.com" },
            approval: { id: "approval" },
          },
        ],
      },
    ]);
    await expect(execute("platform_chat_retry", input)).rejects.toThrow(
      "TOOL_APPROVAL_REQUIRED",
    );
    expect(getTaskQueue(io.docs.get("taskQueue")).tasks.length).toBe(0);
  });
  it.each(["chat", "transcription"])(
    "creates a private %s activity and records its label",
    async (kind) => {
      const created = await execute("platform_activity_create", {
        kind,
        resourceId: "resource",
        label: "Research",
      });
      expect(created.storage.type).toBe(
        kind === "chat" ? "activity" : "activity-transcription",
      );
      expect(io.ensure).toHaveBeenCalledWith(
        expect.any(String),
        { userIds: [userId] },
        { supabase: c.supabaseServiceRole },
      );
      const activities = await execute("platform_activities_list");
      expect(activities).toEqual([
        expect.objectContaining({ id: created.activityId, label: "Research" }),
      ]);
    },
  );
  it.each(["chat", "transcription"])(
    "supplies the default %s label",
    async (kind) => {
      await execute("platform_activity_create", {
        kind,
        resourceId: "resource",
      });
      expect((await execute("platform_activities_list"))[0].label).toBe(
        kind === "chat" ? "Chat" : "Transkriptionen",
      );
    },
  );
  it("renames and pins only existing activities and delegates history deletion", async () => {
    await expect(
      execute("platform_activity_update", { activityId, label: "Missing" }),
    ).rejects.toThrow("NOT_FOUND");
    const created = await execute("platform_activity_create", {
      kind: "chat",
      resourceId: "agent",
    });
    await execute("platform_activity_update", {
      activityId: created.activityId,
      label: "Renamed",
      pinned: true,
    });
    await execute("platform_activity_update", {
      activityId: created.activityId,
    });
    expect((await execute("platform_activities_list"))[0]).toMatchObject({
      label: "Renamed",
      pinned: true,
      labelUserInput: true,
    });
    await execute("platform_activity_delete", {
      activityId: created.activityId,
    });
    expect(io.remove).toHaveBeenCalledWith(created.activityId, c);
  });
  it("queues the person's current editor grant for the recipient while keeping the sender's own operations at user level", async () => {
    const userClaims = [
      { organization_id: "workspace", role: "editor" as const },
    ];
    const sender = {
      claims: [{ organization_id: "workspace", role: "user" as const }],
      level: "user" as const,
      supabase: c.supabase,
      databaseEditorWorkspaces: ["workspace"],
      chatTaskAuthorization: { userClaims, databaseEditorWorkspaces: [] },
    };
    const authorizeTools = vi.fn().mockResolvedValue(sender);
    await using session = new AgentToolSession(
      activityId,
      "dispatcher",
      {
        id: "relay",
        prompt: "",
        documentRepositoryMounts: [],
        toolPlatformAccess: {
          active: true,
          level: "user",
          approvals: {
            user: "auto",
            editor: "off",
            workspace: "off",
            admin: "off",
          },
        },
      },
      {
        ...c,
        userClaims,
        authorizeTools,
        abortSignal: new AbortController().signal,
      },
    );
    const tools = await session.tools();
    expect(tools.platform_file_write).toBeUndefined();
    const executeTool = (name: string, args: unknown) =>
      tools[name]!.execute!(args, { toolCallId: name, messages: [] });
    expect(await executeTool("platform_permissions_get", {})).toEqual({
      claims: sender.claims,
      accessLevel: "user",
    });
    await executeTool("platform_chat_send", {
      ...input,
      text: "Please update the row",
    });
    expect(authorizeTools).toHaveBeenCalledWith("user");
    expect(io.permission).toHaveBeenCalledWith(
      getChatDocumentName(input),
      expect.objectContaining({ isAdmin: false, supabase: sender.supabase }),
    );
    expect(
      getTaskQueue(io.docs.get("taskQueue")).tasks.toArray()[0],
    ).toMatchObject({
      parameters: {
        ...input,
        userId,
        userClaims,
        databaseEditorWorkspaces: [],
      },
    });
  });
  it("sends a new chat with scoped claims and selected attachments, then exposes queued state", async () => {
    const result = await execute(
      "platform_chat_send",
      {
        agentId: "agent",
        text: "Read this",
        // An external tool argument cannot supply trusted worker grants.
        chatTaskAuthorization: { userClaims: "admin" },
        files: [{ storage, path: "file.md" }],
      },
      { ...c, level: "user" },
    );
    expect(result.status).toBe("queued");
    expect(io.ensure).toHaveBeenCalled();
    expect(io.select).toHaveBeenCalledWith(
      expect.objectContaining({ storage, path: "file.md" }),
      expect.anything(),
    );
    const tasks = getTaskQueue(io.docs.get("taskQueue")).tasks.toArray();
    expect(tasks[0]).toMatchObject({
      parameters: {
        userClaims: [{ organization_id: "workspace", role: "user" }],
      },
    });
    expect(
      await execute("platform_chat_read", {
        agentId: "agent",
        activityId: result.activityId,
      }),
    ).toMatchObject({ state: { type: "queued" } });
  });
  it("preserves editor restrictions without granting the next chat any editor tools", async () => {
    const claims = [{ organization_id: "workspace", role: "user" as const }];
    await execute(
      "platform_chat_send",
      { agentId: "agent", text: "Read a table" },
      { ...c, claims, level: "user", databaseEditorWorkspaces: ["workspace"] },
    );
    expect(
      getTaskQueue(io.docs.get("taskQueue")).tasks.toArray()[0],
    ).toMatchObject({
      parameters: {
        userClaims: claims,
        databaseEditorWorkspaces: ["workspace"],
      },
    });
  });
  it("requires content, checks existing chat permissions and accepts file-only submissions", async () => {
    await expect(
      execute("platform_chat_send", { agentId: "agent", text: " " }),
    ).rejects.toThrow("MESSAGE_REQUIRED");
    io.permission.mockResolvedValue(undefined);
    await expect(
      execute("platform_chat_send", { ...input, text: "No" }),
    ).rejects.toThrow("NOT_AUTHORIZED");
    expect(io.ensure).not.toHaveBeenCalled();
    io.permission.mockResolvedValue("read");
    await execute("platform_chat_send", {
      ...input,
      text: "",
      files: [{ storage, path: "file.md" }],
    });
    expect(io.ensure).not.toHaveBeenCalled();
  });
  it("rejects unprocessed attachments before queueing", async () => {
    io.select.mockResolvedValue({});
    await expect(
      execute("platform_chat_send", {
        ...input,
        text: "File",
        files: [{ storage, path: "file.md" }],
      }),
    ).rejects.toThrow("FILE_NOT_PROCESSED");
    expect(getTaskQueue(io.docs.get("taskQueue")).tasks.toArray()).toHaveLength(
      0,
    );
  });
  it("authorizes aborts and forwards the authenticated context", async () => {
    expect(await execute("platform_chat_abort", input)).toMatchObject({
      status: "stopped",
    });
    expect(io.abort).toHaveBeenCalledWith(
      input,
      expect.objectContaining({ userId }),
    );
    io.permission.mockResolvedValue(undefined);
    await expect(execute("platform_chat_abort", input)).rejects.toThrow(
      "NOT_AUTHORIZED",
    );
    expect(io.abort).toHaveBeenCalledTimes(1);
  });
  it("reads, attaches files to and removes paused drafts", async () => {
    const { messageId } = await execute("platform_chat_draft_update", {
      ...input,
      text: "Draft",
    });
    expect((await execute("platform_chat_drafts", input))[0]).toMatchObject({
      id: messageId,
      state: "paused",
    });
    await execute("platform_chat_file_select", {
      ...input,
      storage,
      path: "file.md",
    });
    await execute("platform_chat_draft_files", {
      ...input,
      messageId,
      files: [{ storage, path: "file.md" }],
    });
    expect(drafts().toArray()[0].content).toMatchObject({
      files: [expect.objectContaining({ name: "file.md" })],
    });
    await execute("platform_chat_draft_update", {
      ...input,
      messageId,
      remove: true,
    });
    expect(await execute("platform_chat_drafts", input)).toEqual([]);
    await expect(
      execute("platform_chat_draft_update", { ...input, remove: true }),
    ).rejects.toThrow("MESSAGE_REQUIRED");
  });
  it("refuses missing, non-text, queued and unprocessed draft attachments", async () => {
    await expect(
      execute("platform_chat_draft_files", {
        ...input,
        messageId: "missing",
        files: [],
      }),
    ).rejects.toThrow("DRAFT_NOT_EDITABLE");
    const { messageId } = await execute("platform_chat_draft_update", {
      ...input,
      text: "Draft",
    });
    io.select.mockResolvedValue({});
    await expect(
      execute("platform_chat_draft_files", {
        ...input,
        messageId,
        files: [{ storage, path: "file.md" }],
      }),
    ).rejects.toThrow("FILE_NOT_PROCESSED");
    drafts().push([
      {
        id: "approval",
        state: "paused",
        content: { type: "tool-approval", approvalId: "a", approved: true },
      },
    ]);
    await expect(
      execute("platform_chat_draft_files", {
        ...input,
        messageId: "approval",
        files: [],
      }),
    ).rejects.toThrow("DRAFT_NOT_EDITABLE");
    drafts().push([
      {
        id: "queued",
        state: "submitted",
        content: { type: "text", text: "Busy" },
      },
    ]);
    await expect(
      execute("platform_chat_draft_files", {
        ...input,
        messageId: "queued",
        files: [],
      }),
    ).rejects.toThrow("DRAFT_NOT_EDITABLE");
  });
  it("submits text drafts while leaving unrelated paused entries untouched", async () => {
    await execute("platform_chat_draft_update", { ...input, text: "Draft" });
    drafts().push([
      {
        id: "approval",
        state: "paused",
        content: { type: "tool-approval", approvalId: "a", approved: false },
      },
    ]);
    expect(await execute("platform_chat_submit_batch", input)).toEqual({
      status: "queued",
    });
    expect(drafts().toArray()[1].state).toBe("paused");
  });
  it("returns only task metadata and current permissions, never task credentials", async () => {
    expect(await execute("platform_tasks_list")).toEqual([]);
    getTaskQueue(io.docs.get("taskQueue")).tasks.push([
      {
        id: "task",
        type: "chat",
        state: "pending",
        parameters: { secret: "hidden" },
      },
    ] as any);
    expect(await execute("platform_tasks_list")).toEqual([
      { id: "task", type: "chat", state: "pending" },
    ]);
    expect(await execute("platform_permissions_get")).toEqual({
      claims: "admin",
      accessLevel: "admin",
    });
    expect(await execute("platform_services_status")).toEqual([]);
  });
  it("reads a user's memberships and admin status through protected shared operations", async () => {
    io.users.mockResolvedValue(["member"]);
    expect(
      await execute("platform_workspace_users", { workspaceId: "workspace" }),
    ).toEqual(["member"]);
    expect(io.users).toHaveBeenCalledWith("workspace", {
      supabaseServiceRole: c.supabaseServiceRole,
    });
    io.profile.mockResolvedValue({ id: userId });
    io.admin.mockResolvedValue(true);
    io.memberships.mockResolvedValue(["workspace"]);
    expect(await execute("platform_user_get", { userId })).toEqual({
      profile: { id: userId },
      isAdmin: true,
      workspaces: ["workspace"],
    });
  });
});

describe("platform_chat_read", () => {
  const read = (page = {}) =>
    execute("platform_chat_read", { ...input, ...page });
  function openChat(error?: string) {
    const chat = new Doc();
    io.docs.set(getChatDocumentName(input), chat);
    if (error) {
      chat.getMap("state").set("type", "error");
      chat.getMap("state").set("error", error);
    }
    return chat.getArray("messages");
  }
  function completed(type: string, output: unknown) {
    return {
      type,
      toolCallId: type,
      state: "output-available",
      input: {},
      output,
    };
  }

  it("authorizes a native agent's self-read without opening a second copy of its live chat", async () => {
    const native = { ...c, ...input };
    expect(await execute("platform_chat_read", input, native)).toEqual({
      status: "current_chat",
      messages: [],
    });
    expect(
      await execute(
        "platform_chat_read",
        { ...input, messageId: "reply" },
        native,
      ),
    ).toMatchObject({ status: "current_chat" });
    io.permission.mockResolvedValueOnce(undefined);
    await expect(execute("platform_chat_read", input, native)).rejects.toThrow(
      "NOT_AUTHORIZED",
    );
    expect(io.docs.size).toBe(0);
    expect(
      await execute("platform_chat_read", input, {
        ...native,
        agentId: "other",
      }),
    ).toMatchObject({ total: 0, messages: [] });
  });

  it("reads recent messages in order and pages backwards across new arrivals", async () => {
    const chat = openChat();
    const messages = Array.from({ length: 13 }, (_, i) => ({
      id: String(i),
      role: "user",
      parts: [{ type: "text", text: String(i) }],
    }));
    chat.push(messages);
    const all = vi.spyOn(chat, "toArray");
    const recent = await read();
    expect(all).not.toHaveBeenCalled();
    expect(recent.total).toBe(13);
    expect(recent.messages).toMatchObject(messages.slice(3));
    expect(recent.nextCursor).toBe(3);
    chat.push([{ ...messages[0], id: "new" }]);
    const older = await read({ cursor: recent.nextCursor, limit: 2 });
    expect(older.messages).toMatchObject(messages.slice(1, 3));
    expect(older.nextCursor).toBe(1);
    const first = await read({ cursor: older.nextCursor });
    expect(first.messages).toMatchObject(messages.slice(0, 1));
    expect(first.nextCursor).toBeUndefined();
    expect((await read({ cursor: 0 })).messages).toEqual([]);
  });
  it("validates page bounds and rechecks chat access before opening a page", async () => {
    for (const page of [
      { limit: 0 },
      { limit: 21 },
      { cursor: -1 },
      { cursor: 1.5 },
      { messageId: "" },
      { messageId: "a".repeat(257) },
    ])
      await expect(read(page)).rejects.toThrow();
    io.permission.mockResolvedValue(undefined);
    await expect(read({ cursor: 2 })).rejects.toThrow("NOT_AUTHORIZED");
    expect(io.docs.size).toBe(0);
  });
  it("reconstructs the visible text from the preview and earlier chunks without splitting emoji or exposing tools", async () => {
    const start = "Start" + '🦉"\\\n\u0001'.repeat(3000);
    const end = "Ö🦉".repeat(4000) + "End";
    const full = start + end;
    openChat().push([
      {
        id: "reply",
        role: "assistant",
        parts: [
          { type: "text", text: start },
          completed("tool-platform_chat_read", { messages: ["private"] }),
          { type: "reasoning", text: "private" },
          { type: "text", text: end },
        ],
      },
    ]);
    const preview = await read();
    expect(preview.nextCursor).toBeUndefined();
    const [message] = preview.messages;
    expect(message.truncated).toBe(true);
    let text = message.parts
      .map((part: { text: string }) => part.text)
      .join("");
    expect(text).toMatch(/End$/);
    expect(full.endsWith(text)).toBe(true);
    expect(text).not.toMatch(/[\uD800-\uDFFF]/u);
    let cursor = message.nextCursor;
    expect(cursor).toBeGreaterThan(0);
    while (cursor !== undefined) {
      const page = await read({ messageId: message.id, cursor });
      expect(page.messageId).toBe(message.id);
      expect(page.text).not.toMatch(/[\uD800-\uDFFF]/u);
      expect(Buffer.byteLength(JSON.stringify(page.text))).toBeLessThanOrEqual(
        16 * 1024,
      );
      expect(Buffer.byteLength(JSON.stringify(page))).toBeLessThanOrEqual(
        32 * 1024,
      );
      expect(JSON.stringify(page)).not.toContain("private");
      expect(page.nextCursor ?? 0).toBeLessThan(cursor);
      text = page.text + text;
      cursor = page.nextCursor;
    }
    expect(text).toBe(full);
    const newest = await read({ messageId: message.id });
    expect(newest.text).toMatch(/End$/);
    expect(full.endsWith(newest.text)).toBe(true);
    expect(newest.nextCursor).toBeGreaterThan(0);
  });

  it("keeps the chat and text cursors independent when a reply grows", async () => {
    const chat = openChat();
    const text = "start🦉" + "a".repeat(9999);
    const reply = (value: string) => ({
      id: "reply",
      role: "assistant",
      parts: [{ type: "text", text: value }],
    });
    chat.push([{ id: "old", role: "user", parts: [] }, reply(text)]);
    const page = await read({ limit: 1 });
    const [preview] = page.messages;
    chat.delete(1, 1);
    chat.push([reply(text + "more")]);
    const earlier = await read({
      messageId: preview.id,
      cursor: preview.nextCursor,
    });
    expect(earlier.text + preview.parts[0].text).toBe(text);
    expect(earlier.nextCursor).toBeUndefined();
    expect((await read({ cursor: page.nextCursor })).messages).toMatchObject([
      { id: "old" },
    ]);
    await expect(read({ messageId: preview.id, cursor: 6 })).rejects.toThrow(
      "INVALID_CURSOR",
    );
  });

  it("rechecks permission for message reads and rejects unknown messages and out-of-range cursors", async () => {
    const messageId = "reply";
    openChat().push([
      {
        id: messageId,
        role: "assistant",
        parts: [{ type: "text", text: "Hello" }],
      },
    ]);
    await expect(read({ messageId: "missing" })).rejects.toThrow("NOT_FOUND");
    await expect(read({ messageId, cursor: 6 })).rejects.toThrow(
      "INVALID_CURSOR",
    );
    io.permission.mockResolvedValueOnce(undefined);
    await expect(read({ messageId, cursor: 2 })).rejects.toThrow(
      "NOT_AUTHORIZED",
    );
  });

  it("omits nested results and private model data without altering the chat", async () => {
    const chat = openChat("interrupted");
    const previous = completed(
      "tool-platform_chat_read",
      "private".repeat(10_000),
    );
    const nested = { messages: [{ parts: [previous] }] };
    const message = {
      id: "reply",
      role: "assistant",
      parts: [
        { type: "reasoning", text: "private reasoning" },
        ...["tool-platform_chat_read", "tool-mcp", "dynamic-tool"].map(
          (type) => ({
            ...completed(type, nested),
            ...(type === "dynamic-tool" && { toolName: "read" }),
            input: { value: "private input" },
            rawInput: "private raw input",
          }),
        ),
        {
          type: "text",
          text: "Result",
          providerMetadata: { openai: { itemId: "private id" } },
        },
      ],
    };
    chat.push([message]);
    const original = JSON.stringify(chat.toArray());
    const result = await read();
    expect(result.state).toMatchObject({ type: "error", error: "interrupted" });
    expect(result.messages[0].parts).toContainEqual(
      expect.objectContaining({ type: "text", text: "Result" }),
    );
    expect(JSON.stringify(result)).not.toContain("private");
    expect(JSON.stringify(chat.toArray())).toBe(original);
  });
  it("keeps actionable approvals, suggestions, search results and handoff markers", async () => {
    const approval = {
      type: "tool-platform_file_write",
      state: "approval-requested",
      approval: { id: "grant" },
      input: { path: "file.md", content: "Review me" },
    };
    const suggestions = completed("tool-chat-response-suggestions", {
      ok: true,
      suggestions: ["Yes", "No"],
    });
    const search = completed("tool-agent-search", {
      ok: true,
      agents: [
        { agentId: "next", name: "Expert", description: "Answers questions" },
      ],
    });
    const handoff = {
      type: "data-agentHandoff",
      data: { agentId: "next", agentName: "Expert", context: "Check results" },
    };
    const compression = {
      type: "data-contextCompression",
      data: { state: "completed" },
    };
    openChat().push([
      {
        id: "main",
        role: "assistant",
        parts: [compression, suggestions, search, handoff],
      },
      {
        id: "delegated",
        role: "assistant",
        parts: [{ ...approval, toolCallId: "write" }],
      },
    ]);
    const result = await read();
    expect(result.messages[0].parts).toMatchObject([
      compression,
      { type: suggestions.type, output: suggestions.output },
      { type: search.type, output: search.output },
      handoff,
    ]);
    expect(result.messages[1].parts).toMatchObject([approval]);
  });
  it("keeps the newest text and withholds approval details when a whole file cannot fit", async () => {
    openChat().push([
      {
        id: "reply",
        role: "assistant",
        parts: [
          ...Array.from({ length: 120 }, () => ({ type: "step-start" })),
          { type: "text", text: "Review in chat" },
          {
            type: "tool-platform_file_write",
            state: "approval-requested",
            toolCallId: "file",
            approval: { id: "review" },
            input: { content: "omitted".repeat(100_000) },
          },
        ],
      },
    ]);
    const result = await read();
    expect(result.truncated).toBe(true);
    expect(result.messages[0].parts).toEqual([
      { type: "text", text: "Review in chat" },
      expect.objectContaining({
        state: "approval-requested",
        inputOmitted: true,
      }),
    ]);
    expect(result.messages[0].truncated).toBe(true);
    expect(result.messages[0].nextCursor).toBeUndefined();
    expect(result.messages[0].parts[1]).not.toHaveProperty("approval");
    expect(result.messages[0].parts[1]).not.toHaveProperty("input");
  });

  it("bounds even a single tool-heavy reply, keeping the final answer and marking only shortened messages", async () => {
    const chat = openChat();
    const previous = completed("tool-platform_chat_read", {
      messages: [{ parts: [completed("tool-mcp", "hidden".repeat(10_000))] }],
    });
    const text = { type: "text", text: "Final answer" };
    const parts = [
      ...Array.from({ length: 200 }, (_, i) => ({
        ...previous,
        toolCallId: String(i),
      })),
      ...Array.from({ length: 8 }, () => ({
        type: "text",
        text: "🦉".repeat(6000),
      })),
      text,
    ];
    chat.push([{ id: "only", role: "assistant", parts }]);
    const result = await read({ limit: 1 });
    expect(result.nextCursor).toBeUndefined();
    expect(result.messages).toMatchObject([{ id: "only", truncated: true }]);
    expect(result.messages[0].parts.at(-1)).toEqual(text);
    expect(JSON.stringify(result)).not.toContain("hidden");
    expect(Buffer.byteLength(JSON.stringify(result))).toBeLessThanOrEqual(
      32 * 1024,
    );
    expect(chat.get(0)).toEqual({ id: "only", role: "assistant", parts });
  });

  it("does not let status-only calls push text or the first approval out of the preview", async () => {
    const text = { type: "text", text: "Please confirm" };
    const approval = {
      type: "dynamic-tool",
      toolName: "write",
      state: "approval-requested",
      input: { content: "Important" },
      approval: { id: "first" },
    };
    openChat().push([
      {
        id: "a",
        role: "assistant",
        parts: [
          approval,
          text,
          ...Array.from({ length: 150 }, () =>
            completed("tool-platform_chat_read", { messages: [] }),
          ),
        ],
      },
    ]);
    expect((await read()).messages[0].parts).toEqual([approval, text]);
  });
  it("reserves room for the first pending approval even when many requests arrive in parallel", async () => {
    openChat().push([
      {
        id: "a",
        role: "assistant",
        parts: Array.from({ length: 10 }, (_, i) => ({
          type: "tool-platform_file_write",
          state: "approval-requested",
          approval: { id: String(i) },
          input: { content: "a".repeat(4000) },
        })),
      },
    ]);
    const [message] = (await read()).messages;
    expect(message.truncated).toBe(true);
    expect(message.parts[0].approval.id).toBe("0");
    expect(Buffer.byteLength(JSON.stringify(message))).toBeLessThan(32 * 1024);
  });
  it("keeps a bounded preview of a large agent directory", async () => {
    const agent = {
      agentId: "next",
      name: "Team",
      description: "Answers questions",
    };
    const search = completed("tool-agent-search", {
      ok: true,
      agents: Array(250).fill(agent),
    });
    openChat().push([{ id: "a", role: "assistant", parts: [search] }]);
    const [message] = (await read()).messages;
    expect(message.truncated).toBe(true);
    expect(message.parts[0].output.agents).toEqual(Array(10).fill(agent));
  });

  it("keeps file and recording references without attachment data or waveforms", async () => {
    openChat().push([
      {
        id: "q",
        role: "user",
        parts: [
          {
            type: "data-voice",
            data: { path: "clip.webm", duration: 10, peaks: [1] },
          },
          {
            type: "data-file",
            data: { id: "f", name: "file.txt", url: "hidden", attachment: {} },
          },
        ],
      },
    ]);
    expect((await read()).messages[0].parts).toEqual([
      { type: "data-voice", data: { path: "clip.webm", duration: 10 } },
      { type: "data-file", data: { id: "f", name: "file.txt" } },
    ]);
  });

  it("bounds serialized bytes even for escaped text, emoji and long error details", async () => {
    const text = 'x"🦉\n'.repeat(20_000);
    openChat(text).push(
      Array.from({ length: 10 }, (_, i) => ({
        id: String(i),
        role: "assistant",
        parts: [{ type: "text", text }],
      })),
    );
    const result = await read();
    expect(result.truncated).toBe(true);
    expect(Buffer.byteLength(JSON.stringify(result))).toBeLessThanOrEqual(
      32 * 1024,
    );
    expect(result.messages.at(-1)).toMatchObject({ id: "9" });
    const preview = result.messages.at(-1).parts[0].text;
    expect(preview).toContain("🦉");
    expect(preview).not.toMatch(/[\uD800-\uDFFF]/u);
  });
});

describe("voice submission", () => {
  const voice = { path: "clip.webm", duration: 14, peaks: [0.1, 0.6] };
  const context = { ...c, supabase: { storage: { from: vi.fn() } } as any };
  const submit = (value = voice) =>
    execute("platform_chat_voice_send", { ...input, voice: value }, context);
  beforeEach(() =>
    io.inspect.mockResolvedValue({ file: true, type: "audio/webm" }),
  );
  it("rejects a stale transcriber before adding a chat task", async () => {
    io.transcriber.mockRejectedValueOnce(
      new TranscriberConfigurationError("TRANSCRIBER_NOT_FOUND"),
    );
    await expect(submit()).resolves.toEqual({
      status: "unavailable",
      reason: "TRANSCRIBER_NOT_FOUND",
    });
    expect(getTaskQueue(io.docs.get("taskQueue")).tasks.length).toBe(0);
  });
  it("queues once after upload and acknowledges a repeated request after the recording enters history", async () => {
    await submit();
    await submit();
    const tasks = getTaskQueue(io.docs.get("taskQueue")).tasks;
    expect(tasks.toArray()).toMatchObject([
      { type: "chat", parameters: { ...input, voice, userId } },
    ]);
    tasks.delete(0, 1);
    io.docs
      .get(getChatDocumentName(input))
      .getArray("messages")
      .push([
        {
          id: "voice",
          role: "user",
          parts: [{ type: "data-voice", data: voice }],
        },
      ]);
    await submit();
    expect(tasks.length).toBe(0);
    expect(io.storageAccess).toHaveBeenCalledWith(
      { type: "activity", ...input },
      "write",
      { supabase: context.supabase },
    );
  });
  it("requires access, a supported audio file and bounded metadata", async () => {
    await expect(submit({ ...voice, duration: 301 })).rejects.toThrow();
    await expect(submit({ ...voice, path: "../clip.webm" })).rejects.toThrow(
      "INVALID_FILE_PATH",
    );
    io.storageAccess.mockRejectedValueOnce(new Error("STORAGE_NOT_AUTHORIZED"));
    await expect(submit()).rejects.toThrow("STORAGE_NOT_AUTHORIZED");
    expect(io.inspect).not.toHaveBeenCalled();
    io.inspect.mockResolvedValueOnce({ file: true, type: "text/plain" });
    await expect(submit()).rejects.toThrow("AUDIO_FILE_REQUIRED");
    expect(io.docs.size).toBe(0);
  });
  it("rejects a busy or approval-blocked chat", async () => {
    const chat = new Doc();
    io.docs.set(getChatDocumentName(input), chat);
    chat.getMap("state").set("type", "generating");
    await expect(submit()).rejects.toThrow("CHAT_BUSY");
    chat.getMap("state").set("type", "idle");
    chat.getArray("messages").push([
      {
        role: "assistant",
        id: "a",
        parts: [
          {
            type: "tool-mcp",
            state: "approval-requested",
            approval: { id: "permission" },
          },
        ],
      },
    ]);
    await expect(submit()).rejects.toThrow("TOOL_APPROVAL_REQUIRED");
  });
});
