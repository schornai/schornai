import "./client-setup";
import { beforeEach, expect, it, vi } from "vitest";
import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "../../packages/database/src/_shared/_types";
import { database } from "../helpers/supabase";
import {
  executeFiles,
  filesRequestSchema,
} from "../../apps/web/lib/htmlSdk/files";

const io = vi.hoisted(() => ({
  addTask: vi.fn(),
  active: vi.fn(),
  locked: vi.fn(),
  file: vi.fn(),
  edit: vi.fn(),
  folder: vi.fn(),
  remove: vi.fn(),
  stage: vi.fn(),
  install: vi.fn(),
  transcriber: vi.fn(),
}));
vi.mock(
  "@schornio/aibox-realtime/server/ServerRealtimeWebsocketProvider",
  () => ({
    ServerRealtimeWebsocketProvider: class {},
  }),
);
vi.mock("@schornio/aibox-realtime/server/ServerRealtimeProvider", () => ({
  ServerRealtimeProvider: class {
    document = {};
    async waitForSynced() {}
    async [Symbol.asyncDispose]() {}
  },
}));
vi.mock(
  "@schornio/aibox-realtime/documents/storage/StorageRealtimeSession",
  async () => {
    const { StorageSession } =
      await import("../../packages/database/src/storage/_utils/StorageSession");
    return {
      StorageRealtimeSession: class extends StorageSession {
        logAction = vi.fn();
        async [Symbol.asyncDispose]() {}
      },
    };
  },
);
vi.mock(
  "@schornio/aibox-realtime/documents/storage/findActiveFileTask",
  () => ({ findActiveFileTask: io.active }),
);
vi.mock("@schornio/aibox-realtime/documents/taskQueue/addTask", () => ({
  addTask: io.addTask,
}));
vi.mock("@schornio/aibox-package-database/storage/withStorageFileLock", () => ({
  withStorageFileLock: io.locked,
}));
vi.mock(
  "@schornio/aibox-package-database/storage/getStorageTranscriber",
  () => ({ getStorageTranscriber: io.transcriber }),
);
vi.mock("@schornio/aibox-package-database/storage/createFile", () => ({
  createFile: io.file,
}));
vi.mock("@schornio/aibox-package-database/storage/createFolder", () => ({
  createFolder: io.folder,
}));
vi.mock("@schornio/aibox-package-database/storage/updateFileText", () => ({
  updateFileText: io.edit,
}));
vi.mock("@schornio/aibox-package-database/storage/remove", () => ({
  remove: io.remove,
}));
vi.mock(
  "@schornio/aibox-package-database/storage/installRepositoryFile",
  () => ({ installRepositoryFile: io.install }),
);

const folder = {
  type: "folder",
  documentRepositoryId: "repo",
  workspaceId: "workspace",
  path: "shared",
} as const;
const updated = "2026-12-01T10:00:00.000Z";
const note = "Grüße";
const roles = [{ organization_id: "workspace", role: "editor" }];
function setup() {
  const { supabase, builders } = database({
    databases: { data: { organization_id: "workspace" } },
  });
  const entries = new Map<string, Blob | null>([
    ["shared", null],
    ["shared/notes", null],
    ["shared/notes/one.txt", new Blob([note])],
    ["shared/audio.wav", new Blob(["abc"])],
    ["private.txt", new Blob(["secret"])],
  ]);
  const bucket = {
    list: vi.fn(async (path: string) => {
      const prefix =
        path.slice("workspace/repo/".length) + (path.endsWith("/") ? "" : "/");
      return {
        data: [...entries]
          .filter(
            ([key]) =>
              key.startsWith(prefix) && !key.slice(prefix.length).includes("/"),
          )
          .map(([key, blob]) => ({
            name: key.slice(prefix.length),
            updated_at: updated,
            metadata: blob && { size: blob.size, mimetype: blob.type },
          })),
      };
    }),
    download: vi.fn(async (path: string) => {
      const data = entries.get(path.slice("workspace/repo/".length));
      return data ? { data } : { error: { statusCode: "404" } };
    }),
  };
  const getClaims = vi.fn(async () => ({
    data: { claims: { organization_roles: roles } },
  }));
  const client = {
    ...supabase,
    storage: {
      from: (name: string) =>
        name === "repository-uploads" ? { upload: io.stage } : bucket,
    },
    auth: {
      getClaims,
      getUser: async () => ({ data: { user: { id: "me" } } }),
    },
  };
  async function call(
    op: string,
    path: string,
    input = {},
    location: string = folder.path,
  ) {
    return executeFiles(
      filesRequestSchema.parse({
        op: "files." + op,
        resource: "docs",
        path,
        ...input,
      }),
      { ...folder, path: location },
      client as unknown as SupabaseClient,
    );
  }
  return { call, entries, bucket, getClaims, builders };
}

beforeEach(() => {
  vi.resetAllMocks();
  io.locked.mockImplementation((_storage, _path, _client, signal, run) =>
    run(signal),
  );
  io.file.mockImplementation(async (_blob, path) => ({ file: true, path }));
  io.install.mockImplementation(async (_session, { path }) => ({
    file: true,
    path,
  }));
  io.stage.mockResolvedValue({ error: null });
  io.edit.mockResolvedValue({
    status: "saved",
    file: { file: true, path: "shared/notes/one.txt" },
  });
  io.transcriber.mockResolvedValue({ modelIdentifier: "local-model" });
});

it("limits lists to relative paths and reads the original bytes with the current user's access", async () => {
  const { call, bucket, builders } = setup();
  expect(await call("list", "")).toEqual([
    expect.objectContaining({
      file: true,
      path: "audio.wav",
      updatedAtISO: updated,
    }),
    { folder: true, name: "notes", path: "notes" },
  ]);
  expect(await call("list", "notes")).toMatchObject([
    { path: "notes/one.txt" },
  ]);
  expect(await call("read", "notes/one.txt")).toBe(note);
  expect(await call("read", "audio.wav", { format: "base64" })).toBe("YWJj");
  expect(builders.databases!.eq).toHaveBeenCalledTimes(4);
  expect(builders.databases!.eq).toHaveBeenCalledWith("id", "repo");
  expect(bucket.list).toHaveBeenCalledWith(
    "workspace/repo/shared",
    expect.anything(),
    expect.anything(),
  );
  await expect(call("read", "private.txt")).rejects.toThrow("FILE_NOT_FOUND");
  expect(await call("read", "private.txt", {}, "")).toBe("secret");
});

it("fails closed on other workspaces and rejects writes when the user has only read access", async () => {
  const { call, bucket, getClaims, builders } = setup();
  getClaims.mockResolvedValue({
    data: {
      claims: {
        organization_roles: [
          { organization_id: "workspace", role: "user" },
          { organization_id: "other", role: "editor" },
        ],
      },
    },
  });
  await expect(call("create", "new.txt", { text: "test" })).rejects.toThrow(
    "STORAGE_NOT_AUTHORIZED",
  );
  await expect(
    call("update", "notes/one.txt", { text: "test", expectedText: note }),
  ).rejects.toThrow("STORAGE_NOT_AUTHORIZED");
  await expect(call("transcribe", "audio.wav")).rejects.toThrow(
    "STORAGE_NOT_AUTHORIZED",
  );
  builders.databases!.maybeSingle.mockResolvedValueOnce({
    data: { organization_id: "other" },
  });
  await expect(call("list", "")).rejects.toThrow("STORAGE_NOT_AUTHORIZED");
  expect(bucket.list).not.toHaveBeenCalled();
  expect(io.locked).not.toHaveBeenCalled();
  expect(io.addTask).not.toHaveBeenCalled();
});

it("rejects path aliases, traversal, private sidecars and manifest changes before storage access", async () => {
  const { call, builders } = setup();
  for (const path of [
    "",
    "/private.txt",
    "../private.txt",
    "a//b",
    "a\\c",
    "a/../c",
    "./a",
    "．．/private.txt",
    "%2e%2e/test",
    "notes/ one.txt",
    "notes/one.txt#foo",
    "a\u202Eb",
    ".empty-folder-placeholder",
    "audio.wav.__xrag_transcript.json",
    "x.__xrag_text_write.json",
    "schornai-manifest.json",
    "notes/schornai-manifest.json",
  ])
    await expect(call("delete", path), path).rejects.toThrow();
  await expect(
    call("update", "schornai-manifest.json", { text: "{}", expectedText: "" }),
  ).rejects.toThrow("MANIFEST_READ_ONLY");
  await expect(
    call("create", "new.txt", { text: "test" }, "../secret"),
  ).rejects.toThrow();
  await expect(call("list", "", {}, "array%2f")).rejects.toThrow();
  await expect(call("read", "x".repeat(1024))).rejects.toThrow();
  expect(builders.databases!.select).not.toHaveBeenCalled();
});

it("validates request shapes and bounds data on both reads and uploads", async () => {
  const { call, entries, bucket } = setup();
  for (const input of [
    { base64: "not base64" },
    { base64: "AAAA", mimeType: "audio/wav\nother" },
    { base64: "AAAA", text: "ambiguous" },
    { base64: "A".repeat(480 * 1024 + 4) },
    { text: "ok", storage: folder },
  ])
    await expect(call("create", "sample", input)).rejects.toThrow();
  await expect(
    call("update", "file.txt", { text: "no previous value" }),
  ).rejects.toThrow();
  entries.set("shared/huge", new Blob([new Uint8Array(1024 * 1024 + 1)]));
  await expect(call("read", "huge")).rejects.toThrow("FILE_TOO_LARGE");
  expect(bucket.download).not.toHaveBeenCalled();
  await expect(call("read", "notes")).rejects.toThrow("FILE_NOT_FOUND");
});

it("creates under the scoped lease, never overwrites on create and enqueues text processing", async () => {
  const { call } = setup();
  expect(await call("create", "notes/two.txt", { text: note })).toEqual({
    path: "notes/two.txt",
  });
  expect(io.locked).toHaveBeenCalledWith(
    expect.objectContaining({ documentRepositoryId: "repo" }),
    "shared/notes/two.txt",
    expect.anything(),
    expect.anything(),
    expect.any(Function),
  );
  expect(io.file).toHaveBeenCalledWith(
    expect.any(Blob),
    "shared/notes/two.txt",
    expect.anything(),
    { upsert: false },
  );
  expect(await io.file.mock.calls[0]![0].text()).toBe(note);
  expect(io.addTask).toHaveBeenCalledWith(
    {},
    expect.objectContaining({ type: "process-file" }),
  );
  expect(revalidatePath).toHaveBeenCalledOnce();
  await expect(call("create", "audio.wav", { base64: "YQ==" })).rejects.toThrow(
    "FILE_ALREADY_EXISTS",
  );
  await expect(call("create", "absent/one.txt", { text: "a" })).rejects.toThrow(
    "TARGET_FOLDER_NOT_FOUND",
  );
  await expect(call("create", "bad.mp3", { text: "a" })).rejects.toThrow(
    "UNSUPPORTED_NEW_TEXT_FILE",
  );
  expect(io.file).toHaveBeenCalledOnce();
});

it("accepts new text formats and requires expectedText only for verified originals", async () => {
  const { call, entries } = setup();
  io.file.mockImplementationOnce(async (blob, path) => {
    entries.set(path, blob);
    return { file: true, path };
  });
  await call("create", "calendar.ics", { text: note });
  expect(await call("read", "calendar.ics")).toBe(note);
  expect(io.addTask).toHaveBeenCalledWith(
    {},
    expect.objectContaining({ type: "process-file" }),
  );
  const binary = { base64: "YQ==", expectedUpdatedAtISO: updated };
  await expect(call("update", "calendar.ics", binary)).rejects.toThrow(
    "EXPECTED_TEXT_REQUIRED",
  );
  expect(io.stage).not.toHaveBeenCalled();
  entries.set("shared/data.custom", new Blob([new Uint8Array([0xff])]));
  await call("update", "data.custom", binary);
  expect(io.stage).toHaveBeenCalledOnce();
});
it("reports a completed save even when indexing could not be queued", async () => {
  const { call } = setup();
  io.addTask.mockImplementation(() => {
    throw new Error("offline");
  });
  expect(await call("create", "new.txt", { text: note })).toEqual({
    path: "new.txt",
    indexQueued: false,
  });
  expect(
    await call("update", "notes/one.txt", { text: "two", expectedText: note }),
  ).toEqual({
    path: "notes/one.txt",
    indexQueued: false,
  });
  expect(revalidatePath).toHaveBeenCalledTimes(2);
});

it("keeps the editor conflict check and refuses to bypass it via binary writes", async () => {
  const { call } = setup();
  const change = { text: "correct", expectedText: note };
  await call("update", "notes/one.txt", change);
  expect(io.edit).toHaveBeenCalledWith(
    { path: "shared/notes/one.txt", ...change },
    expect.anything(),
  );
  io.edit.mockResolvedValueOnce({ status: "conflict" });
  await expect(call("update", "notes/one.txt", change)).rejects.toThrow(
    "FILE_NOT_SAVED",
  );
  await expect(
    call("update", "notes/one.txt", {
      base64: "YQ==",
      expectedUpdatedAtISO: updated,
    }),
  ).rejects.toThrow("EXPECTED_TEXT_REQUIRED");
  expect(io.stage).not.toHaveBeenCalled();
  expect(revalidatePath).toHaveBeenCalledOnce();
});

it("stages binary replacements as the caller and requires an unchanged file before installing", async () => {
  const { call } = setup();
  const input = {
    base64: "YQ==",
    mimeType: "audio/wav",
    expectedUpdatedAtISO: updated,
  };
  await expect(call("update", "missing.wav", input)).rejects.toThrow(
    "FILE_CHANGED",
  );
  await expect(
    call("update", "audio.wav", {
      ...input,
      expectedUpdatedAtISO: "2020-01-01T00:00:00.000Z",
    }),
  ).rejects.toThrow("FILE_CHANGED");
  expect(io.stage).not.toHaveBeenCalled();
  await call("update", "audio.wav", input);
  const [key, file, options] = io.stage.mock.calls[0]!;
  expect(key).toMatch(/^workspace\/repo\/[a-f0-9-]+\/shared\/audio.wav$/);
  expect(options).toEqual({ upsert: false });
  expect(file.type).toBe("audio/wav");
  expect(await file.text()).toBe("a");
  expect(io.install).toHaveBeenCalledWith(expect.anything(), {
    path: "shared/audio.wav",
    uploadId: key.split("/")[2],
  });
  expect(io.addTask).not.toHaveBeenCalled();
  io.stage.mockResolvedValueOnce({ error: new Error("private") });
  await expect(call("update", "audio.wav", input)).rejects.toThrow(
    "FILE_STAGE_FAILED",
  );
  io.install.mockResolvedValueOnce(undefined);
  await expect(call("update", "audio.wav", input)).rejects.toThrow(
    "FILE_CHANGED",
  );
  expect(revalidatePath).toHaveBeenCalledOnce();
});

it("limits deletion to one file or the placeholder of an empty directory", async () => {
  const { call, entries } = setup();
  await call("mkdir", "empty");
  expect(io.folder).toHaveBeenCalledWith("shared/empty", expect.anything());
  entries.set("shared/empty", null);
  await expect(call("delete", "notes")).rejects.toThrow("FOLDER_NOT_EMPTY");
  await expect(call("delete", "missing")).rejects.toThrow("FILE_NOT_FOUND");
  expect(io.remove).not.toHaveBeenCalled();
  await call("delete", "empty");
  const check = io.remove.mock.calls[0]![2].beforeRemove;
  expect(() => check("shared/empty/.empty-folder-placeholder")).not.toThrow();
  expect(() => check("shared/empty/schornai-manifest.json")).toThrow(
    "FILE_CHANGED",
  );
  await call("delete", "notes/one.txt");
  const single = io.remove.mock.calls[1]![2].beforeRemove;
  expect(() => single("shared/notes/one.txt")).not.toThrow();
  expect(() => single("shared/notes/one.txt/child")).toThrow("FILE_CHANGED");
  io.active.mockReturnValueOnce({ id: "busy" });
  expect(() => single("shared/notes/one.txt")).toThrow(
    "FILE_PROCESSING_IN_PROGRESS",
  );
});

it("only transcribes on explicit request, under the authenticated identity with the configured model", async () => {
  const { call } = setup();
  await call("create", "recording.mp3", { base64: "YQ==" });
  expect(io.addTask).not.toHaveBeenCalled();
  expect(await call("transcribe", "audio.wav")).toEqual({ status: "queued" });
  expect(io.addTask).toHaveBeenCalledWith(
    {},
    expect.objectContaining({
      type: "transcribe",
      parameters: expect.objectContaining({
        path: "shared/audio.wav",
        userId: "me",
        userClaims: roles,
        modelIdentifier: "local-model",
      }),
    }),
  );
  io.active.mockReturnValueOnce({ id: "pending" });
  expect(await call("transcribe", "audio.wav")).toEqual({
    status: "alreadyQueued",
  });
  io.transcriber.mockResolvedValueOnce(undefined);
  expect(await call("transcribe", "audio.wav")).toEqual({
    status: "unsupported",
  });
  expect(io.addTask).toHaveBeenCalledOnce();
  await expect(call("transcribe", "gone.mp3")).rejects.toThrow(
    "FILE_NOT_FOUND",
  );
  await expect(call("transcribe", "notes/one.txt")).rejects.toThrow(
    "MEDIA_REQUIRED",
  );
});

it("returns only validated segments and corrected text while supporting pending transcripts", async () => {
  const { call, entries } = setup();
  expect(await call("transcript", "audio.wav")).toBeNull();
  const segments = [
    { timeStart: 0, timeEnd: 1, segmentOverride: "Corrected", words: [] },
  ];
  entries.set(
    "shared/audio.wav.__xrag_transcript.json",
    new Blob([JSON.stringify({ segments, secret: "value" })]),
  );
  expect(await call("transcript", "audio.wav")).toEqual({
    text: "Corrected",
    segments,
  });
  await expect(call("transcript", "notes/one.txt")).rejects.toThrow(
    "MEDIA_REQUIRED",
  );
});
