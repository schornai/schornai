import { beforeEach, describe, expect, it, vi } from "vitest";
import { Doc } from "yjs";
const io = vi.hoisted(() => ({
  docs: new Map<string, any>(),
  access: vi.fn(),
  repository: vi.fn(),
  agent: vi.fn(),
  transcriber: vi.fn(),
  workspaces: vi.fn(),
  list: vi.fn(),
  read: vi.fn(),
  compare: vi.fn(),
  restore: vi.fn(),
  search: vi.fn(),
  embedding: vi.fn(),
  write: vi.fn(),
  transfer: vi.fn(),
  folder: vi.fn(),
  remove: vi.fn(),
  inspect: vi.fn(),
  processing: vi.fn(),
  active: vi.fn(),
  create: vi.fn(),
  lock: vi.fn(),
  segment: vi.fn(),
  log: vi.fn(),
  signed: vi.fn(),
  upload: vi.fn(),
}));
vi.mock("@schornio/aibox-database/storage/requireStorageAccess", () => ({
  requireStorageAccess: io.access,
}));
vi.mock(
  "@schornio/aibox-database/documentRepositories/getDocumentRepositoryById",
  () => ({ getDocumentRepositoryById: io.repository }),
);
vi.mock("@schornio/aibox-database/agent/getAgentById", () => ({
  getAgentById: io.agent,
}));
vi.mock("@schornio/aibox-database/transcriber/getTranscriberById", () => ({
  getTranscriberById: io.transcriber,
}));
vi.mock("@schornio/aibox-database/workspace/getWorkspaces", () => ({
  getWorkspaces: io.workspaces,
}));
vi.mock("@schornio/aibox-database/storage/list", () => ({ list: io.list }));
vi.mock("@schornio/aibox-database/storage/getDocumentContent", () => ({
  getDocumentContent: io.read,
}));
vi.mock("@schornio/aibox-database/storage/compareStorageVersions", () => ({
  compareStorageVersions: io.compare,
}));
vi.mock(
  "../packages/realtime/src/documents/storage/restoreStorageHistory.ts",
  () => ({
    restoreStorageHistory: io.restore,
  }),
);
vi.mock(
  "@schornio/aibox-database/documentRepositories/searchDocuments",
  () => ({ searchDocuments: io.search }),
);
vi.mock("../packages/realtime/src/_lib/aiboxModelEmbedding.ts", () => ({
  aiboxModelEmbedding: io.embedding,
}));
vi.mock(
  "../packages/realtime/src/documents/storage/writeStorageFileText.ts",
  () => ({ writeStorageFileText: io.write }),
);
vi.mock(
  "../packages/realtime/src/documents/storage/transferStorageFile.ts",
  () => ({ transferStorageFile: io.transfer }),
);
vi.mock(
  "../packages/realtime/src/documents/storage/findActiveFileTask.ts",
  () => ({ findActiveFileTask: io.active }),
);
vi.mock(
  "../packages/realtime/src/documents/storage/createStorageProcessingTask.ts",
  () => ({ createStorageProcessingTask: io.processing }),
);
vi.mock("@schornio/aibox-database/storage/createFolder", () => ({
  createFolder: io.folder,
}));
vi.mock("@schornio/aibox-database/storage/remove", () => ({
  remove: io.remove,
}));
vi.mock("@schornio/aibox-database/storage/inspect", () => ({
  inspect: io.inspect,
}));
vi.mock("@schornio/aibox-database/storage/createFile", () => ({
  createFile: io.create,
}));
vi.mock("@schornio/aibox-database/storage/withStorageFileLock", () => ({
  withStorageFileLock: io.lock,
}));
vi.mock("@schornio/aibox-database/storage/updateTranscriptionSegment", () => ({
  updateTranscriptionSegment: io.segment,
}));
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
vi.mock(
  "../packages/realtime/src/documents/storage/StorageRealtimeSession.ts",
  async () => {
    const { StorageSession } =
      await import("../packages/database/src/storage/_utils/StorageSession.ts");
    return {
      StorageRealtimeSession: class extends StorageSession {
        logAction = io.log;
        async [Symbol.asyncDispose]() {}
      },
    };
  },
);
import { addStorageTools } from "../packages/realtime/src/platform/storageTools.ts";
import {
  platformRegistry,
  type PlatformContext,
} from "../packages/realtime/src/platform/registry.ts";
import { getTaskQueue } from "../packages/realtime/src/documents/taskQueue/getTaskQueue.ts";
const activity = {
  type: "activity" as const,
  agentId: "agent",
  activityId: "activity",
};
const transcript = {
  type: "activity-transcription" as const,
  transcriberId: "transcriber",
  activityId: "activity",
};
const repository = {
  type: "documentRepository" as const,
  documentRepositoryId: "repo",
  workspaceId: "workspace",
};
const supabase = {
  storage: {
    from: vi.fn(() => ({
      createSignedUrl: io.signed,
      createSignedUploadUrl: io.upload,
    })),
  },
} as any;
function context(overrides: Partial<PlatformContext> = {}): PlatformContext {
  return {
    userId: "user",
    level: "admin",
    claims: "admin",
    supabase,
    supabaseServiceRole: {} as any,
    serverToken: "Worker test",
    websocketProvider: {} as any,
    ...overrides,
  };
}
function execute(name: string, input: unknown, c = context()) {
  const r = platformRegistry(c);
  addStorageTools(c, r);
  return r.tools.find((t) => t.name === name)!.execute(input);
}
beforeEach(() => {
  vi.clearAllMocks();
  io.docs.clear();
  io.active.mockReturnValue(undefined);
  io.repository.mockResolvedValue({ id: "repo", workspaceId: "workspace" });
  io.agent.mockResolvedValue({ workspaceId: "workspace" });
  io.transcriber.mockResolvedValue({ workspaceId: "workspace" });
  io.workspaces.mockResolvedValue([{ id: "workspace" }]);
  io.inspect.mockResolvedValue({ file: true, path: "file.md" });
  io.processing.mockResolvedValue({
    id: "task",
    type: "process-file",
    state: "pending",
    parameters: {},
  });
  io.read.mockResolvedValue({ type: "markdown", current: "Read" });
  io.list.mockResolvedValue([]);
  io.write.mockResolvedValue({ status: "saved", file: { path: "file.md" } });
  io.transfer.mockResolvedValue({
    file: { path: "target/new.md" },
    processing: "ready",
  });
  io.lock.mockImplementation(async (_s, _p, _db, _signal, run) => run());
  io.remove.mockImplementation(async (path, _session, options) =>
    options.beforeRemove(path),
  );
  io.signed.mockResolvedValue({
    data: { signedUrl: "https://download.test" },
    error: null,
  });
  io.upload.mockResolvedValue({
    data: { signedUrl: "https://upload.test", token: "upload-token" },
    error: null,
  });
});
describe("repository version comparison", () => {
  const tool = "platform_file_compare";
  const currentCreatedAtISO = "2026-12-19T13:20:30.123456+00:00";
  const input = {
    repositoryId: "repo",
    path: "dashboard/index.html",
    fromId: "89c64877-594d-40c8-90f7-c3f048e7bf51",
    toId: "5cd8a99a-15ea-41ea-b53b-58981804ce98",
  };
  it("offers a read-only editor tool without an activity variant", () => {
    for (const level of ["user", "editor"] as const) {
      const current = context({ level });
      const registry = platformRegistry(current);
      addStorageTools(current, registry);
      const comparisons = registry.tools.filter(({ name }) =>
        name.endsWith("_file_compare"),
      );
      if (level === "user") expect(comparisons).toHaveLength(0);
      else
        expect(comparisons).toMatchObject([
          { name: tool, level: "editor", readOnly: true },
        ]);
    }
  });
  it("uses the authorized repository, history IDs and exact current version timestamp", async () => {
    const caller = context({
      level: "editor",
      claims: [{ organization_id: "workspace", role: "editor" }],
    });
    const result = { kind: "source", before: "<p>1</p>", after: "<p>2</p>" };
    io.compare.mockResolvedValueOnce(result);
    expect(
      await execute(tool, { ...input, currentCreatedAtISO }, caller),
    ).toEqual(result);
    expect(io.access).toHaveBeenCalledWith(repository, "write", {
      supabase,
      authenticatedClaims: caller.claims,
    });
    expect(io.compare).toHaveBeenCalledWith(repository, {
      path: input.path,
      fromId: input.fromId,
      toId: input.toId,
      currentCreatedAtISO,
      supabase,
      createServiceClient: expect.any(Function),
      authenticatedClaims: caller.claims,
    });
    expect(io.compare.mock.lastCall?.[1].createServiceClient()).toBe(
      caller.supabaseServiceRole,
    );
    expect(io.write).not.toHaveBeenCalled();
    expect(io.processing).not.toHaveBeenCalled();
  });
  const full = "A".repeat(9_999) + "🎬";
  it("passes the exact current timestamp on every page and returns stale without it", async () => {
    const selection = { ...input, currentCreatedAtISO };
    const result = { kind: "source", before: "", after: full + "!" };
    io.compare
      .mockResolvedValueOnce(result)
      .mockResolvedValueOnce(result)
      .mockResolvedValueOnce({ kind: "stale" });
    const first = (await execute(tool, selection)) as { nextOffset: number };
    expect(first.nextOffset).toBe(10_000);
    expect(
      await execute(tool, { ...selection, offset: first.nextOffset }),
    ).toEqual({
      kind: "source",
      before: "",
      after: "!",
    });
    for (const [, options] of io.compare.mock.calls)
      expect(options.currentCreatedAtISO).toBe(currentCreatedAtISO);
    expect(await execute(tool, { ...input, offset: first.nextOffset })).toEqual(
      { kind: "stale" },
    );
    expect(io.compare.mock.lastCall?.[1]).not.toHaveProperty(
      "currentCreatedAtISO",
    );
  });
  it.each([
    { kind: "markdown", before: full + "!", after: full },
    { kind: "transcript", before: "", after: full + "!" },
  ])(
    "pages two archived $kind versions without a current timestamp or split Unicode characters",
    async (result) => {
      io.compare.mockResolvedValueOnce(result).mockResolvedValueOnce(result);
      type Page = typeof result & { nextOffset?: number };
      const first = (await execute(tool, input)) as Page;
      expect(first.nextOffset).toBe(10_000);
      expect(first.after).toBe(full);
      const second = (await execute(tool, {
        ...input,
        offset: first.nextOffset,
      })) as Page;
      expect(second.nextOffset).toBeUndefined();
      expect(first.before + second.before).toBe(result.before);
      expect(first.after + second.after).toBe(result.after);
      expect(io.access).toHaveBeenCalledTimes(2);
      for (const [, options] of io.compare.mock.calls)
        expect(options).not.toHaveProperty("currentCreatedAtISO");
    },
  );
  it.each(["../index.html", "image.png.__xrag_content.mdc"])(
    "rejects a non-public path %s before reading version content",
    async (path) => {
      await expect(execute(tool, { ...input, path })).rejects.toThrow(
        "INVALID_FILE_PATH",
      );
      expect(io.compare).not.toHaveBeenCalled();
    },
  );
  it.each(["unavailable", "tooLarge", "stale"])(
    "returns no text for %s selections",
    async (kind) => {
      io.compare.mockResolvedValueOnce({ kind });
      expect(await execute(tool, input)).toEqual({ kind });
    },
  );
  it("checks workspace and repository access before comparing", async () => {
    await expect(
      execute(
        tool,
        input,
        context({
          claims: [{ organization_id: "elsewhere", role: "editor" }],
        }),
      ),
    ).rejects.toThrow("NOT_AUTHORIZED");
    expect(io.access).not.toHaveBeenCalled();
    io.access.mockRejectedValueOnce(new Error("STORAGE_NOT_AUTHORIZED"));
    await expect(execute(tool, input)).rejects.toThrow(
      "STORAGE_NOT_AUTHORIZED",
    );
    expect(io.compare).not.toHaveBeenCalled();
  });
  it.each([
    { storage: activity, repositoryId: undefined },
    { fromId: "invalid" },
    { toId: "invalid" },
    { path: "" },
    { currentCreatedAtISO: "yesterday" },
    { offset: -1 },
    { offset: 1.5 },
  ])("rejects malformed comparison parameters %j", async (invalid) => {
    await expect(execute(tool, { ...input, ...invalid })).rejects.toThrow();
    expect(io.repository).not.toHaveBeenCalled();
    expect(io.compare).not.toHaveBeenCalled();
  });
});
describe("platform storage workflows", () => {
  it.each([
    { repositoryId: "repo" },
    { storage: repository },
    { storage: activity },
    { storage: transcript },
  ])("reads only authorized storage with %j", async (location) => {
    const item = { name: "file.md", path: "file.md", file: true };
    const link =
      location.storage && location.storage.type !== "documentRepository"
        ? {}
        : { appUrl: "/app/documents/repo/files/file.md" };
    io.list.mockResolvedValue([item]);
    expect(
      await execute("platform_files_list", { ...location, path: "" }),
    ).toEqual([{ ...item, ...link }]);
    expect(
      await execute("platform_file_read", { ...location, path: "file.md" }),
    ).toEqual({ type: "markdown", current: "Read", ...link });
    expect(io.access).toHaveBeenCalledWith(
      expect.objectContaining({
        type: location.storage?.type ?? "documentRepository",
      }),
      "read",
      { supabase, authenticatedClaims: "admin" },
    );
    expect(io.read).toHaveBeenCalledWith(
      "file.md",
      expect.objectContaining({ storage: expect.anything() }),
    );
  });
  it("lists nested folders and reports missing extraction without pretending the file is empty", async () => {
    const folder = { name: "Sub #1", path: "folder/Sub #1", folder: true };
    io.list.mockResolvedValue([folder]);
    expect(
      await execute("platform_files_list", {
        repositoryId: "repo",
        path: "folder",
      }),
    ).toEqual([
      { ...folder, appUrl: "/app/documents/repo/files/folder/Sub%20%231" },
    ]);
    expect(io.list).toHaveBeenCalledWith("folder", expect.anything());
    io.read.mockResolvedValue(undefined);
    expect(
      await execute("platform_file_read", {
        repositoryId: "repo",
        path: "file.pdf",
      }),
    ).toEqual({ status: "content_unavailable" });
  });
  it("uses the stored path when reading and saving, even if indexing fails", async () => {
    const input = { repositoryId: "repo", path: "/Büro//Plan #2.md" };
    const appUrl = "/app/documents/repo/files/Buro/Plan%20%232.md";
    expect(await execute("platform_file_read", input)).toEqual({
      type: "markdown",
      current: "Read",
      appUrl,
    });
    const saved = {
      status: "saved",
      file: { path: "Buro/Plan #2.md" },
      indexQueued: false,
    };
    io.write.mockResolvedValue(saved);
    expect(
      await execute("platform_file_write", { ...input, text: "Updated" }),
    ).toEqual({
      ...saved,
      appUrl,
    });
  });
  it("links only successfully restored repository files", async () => {
    const input = {
      repositoryId: "repo",
      path: "Report #1.md",
      id: "89c64877-594d-40c8-90f7-c3f048e7bf51",
    };
    io.restore.mockResolvedValueOnce({ path: input.path, conflict: true });
    expect(await execute("platform_file_restore", input)).toEqual({
      path: input.path,
      conflict: true,
    });
    io.restore.mockResolvedValueOnce({ path: input.path, indexQueued: true });
    expect(await execute("platform_file_restore", input)).toEqual({
      path: input.path,
      indexQueued: true,
      appUrl: "/app/documents/repo/files/Report%20%231.md",
    });
  });
  it.each([
    [{}, "STORAGE_REQUIRED"],
    [{ repositoryId: "repo", storage: activity }, "AMBIGUOUS_STORAGE"],
  ])("rejects ambiguous or missing locations", async (location, error) => {
    await expect(
      execute("platform_files_list", { ...(location as object), path: "" }),
    ).rejects.toThrow(String(error));
    expect(io.list).not.toHaveBeenCalled();
  });
  it("preserves conflict detection and caller identity when writing", async () => {
    io.write.mockResolvedValue({ status: "conflict" });
    expect(
      await execute("platform_file_write", {
        repositoryId: "repo",
        path: "file.md",
        text: "New",
        expectedText: "Old",
      }),
    ).toEqual({ status: "conflict" });
    expect(io.write).toHaveBeenCalledWith(
      {
        storage: repository,
        path: "file.md",
        text: "New",
        expectedText: "Old",
        createIfMissing: false,
      },
      expect.objectContaining({
        supabase,
        authenticatedUser: { userId: "user", userClaims: "admin" },
      }),
    );
    expect(io.access).toHaveBeenCalledWith(
      repository,
      "write",
      expect.anything(),
    );
  });
  it.each([false, true])(
    "requires source write access only for a move (%s)",
    async (move) => {
      expect(
        await execute("platform_file_transfer", {
          from: { repositoryId: "repo", path: "old.md" },
          to: { storage: activity, folder: "target", name: "new.md" },
          move,
        }),
      ).not.toHaveProperty("appUrl");
      expect(io.access).toHaveBeenNthCalledWith(
        1,
        repository,
        move ? "write" : "read",
        expect.anything(),
      );
      expect(io.access).toHaveBeenNthCalledWith(
        2,
        activity,
        "write",
        expect.anything(),
      );
      expect(io.transfer).toHaveBeenCalledWith(
        {
          from: { storage: repository, path: "old.md" },
          to: { storage: activity, folder: "target", name: "new.md" },
          move,
        },
        expect.anything(),
      );
    },
  );
  it("links the destination after transferring an activity file to a repository", async () => {
    expect(
      await execute("platform_file_transfer", {
        from: { storage: activity, path: "old.md" },
        to: { repositoryId: "repo", folder: "target", name: "new.md" },
      }),
    ).toEqual({
      file: { path: "target/new.md" },
      processing: "ready",
      appUrl: "/app/documents/repo/files/target/new.md",
    });
  });
  it("uses the shared search engine, pagination and model connection", async () => {
    io.embedding.mockReturnValue("embedding");
    const keyword = { digest: "keyword", file: { path: "folder/a #1.md" } };
    const semantic = {
      digest: "semantic",
      file: { path: "b.txt" },
      embeddingDistance: 0.3,
    };
    io.search.mockImplementation(async (_r, _q, options) => {
      expect(options.limit).toBe(3);
      expect(options.skip).toBe(2);
      expect(options.embeddingModel("model")).toBe("embedding");
      return {
        documentsByKeywords: [keyword],
        documentsBySemantic: [semantic],
      };
    });
    expect(
      await execute("platform_documents_search", {
        repositoryId: "repo",
        keywords: ["term"],
        semantic: "query",
        limit: 3,
        skip: 2,
      }),
    ).toEqual({
      documentsByKeywords: [
        { ...keyword, appUrl: "/app/documents/repo/files/folder/a%20%231.md" },
      ],
      documentsBySemantic: [
        { ...semantic, appUrl: "/app/documents/repo/files/b.txt" },
      ],
    });
  });
  it("creates folders and prevents deleting processing files", async () => {
    expect(
      await execute("platform_folder_create", {
        repositoryId: "repo",
        path: "folder",
      }),
    ).toEqual({ path: "folder", appUrl: "/app/documents/repo/files/folder" });
    expect(io.folder).toHaveBeenCalledWith("folder", expect.anything());
    expect(
      await execute("platform_file_delete", {
        repositoryId: "repo",
        path: "file.md",
      }),
    ).toEqual({ path: "file.md" });
    io.active.mockReturnValue({ id: "active" });
    await expect(
      execute("platform_file_delete", {
        repositoryId: "repo",
        path: "file.md",
      }),
    ).rejects.toThrow("FILE_PROCESSING_IN_PROGRESS");
  });
  it("queues processing with a capped delegated role and refuses duplicate work", async () => {
    const c = context({ level: "editor" });
    expect(
      await execute(
        "platform_file_process",
        { repositoryId: "repo", path: "file.md" },
        c,
      ),
    ).toEqual({
      status: "queued",
      taskId: "task",
      appUrl: "/app/documents/repo/files/file.md",
    });
    expect(io.processing).toHaveBeenCalledWith(
      expect.objectContaining({
        userClaims: [{ organization_id: "workspace", role: "editor" }],
      }),
      { supabase },
    );
    expect(getTaskQueue(io.docs.get("taskQueue")).tasks.toArray()).toHaveLength(
      1,
    );
    expect(io.log).toHaveBeenCalledWith(
      expect.objectContaining({ state: "processing" }),
    );
    io.active.mockReturnValue({ id: "active" });
    await expect(
      execute("platform_file_process", {
        repositoryId: "repo",
        path: "file.md",
      }),
    ).rejects.toThrow("FILE_PROCESSING_IN_PROGRESS");
  });
  it("distinguishes absent files from unsupported processing formats", async () => {
    io.inspect.mockResolvedValue({ folder: true });
    await expect(
      execute("platform_file_process", {
        repositoryId: "repo",
        path: "folder",
      }),
    ).rejects.toThrow("FILE_NOT_FOUND");
    io.inspect.mockResolvedValue({ file: true });
    io.processing.mockResolvedValue(undefined);
    expect(
      await execute("platform_file_process", {
        repositoryId: "repo",
        path: "file.bin",
      }),
    ).toEqual({
      status: "unsupported",
      appUrl: "/app/documents/repo/files/file.bin",
    });
  });
  it("uploads bytes without overwriting, then queues processing", async () => {
    expect(
      await execute("platform_file_upload", {
        repositoryId: "repo",
        path: "file.md",
        base64: "eA==",
        mimeType: "text/markdown",
      }),
    ).toEqual({
      path: "file.md",
      processing: { status: "queued", taskId: "task" },
      appUrl: "/app/documents/repo/files/file.md",
    });
    const [blob, path, , options] = io.create.mock.calls[0];
    expect(await blob.text()).toBe("x");
    expect(path).toBe("file.md");
    expect(options).toEqual({ upsert: false });
  });
  it("rejects uploads that decode above the inline limit", async () => {
    await expect(
      execute("platform_file_upload", {
        repositoryId: "repo",
        path: "file.md",
        base64: Buffer.alloc(1024 * 1024 + 1).toString("base64"),
      }),
    ).rejects.toThrow("FILE_TOO_LARGE");
    expect(io.create).not.toHaveBeenCalled();
  });
  it("creates short-lived download and non-overwriting upload URLs", async () => {
    expect(
      await execute("platform_file_download", {
        repositoryId: "repo",
        path: "file.md",
      }),
    ).toEqual({
      url: "https://download.test",
      expiresIn: 60,
      appUrl: "/app/documents/repo/files/file.md",
    });
    expect(io.signed).toHaveBeenCalledWith(
      expect.stringContaining("file.md"),
      60,
      { download: true },
    );
    expect(
      await execute("platform_file_upload_url", {
        repositoryId: "repo",
        path: "file.md",
      }),
    ).toMatchObject({ path: "file.md", token: "upload-token" });
    expect(io.upload).toHaveBeenCalledWith(expect.stringContaining("file.md"), {
      upsert: false,
    });
  });
  it.each([
    { data: null, error: null },
    { data: {}, error: new Error("storage error") },
  ])("fails closed when signing a file URL fails", async (result) => {
    io.signed.mockResolvedValue(result);
    io.upload.mockResolvedValue(result);
    await expect(
      execute("platform_file_download", {
        repositoryId: "repo",
        path: "file.md",
      }),
    ).rejects.toThrow("DOWNLOAD_FAILED");
    await expect(
      execute("platform_file_upload_url", {
        repositoryId: "repo",
        path: "file.md",
      }),
    ).rejects.toThrow("UPLOAD_URL_FAILED");
  });
  it("holds the file lease and forwards the expected transcript segment", async () => {
    const expectedSegment = {
      noSpeechProbability: 0,
      timeStart: 0,
      timeEnd: 1,
      words: [],
    };
    io.segment.mockResolvedValue({ status: "saved" });
    expect(
      await execute("platform_transcription_segment_update", {
        storage: transcript,
        path: "audio.mp3",
        segmentIndex: 0,
        expectedSegment,
        text: "Corrected",
        reviewed: true,
      }),
    ).toEqual({ status: "saved" });
    expect(io.lock).toHaveBeenCalledWith(
      transcript,
      "audio.mp3",
      supabase,
      expect.any(AbortSignal),
      expect.any(Function),
    );
    expect(io.segment).toHaveBeenCalledWith(
      expect.objectContaining({ expectedSegment, text: "Corrected" }),
      expect.anything(),
    );
  });
  it("allows user-level activity writes but never repository targets or disguised transfers", async () => {
    const c = context({ level: "user" });
    await execute(
      "platform_activity_file_write",
      { storage: activity, path: "file.md", text: "New" },
      c,
    );
    expect(io.write).toHaveBeenCalled();
    await execute(
      "platform_activity_file_transfer",
      {
        from: { storage: activity, path: "file.md" },
        to: { storage: transcript, folder: "" },
      },
      c,
    );
    expect(io.transfer).toHaveBeenCalled();
    for (const location of [
      { repositoryId: "repo" },
      { storage: repository },
      {},
    ])
      await expect(
        execute(
          "platform_activity_folder_create",
          { ...location, path: "folder" },
          c,
        ),
      ).rejects.toThrow("ACTIVITY_STORAGE_REQUIRED");
    await expect(
      execute(
        "platform_activity_file_transfer",
        {
          from: { storage: activity, path: "file.md" },
          to: { repositoryId: "repo", folder: "" },
        },
        c,
      ),
    ).rejects.toThrow("ACTIVITY_STORAGE_REQUIRED");
  });
});
