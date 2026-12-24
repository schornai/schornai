import { beforeEach, describe, expect, it, vi } from "vitest";
import { Doc } from "yjs";
const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  inspect: vi.fn(),
  update: vi.fn(),
  create: vi.fn(),
  install: vi.fn(),
  user: vi.fn(),
  claims: vi.fn(),
  lock: vi.fn(),
  synced: vi.fn(),
  log: vi.fn(),
  dispose: vi.fn(),
  queue: undefined as any,
}));
vi.mock("@schornio/aibox-database/storage/requireStorageAccess", () => ({
  requireStorageAccess: mocks.access,
}));
vi.mock("@schornio/aibox-database/storage/inspect", () => ({
  inspect: mocks.inspect,
}));
vi.mock("@schornio/aibox-database/storage/updateFileText", () => ({
  updateFileText: mocks.update,
}));
vi.mock("@schornio/aibox-database/storage/createFile", () => ({
  createFile: mocks.create,
}));
vi.mock("@schornio/aibox-database/storage/installRepositoryFile", () => ({
  installRepositoryFile: mocks.install,
}));
vi.mock("@schornio/aibox-database/user/getCurrentUser", () => ({
  getCurrentUser: mocks.user,
}));
vi.mock("@schornio/aibox-database/user/getCurrentUserClaims", () => ({
  getCurrentUserClaims: mocks.claims,
}));
vi.mock("@schornio/aibox-database/storage/withStorageFileLock", () => ({
  withStorageFileLock: mocks.lock,
}));
vi.mock("../packages/realtime/src/server/ServerRealtimeProvider", () => ({
  ServerRealtimeProvider: class {
    document = mocks.queue;
    waitForSynced = mocks.synced;
    [Symbol.asyncDispose] = mocks.dispose;
  },
}));
vi.mock(
  "../packages/realtime/src/documents/storage/StorageRealtimeSession",
  () => ({
    StorageRealtimeSession: class {
      storage: any;
      history: unknown;
      abortSignal: AbortSignal;
      constructor(options: any) {
        this.storage = options.storage;
        this.history = options.history;
        this.abortSignal = options.abortSignal;
      }
      logAction = mocks.log;
      [Symbol.asyncDispose] = mocks.dispose;
    },
  }),
);
import { writeStorageFileText } from "../packages/realtime/src/documents/storage/writeStorageFileText";
import { restoreStorageHistory } from "../packages/realtime/src/documents/storage/restoreStorageHistory";
import { addTask } from "../packages/realtime/src/documents/taskQueue/addTask";
const storage = {
  type: "documentRepository",
  workspaceId: "workspace",
  documentRepositoryId: "repo",
} as const;
const file = {
  file: true,
  name: "notes.txt",
  path: "notes.txt",
  type: "text/plain",
};
const input = {
  storage,
  path: file.path,
  text: "after",
  expectedText: "before",
};
const options = {
  supabase: { storage: {} } as any,
  websocketProvider: {} as any,
  serverToken: "Worker test" as const,
};
beforeEach(() => {
  vi.resetAllMocks();
  mocks.queue = new Doc();
  mocks.inspect.mockResolvedValue(file);
  mocks.update.mockResolvedValue({ status: "saved", file });
  mocks.create.mockResolvedValue(file);
  mocks.user.mockResolvedValue({ id: "user" });
  mocks.claims.mockResolvedValue([]);
  mocks.lock.mockImplementation(
    async (_storage, _path, _supabase, signal, operation) => operation(signal),
  );
});
it("authorizes, locks, writes under the lease and releases it before a worker can claim indexing", async () => {
  let held = false;
  mocks.lock.mockImplementation(
    async (_storage, _path, _supabase, signal, operation) => {
      held = true;
      try {
        return await operation(signal);
      } finally {
        held = false;
      }
    },
  );
  mocks.update.mockImplementation(async () => {
    expect(held).toBe(true);
    expect(mocks.dispose).not.toHaveBeenCalled();
    return { status: "saved", file };
  });
  mocks.synced
    .mockImplementationOnce(async () => {})
    .mockImplementationOnce(async () => {
      expect(held).toBe(false);
    });
  expect(await writeStorageFileText(input, options)).toMatchObject({
    status: "saved",
    indexQueued: true,
  });
  expect(mocks.access).toHaveBeenCalledWith(storage, "write", {
    supabase: options.supabase,
  });
  expect(mocks.access.mock.invocationCallOrder[0]).toBeLessThan(
    mocks.lock.mock.invocationCallOrder[0]!,
  );
  expect(mocks.update).toHaveBeenCalledWith(
    { path: "notes.txt", text: "after", expectedText: "before" },
    expect.anything(),
  );
  expect(mocks.queue.getArray("tasks").toArray()).toMatchObject([
    {
      type: "process-file",
      parameters: {
        storage,
        path: "notes.txt",
        useSavedContent: true,
        userId: "user",
        userClaims: [],
      },
    },
  ]);
  expect(mocks.dispose).toHaveBeenCalledTimes(3);
});
it("uses the trusted worker identity and allows deliberate overwrites", async () => {
  const authenticatedUser = {
    userId: "worker-user",
    userClaims: "admin" as const,
  };
  expect(
    await writeStorageFileText(
      { ...input, expectedText: undefined },
      { ...options, authenticatedUser },
    ),
  ).toMatchObject({ indexQueued: true });
  expect(mocks.access).toHaveBeenCalledWith(storage, "write", {
    supabase: options.supabase,
    authenticatedClaims: "admin",
  });
  expect(mocks.user).not.toHaveBeenCalled();
  expect(mocks.claims).not.toHaveBeenCalled();
  expect(mocks.queue.getArray("tasks").toArray()).toMatchObject([
    { parameters: authenticatedUser },
  ]);
});
it("creates a missing text file once and indexes the original without extraction", async () => {
  mocks.inspect.mockResolvedValue(undefined);
  expect(
    await writeStorageFileText(
      { ...input, expectedText: undefined, createIfMissing: true },
      options,
    ),
  ).toMatchObject({ status: "saved", indexQueued: true });
  expect(mocks.create).toHaveBeenCalledWith(
    expect.any(Blob),
    "notes.txt",
    expect.anything(),
    { upsert: false },
  );
  expect(await mocks.create.mock.calls[0][0].text()).toBe("after");
  expect(mocks.update).not.toHaveBeenCalled();
  expect(mocks.queue.getArray("tasks").toArray()).toMatchObject([
    { parameters: { useSavedContent: true } },
  ]);
});
it.each(["spieltermine.ics", "README"])(
  "preserves UTF-8 text in %s and indexes only the repository copy",
  async (path) => {
    const text =
      "BEGIN:VCALENDAR\r\nX-WR-CALNAME:Frühjahr\r\nEND:VCALENDAR\r\n";
    const activity = {
      type: "activity",
      agentId: "agent",
      activityId: "activity",
    } as const;
    mocks.inspect.mockResolvedValue(undefined);
    for (const target of [activity, storage]) {
      const saved = await writeStorageFileText(
        { storage: target, path, text, createIfMissing: true },
        options,
      );
      expect(saved).toMatchObject({ status: "saved", indexQueued: true });
      expect(mocks.create).toHaveBeenLastCalledWith(
        expect.objectContaining({ type: "text/plain;charset=utf-8" }),
        path,
        expect.objectContaining({ storage: target }),
        { upsert: false },
      );
      expect(await mocks.create.mock.lastCall![0].text()).toBe(text);
    }
    expect(mocks.queue.getArray("tasks").toArray()).toMatchObject([
      {
        type: "process-file",
        parameters: { storage, path, useSavedContent: true },
      },
    ]);
  },
);
it.each([
  ["index.html", "text/html"],
  ["table.csv", "text/csv"],
  ["drawing.svg", "image/svg+xml"],
])(
  "queues fresh extraction after creating and editing %s",
  async (path, type) => {
    mocks.inspect.mockResolvedValueOnce(undefined);
    const created = await writeStorageFileText(
      { ...input, path, createIfMissing: true },
      options,
    );
    expect(created).toMatchObject({ status: "saved", indexQueued: true });
    expect(mocks.create.mock.calls[0][0].type).toBe(type);
    const activity = {
      type: "activity",
      agentId: "agent",
      activityId: "activity",
    } as const;
    const edited = await writeStorageFileText(
      { ...input, path, storage: activity },
      options,
    );
    expect(edited).toMatchObject({ status: "saved", indexQueued: true });
    expect(mocks.queue.getArray("tasks").toArray()).toMatchObject([
      {
        type: "process-file",
        parameters: { storage, path, useSavedContent: false },
      },
      {
        type: "process-file",
        parameters: { storage: activity, path, useSavedContent: false },
      },
    ]);
  },
);
it.each([
  "report.pdf",
  "audio.webm",
  "video.mp4",
  "photo.jpg",
  "data.svgz",
  "archive.zip",
])("denies writes to a non-text original %s", async (path) => {
  await expect(
    writeStorageFileText({ ...input, path }, options),
  ).rejects.toThrow("FILE_NOT_EDITABLE");
  expect(mocks.update).not.toHaveBeenCalled();
  expect(mocks.queue.getArray("tasks").length).toBe(0);
});
it("distinguishes absent files from inspection errors and rejects unsupported new files", async () => {
  mocks.inspect.mockRejectedValueOnce(new Error("storage unavailable"));
  await expect(
    writeStorageFileText({ ...input, createIfMissing: true }, options),
  ).rejects.toThrow("storage unavailable");
  mocks.inspect.mockResolvedValue(undefined);
  await expect(writeStorageFileText(input, options)).rejects.toThrow(
    "FILE_NOT_FOUND",
  );
  for (const path of ["pretend.pdf", "archive.zip"]) {
    await expect(
      writeStorageFileText({ ...input, path, createIfMissing: true }, options),
    ).rejects.toThrow("UNSUPPORTED_NEW_TEXT_FILE");
  }
  await expect(
    writeStorageFileText(
      { storage, path: "notes.custom", text: "a\0b", createIfMissing: true },
      options,
    ),
  ).rejects.toThrow("INVALID_TEXT_CONTENT");
  expect(mocks.create).not.toHaveBeenCalled();
  expect(mocks.queue.getArray("tasks").length).toBe(0);
});
it("rejects folders and files occupying a parent directory", async () => {
  mocks.inspect.mockResolvedValue({ folder: true });
  await expect(writeStorageFileText(input, options)).rejects.toThrow(
    "TARGET_IS_FOLDER",
  );
  mocks.inspect.mockResolvedValueOnce(undefined).mockResolvedValue(file);
  await expect(
    writeStorageFileText(
      { ...input, path: "parent/notes.txt", createIfMissing: true },
      options,
    ),
  ).rejects.toThrow("TARGET_FOLDER_IS_FILE");
  expect(mocks.create).not.toHaveBeenCalled();
});
it("rejects forbidden or busy writes before reading file content", async () => {
  mocks.access.mockRejectedValueOnce(new Error("denied"));
  await expect(writeStorageFileText(input, options)).rejects.toThrow("denied");
  addTask(mocks.queue, {
    id: "busy",
    state: "pending",
    type: "process-file",
    requiredCapabilities: [],
    parameters: { storage, path: "notes.txt", userId: "user", userClaims: [] },
  });
  await expect(writeStorageFileText(input, options)).rejects.toThrow(
    "FILE_PROCESSING_IN_PROGRESS",
  );
  expect(mocks.inspect).not.toHaveBeenCalled();
  expect(mocks.update).not.toHaveBeenCalled();
});
it.each(["conflict", "recoveryRequired"])(
  "does not queue an unsaved %s result",
  async (status) => {
    mocks.update.mockResolvedValue({ status });
    expect(await writeStorageFileText(input, options)).toEqual({ status });
    expect(mocks.queue.getArray("tasks").length).toBe(0);
  },
);
it("preserves storage errors and does not queue an unsuccessful save", async () => {
  mocks.update.mockRejectedValue(new Error("SAVE_FAILED"));
  await expect(writeStorageFileText(input, options)).rejects.toThrow(
    "SAVE_FAILED",
  );
  expect(mocks.queue.getArray("tasks").length).toBe(0);
  expect(mocks.dispose).toHaveBeenCalledTimes(2);
});
it("reports a queue synchronization failure separately from saved content", async () => {
  mocks.synced
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(new Error("offline"));
  expect(await writeStorageFileText(input, options)).toMatchObject({
    status: "saved",
    indexQueued: false,
  });
});
it("does not index conversation files", async () => {
  expect(
    await writeStorageFileText(
      {
        ...input,
        storage: { type: "activity", agentId: "agent", activityId: "activity" },
      },
      options,
    ),
  ).toMatchObject({ status: "saved", indexQueued: true });
  expect(mocks.queue.getArray("tasks").length).toBe(0);
  expect(mocks.user).not.toHaveBeenCalled();
});

describe("restoreStorageHistory", () => {
  const restore = {
    ...options,
    path: file.path,
    id: "version-id",
    createServiceClient: vi.fn(),
  };
  const tasks = () => mocks.queue.getArray("tasks").toArray();

  it("rejects unsafe paths, activity files and unauthorized users before opening the queue or locking", async () => {
    await expect(
      restoreStorageHistory(storage, { ...restore, path: "../notes.txt" }),
    ).rejects.toThrow("INVALID_FILE_PATH");
    await expect(
      restoreStorageHistory(
        { type: "activity", agentId: "agent", activityId: "activity" },
        restore,
      ),
    ).rejects.toThrow("REPOSITORY_REQUIRED");
    expect(mocks.access).not.toHaveBeenCalled();
    mocks.access.mockRejectedValueOnce(new Error("denied"));
    await expect(restoreStorageHistory(storage, restore)).rejects.toThrow(
      "denied",
    );
    expect(mocks.access).toHaveBeenCalledWith(storage, "write", {
      supabase: options.supabase,
    });
    expect(mocks.synced).not.toHaveBeenCalled();
    expect(mocks.lock).not.toHaveBeenCalled();
    expect(mocks.install).not.toHaveBeenCalled();
    expect(restore.createServiceClient).not.toHaveBeenCalled();
  });

  it("installs the chosen version under the canonical path's lease, then indexes the saved content as the caller", async () => {
    const lease = new AbortController().signal;
    mocks.install.mockResolvedValue({ ...file, readableContent: "text" });
    mocks.lock.mockImplementation(
      async (_storage, _path, _supabase, _signal, operation) => {
        expect(mocks.access).toHaveBeenCalledOnce();
        expect(mocks.synced).toHaveBeenCalledOnce();
        const result = await operation(lease);
        expect(mocks.install).toHaveBeenCalledWith(
          expect.objectContaining({
            storage,
            abortSignal: lease,
            history: {
              supabase: options.supabase,
              createServiceClient: restore.createServiceClient,
              userId: "user",
              agentId: undefined,
            },
          }),
          { path: file.path, versionId: restore.id },
        );
        expect(tasks()).toEqual([]);
        return result;
      },
    );
    expect(
      await restoreStorageHistory(storage, { ...restore, path: "/notes.txt" }),
    ).toEqual({
      path: file.path,
      indexQueued: true,
    });
    expect(mocks.lock).toHaveBeenCalledWith(
      storage,
      file.path,
      options.supabase,
      expect.any(AbortSignal),
      expect.any(Function),
    );
    expect(tasks()).toMatchObject([
      {
        type: "process-file",
        parameters: {
          storage,
          path: file.path,
          userId: "user",
          userClaims: [],
          useSavedContent: true,
        },
      },
    ]);
    expect(mocks.synced).toHaveBeenCalledTimes(2);
    expect(mocks.dispose).toHaveBeenCalledTimes(2);
  });

  it("attributes an agent restore to both the authenticated user and the agent", async () => {
    const authenticatedUser = {
      userId: "worker-user",
      userClaims: "admin" as const,
    };
    mocks.install.mockResolvedValue(file);
    await restoreStorageHistory(storage, {
      ...restore,
      authenticatedUser,
      agentId: "agent",
    });
    expect(mocks.access).toHaveBeenCalledWith(storage, "write", {
      supabase: options.supabase,
      authenticatedClaims: "admin",
    });
    expect(mocks.user).not.toHaveBeenCalled();
    expect(mocks.claims).not.toHaveBeenCalled();
    expect(mocks.install.mock.calls[0][0].history).toMatchObject({
      userId: "worker-user",
      agentId: "agent",
    });
    expect(tasks()).toMatchObject([
      {
        parameters: {
          ...authenticatedUser,
          agentId: "agent",
          useSavedContent: false,
        },
      },
    ]);
  });

  it("checks for active processing after acquiring the path lock", async () => {
    mocks.lock.mockImplementation(
      async (_storage, _path, _supabase, signal, operation) => {
        addTask(mocks.queue, {
          id: "busy",
          state: "pending",
          type: "process-file",
          requiredCapabilities: [],
          parameters: {
            storage,
            path: file.path,
            userId: "user",
            userClaims: [],
          },
        });
        return operation(signal);
      },
    );
    await expect(restoreStorageHistory(storage, restore)).rejects.toThrow(
      "FILE_PROCESSING_IN_PROGRESS",
    );
    expect(mocks.install).not.toHaveBeenCalled();
    expect(tasks()).toHaveLength(1);
    expect(mocks.dispose).toHaveBeenCalledOnce();
  });

  it("returns a path conflict without indexing the file occupying the original location", async () => {
    mocks.install.mockResolvedValue(undefined);
    expect(await restoreStorageHistory(storage, restore)).toEqual({
      path: file.path,
      conflict: true,
    });
    expect(tasks()).toEqual([]);
    expect(mocks.dispose).toHaveBeenCalledTimes(2);
  });

  it("propagates installation errors without requesting processing", async () => {
    mocks.install.mockRejectedValue(new Error("VERSION_NOT_FOUND"));
    await expect(restoreStorageHistory(storage, restore)).rejects.toThrow(
      "VERSION_NOT_FOUND",
    );
    expect(tasks()).toEqual([]);
    expect(mocks.dispose).toHaveBeenCalledTimes(2);
  });

  it("skips the processing queue for restored archives", async () => {
    const path = "archive.zip";
    mocks.install.mockResolvedValue({
      ...file,
      path,
      name: path,
      type: "application/zip",
    });
    expect(await restoreStorageHistory(storage, { ...restore, path })).toEqual({
      path,
    });
    expect(tasks()).toEqual([]);
  });

  it("reports failed queue synchronization separately from a successful restore", async () => {
    mocks.install.mockResolvedValue(file);
    mocks.synced
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("offline"));
    expect(await restoreStorageHistory(storage, restore)).toEqual({
      path: file.path,
      indexQueued: false,
    });
    expect(mocks.install).toHaveBeenCalledOnce();
    expect(tasks()).toHaveLength(1);
    expect(mocks.dispose).toHaveBeenCalledTimes(2);
  });
});
