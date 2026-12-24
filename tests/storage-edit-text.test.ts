import { beforeEach, expect, it, vi } from "vitest";
import { query } from "./helpers/supabase";
import { updateFileText } from "../packages/database/src/storage/updateFileText";
import { getDocumentBlob } from "../packages/database/src/storage/getDocumentBlob";
import { getDocumentContent } from "../packages/database/src/storage/getDocumentContent";
import { getFileTextBackup } from "../packages/database/src/storage/getFileTextBackup";
import { createFile } from "../packages/database/src/storage/createFile";
import { clearDocumentContent } from "../packages/database/src/storage/clearDocumentContent";
import { saveDocumentContent } from "../packages/database/src/storage/saveDocumentContent";
import { transferFile } from "../packages/database/src/storage/transferFile";
import { validateStoragePath } from "../packages/database/src/storage/validatePath";
import { list } from "../packages/database/src/storage/list";
import { StorageSession } from "../packages/database/src/storage/_utils/StorageSession";
import {
  MARKDOWN_FILE_EXTENSION,
  TEXT_WRITE_FILE_EXTENSION,
  TRANSCRIPT_FILE_EXTENSION,
} from "../packages/database/src/storage/_utils/toStorageObjectArray";

const prefix = "workspace/repo/";
const original = prefix + "notes.txt";
const sidecar = original + MARKDOWN_FILE_EXTENSION;
const journal = original + TEXT_WRITE_FILE_EXTENSION;
let blobs: Map<string, Blob>;
let fail: (operation: string, path: string) => "before" | "after" | undefined;
let controller: AbortController;
const logAction = vi.fn();
const events: string[] = [];
const index = query();
const from = vi.fn(() => index);
const api = {
  download: vi.fn(
    async (
      path: string,
      _options: unknown,
      { signal }: { signal: AbortSignal },
    ) => {
      signal.throwIfAborted();
      if (fail("download", path))
        return { error: new Error("download unavailable") };
      const data = blobs.get(path);
      return data
        ? { data, error: null }
        : { data: null, error: { statusCode: "404" } };
    },
  ),
  list: vi.fn(async (folder: string, { search }: { search?: string }) => {
    folder = folder.replace(/\/$/, "");
    return {
      data: [...blobs]
        .filter(
          ([path]) =>
            path.startsWith(folder + "/") &&
            !path.slice(folder.length + 1).includes("/"),
        )
        .map(([path, blob]) => ({
          name: path.slice(folder.length + 1),
          metadata: { size: blob.size, mimetype: blob.type },
        }))
        .filter((row) => !search || row.name.includes(search)),
      error: null,
    };
  }),
  upload: vi.fn(
    async (
      path: string,
      value: Blob | string,
      options: { upsert?: boolean },
    ) => {
      events.push("upload:" + path);
      const failure = fail("upload", path);
      if (failure === "before")
        return { error: new Error("upload unavailable") };
      if (!options.upsert && blobs.has(path))
        return { error: new Error("exists") };
      blobs.set(path, value instanceof Blob ? value : new Blob([value]));
      return {
        error: failure === "after" ? new Error("upload response lost") : null,
      };
    },
  ),
  update: vi.fn(async (path: string, value: Blob) => {
    events.push("update:" + path);
    const failure = fail("update", path);
    if (failure !== "before") blobs.set(path, value);
    return { error: failure ? new Error("update unavailable") : null };
  }),
  remove: vi.fn(async (paths: string[]) => {
    const failure = fail("remove", paths[0]!);
    events.push("remove:" + paths[0]);
    if (failure !== "before") paths.forEach((path) => blobs.delete(path));
    return { error: failure ? new Error("remove unavailable") : null };
  }),
  copy: vi.fn(),
};
const session = () =>
  Object.assign(
    new StorageSession({
      history: {
        userId: "user",
        supabase: { from } as any,
        createServiceClient: () =>
          ({
            rpc: async () => ({ error: null }),
            storage: { from: () => ({ copy: async () => ({ error: null }) }) },
          }) as any,
      },
      storage: {
        type: "documentRepository",
        workspaceId: "workspace",
        documentRepositoryId: "repo",
      },
      supabaseStorage: { from: () => api } as any,
      abortSignal: controller.signal,
    }),
    { logAction },
  );
const edit = (text = "after", expectedText = "before", path = "notes.txt") =>
  updateFileText({ path, text, expectedText }, { session: session() });
beforeEach(() => {
  vi.clearAllMocks();
  controller = new AbortController();
  events.length = 0;
  fail = () => undefined;
  blobs = new Map([
    [original, new Blob(["before"], { type: "text/plain" })],
    [sidecar, new Blob(["before\n# CHANGELOG\n\n"])],
  ]);
});
it.each(["calendar.ics", "LICENSE", "custom.format"])(
  "reads and edits verified UTF-8 originals with conflict detection for %s",
  async (path) => {
    const text = "Grüße 👋\r\n";
    blobs.set(
      prefix + path,
      new Blob([text], { type: "application/octet-stream" }),
    );
    expect(await getDocumentContent(path, session())).toEqual({
      type: "markdown",
      current: text,
    });
    expect(await edit("replacement", "wrong", path)).toEqual({
      status: "conflict",
    });
    expect(events).toHaveLength(0);
    expect(await edit("", text, path)).toMatchObject({
      status: "saved",
      file: { type: "text/plain;charset=utf-8" },
    });
    expect(await getDocumentContent(path, session())).toEqual({
      type: "markdown",
      current: "",
    });
    expect(await edit(text, "", path)).toMatchObject({ status: "saved" });
    expect(await blobs.get(prefix + path)!.text()).toBe(text);
  },
);
it.each([
  ["bad.utf", new Blob([new Uint8Array([0xc3, 0x28])], { type: "text/plain" })],
  ["no-extension", new Blob(["hello\0world"])],
  ["controls.dat", new Blob(["file\x01data"])],
  ["image.custom", new Blob(["GIF89a"], { type: "image/gif" })],
  ["large.unknown", new Blob(["a".repeat(1024 * 1024 + 1)])],
] as const)(
  "never exposes or overwrites non-text or oversized %s",
  async (path, blob) => {
    blobs.set(prefix + path, blob);
    expect(await getDocumentContent(path, session())).toBeUndefined();
    await expect(
      updateFileText({ path, text: "replacement" }, { session: session() }),
    ).rejects.toThrow("FILE_NOT_EDITABLE");
    if (blob.size > 1024 * 1024)
      expect(api.download.mock.calls.map(([key]) => key)).not.toContain(
        prefix + path,
      );
    expect(blobs.get(prefix + path)).toBe(blob);
    expect(events).toHaveLength(0);
  },
);
it("keeps a calendar upload's original text MIME type on edit", async () => {
  const path = "dates.ics";
  blobs.set(prefix + path, new Blob(["before"], { type: "text/calendar" }));
  expect(await edit("after", "before", path)).toMatchObject({
    status: "saved",
  });
  expect(blobs.get(prefix + path)?.type).toBe("text/calendar");
});
it("preserves the original of an unknown format through interrupted replacement and recovery", async () => {
  const path = "schedule.ics";
  const key = prefix + path;
  blobs.set(key, new Blob(["before"]));
  fail = (operation, target) =>
    operation === "update"
      ? "after"
      : operation === "upload" && target === key
        ? "before"
        : undefined;
  expect(await edit("after", "before", path)).toEqual({
    status: "recoveryRequired",
  });
  expect(await blobs.get(key)!.text()).toBe("after");
  expect(await getDocumentContent(path, session())).toMatchObject({
    current: "before",
  });
  fail = () => undefined;
  expect(await edit("after", "before", path)).toMatchObject({
    status: "saved",
  });
  expect(blobs.has(key + TEXT_WRITE_FILE_EXTENSION)).toBe(false);
  expect(await getDocumentContent(path, session())).toMatchObject({
    current: "after",
  });
});
it("compares HTML source under the file lease even when the extracted text is unchanged", async () => {
  const path = "start.HTML";
  const html = '<h1>Films</h1><script src="films.js"></script>';
  blobs.set(prefix + path, new Blob([html], { type: "text/html" }));
  blobs.set(
    prefix + path + MARKDOWN_FILE_EXTENSION,
    new Blob(["Films\n# CHANGELOG\n\n"]),
  );
  expect(await edit("replacement", "Films", path)).toEqual({
    status: "conflict",
  });
  expect(await edit(html, html, path)).toMatchObject({ status: "saved" });
  expect(events).toHaveLength(0);
  const next = html.replace("films.js", "dashboard.js");
  expect(await edit(next, html, path)).toMatchObject({
    status: "saved",
    file: { size: next.length, readableContent: undefined },
  });
  expect(from).toHaveBeenCalledExactlyOnceWith("sources");
  expect(index.delete).toHaveBeenCalledOnce();
  expect(index.eq).toHaveBeenCalledWith("database_id", "repo");
  expect(index.eq).toHaveBeenCalledWith(
    "url",
    "database_files/" + prefix + path,
  );
  expect(await blobs.get(prefix + path)!.text()).toBe(next);
  expect(blobs.has(prefix + path + MARKDOWN_FILE_EXTENSION)).toBe(false);
  expect(await getDocumentContent(path, session())).toBeUndefined();
  expect(logAction).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ state: "created", content: undefined }),
  );
  expect(await edit("<h1>New</h1>", html, path)).toEqual({
    status: "conflict",
  });
});
it("corrects the MIME when editing a legacy text/plain SVG and invalidates the old extract", async () => {
  const path = "art.svg";
  blobs.set(prefix + path, new Blob(["<svg/>"], { type: "text/plain" }));
  blobs.set(prefix + path + MARKDOWN_FILE_EXTENSION, new Blob(["old"]));
  expect(
    await edit("<svg><title>New</title></svg>", "<svg/>", path),
  ).toMatchObject({
    status: "saved",
    file: { type: "image/svg+xml" },
  });
  expect(blobs.get(prefix + path)!.type).toBe("image/svg+xml");
  expect(await getDocumentContent(path, session())).toBeUndefined();
});
it("publishes the new original and its plain Markdown only after both writes commit", async () => {
  expect(await edit("Grüße 👋")).toMatchObject({ status: "saved" });
  expect(await blobs.get(original)!.text()).toBe("Grüße 👋");
  const content = await getDocumentContent("notes.txt", session());
  expect(content).toMatchObject({
    current: "Grüße 👋",
    type: "markdown",
  });
  expect(blobs.has(journal)).toBe(false);
  expect(await blobs.get(sidecar)!.text()).toBe("Grüße 👋");
  expect(events[0]).toBe("upload:" + journal);
  expect(events.at(-1)).toBe("remove:" + journal);
  expect(logAction).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      state: "created",
      content: expect.objectContaining({ current: "Grüße 👋" }),
    }),
  );
});
it.each([false, true])(
  "restores exact original and extract if replacing the original fails (sidecar existed: %s)",
  async (hasSidecar) => {
    if (!hasSidecar) blobs.delete(sidecar);
    const before = new Map(blobs);
    fail = (operation) => (operation === "update" ? "before" : undefined);
    await expect(edit()).rejects.toThrow("update unavailable");
    for (const [path, blob] of before)
      expect(await blobs.get(path)!.text()).toBe(await blob.text());
    expect(blobs.has(sidecar)).toBe(hasSidecar);
    expect(blobs.has(journal)).toBe(false);
    expect(logAction).not.toHaveBeenCalledWith(
      expect.objectContaining({ state: "created" }),
    );
    fail = () => undefined;
    expect(await edit()).toMatchObject({ status: "saved" });
  },
);
it("keeps backups readable and retries recovery before checking the expected text", async () => {
  fail = (operation, path) =>
    operation === "update"
      ? "after"
      : operation === "upload" && path === original
        ? "before"
        : undefined;
  expect(await edit()).toEqual({ status: "recoveryRequired" });
  expect(await blobs.get(original)!.text()).toBe("after");
  expect(blobs.has(journal)).toBe(true);
  expect(await (await getDocumentBlob("notes.txt", session()))!.text()).toBe(
    "before",
  );
  expect(await getDocumentContent("notes.txt", session())).toMatchObject({
    current: "before",
    type: "markdown",
  });
  expect(
    await (await getFileTextBackup(original, {
      storage: api as any,
      signal: controller.signal,
    }))!.blob!.text(),
  ).toBe("before");
  expect(logAction).not.toHaveBeenCalledWith(
    expect.objectContaining({ state: "created" }),
  );
  fail = () => undefined;
  expect(await edit()).toMatchObject({ status: "saved" });
  expect(await getDocumentContent("notes.txt", session())).toMatchObject({
    current: "after",
    type: "markdown",
  });
});
it("recovers after cancellation without writing after the lease signal is aborted", async () => {
  fail = (operation, path) => {
    if (operation === "upload" && path === sidecar) controller.abort();
    return undefined;
  };
  expect(await edit()).toEqual({ status: "recoveryRequired" });
  expect(api.update).not.toHaveBeenCalled();
  expect(blobs.has(journal)).toBe(true);
  fail = () => undefined;
  controller = new AbortController();
  expect(await edit()).toMatchObject({ status: "saved" });
});
it("recognizes a successful commit whose final response was lost", async () => {
  fail = (operation, path) =>
    operation === "remove" && path === journal ? "after" : undefined;
  expect(await edit()).toMatchObject({ status: "saved" });
  expect(await blobs.get(original)!.text()).toBe("after");
  expect(blobs.has(journal)).toBe(false);
});
it("does not modify data when the backup cannot be read or persisted", async () => {
  fail = (operation, path) =>
    operation === "download" && path === original ? "before" : undefined;
  await expect(edit()).rejects.toThrow("download unavailable");
  expect(events).toEqual([]);
  fail = (operation, path) =>
    operation === "upload" && path === journal ? "before" : undefined;
  await expect(edit()).rejects.toThrow("upload unavailable");
  expect(await blobs.get(original)!.text()).toBe("before");
  expect(api.update).not.toHaveBeenCalled();
});
it("rolls back a text change if old search snippets could not be invalidated", async () => {
  index.throwOnError.mockRejectedValueOnce(new Error("index unavailable"));
  await expect(edit()).rejects.toThrow("index unavailable");
  expect(await blobs.get(original)!.text()).toBe("before");
  expect(await blobs.get(sidecar)!.text()).toBe("before\n# CHANGELOG\n\n");
  expect(blobs.has(journal)).toBe(false);
  expect(logAction).not.toHaveBeenCalled();
});
it("leaves the old version intact when removing the stale sidecar fails", async () => {
  const path = "page.html";
  const extract = prefix + path + MARKDOWN_FILE_EXTENSION;
  blobs.set(prefix + path, new Blob(["<p>old</p>"]));
  blobs.set(extract, new Blob(["old"]));
  fail = (operation, target) =>
    operation === "remove" && target === extract ? "before" : undefined;
  await expect(edit("<p>new</p>", "<p>old</p>", path)).rejects.toThrow(
    "remove unavailable",
  );
  expect(await blobs.get(extract)!.text()).toBe("old");
  expect(blobs.has(prefix + path + TEXT_WRITE_FILE_EXTENSION)).toBe(false);
  expect(api.update).not.toHaveBeenCalled();
  expect(await getDocumentContent(path, session())).toMatchObject({
    current: "old",
  });
  fail = () => undefined;
  expect(await edit("<p>new</p>", "<p>old</p>", path)).toMatchObject({
    status: "saved",
  });
});
it("keeps the previous contents visible if writing or rolling back a text sidecar fails", async () => {
  fail = (operation, path) =>
    operation === "upload" && path === sidecar ? "before" : undefined;
  expect(await edit()).toEqual({ status: "recoveryRequired" });
  expect(api.update).not.toHaveBeenCalled();
  expect(await getDocumentContent("notes.txt", session())).toEqual({
    type: "markdown",
    current: "before",
  });
  fail = () => undefined;
  expect(await edit()).toMatchObject({ status: "saved" });
});
it("rejects stale edits and oversized text without creating a backup", async () => {
  expect(await edit("mine", "stale")).toEqual({ status: "conflict" });
  await expect(edit("ü".repeat(1024 * 1024))).rejects.toThrow(
    "TEXT_FILE_TOO_LARGE",
  );
  expect(events).toEqual([]);
});
it.each([
  "report.pdf",
  "picture.png",
  "compressed.svgz",
  "document.docx",
  "movie.mp4",
  "audio.webm",
  "speech.wav",
])(
  "rejects edits to %s even with available extracted content",
  async (path) => {
    blobs.set(prefix + path, new Blob(["binary"]));
    const suffix = /\.(webm|wav|mp4)$/.test(path)
      ? TRANSCRIPT_FILE_EXTENSION
      : MARKDOWN_FILE_EXTENSION;
    const content =
      suffix === TRANSCRIPT_FILE_EXTENSION ? '{"segments":[]}' : "before";
    blobs.set(prefix + path + suffix, new Blob([content]));
    await expect(edit("correction", "before", path)).rejects.toThrow(
      "FILE_NOT_EDITABLE",
    );
    expect(await blobs.get(prefix + path)!.text()).toBe("binary");
    expect(await blobs.get(prefix + path + suffix)!.text()).toBe(content);
    expect(events).toHaveLength(0);
    expect(logAction).not.toHaveBeenCalled();
  },
);
it("rejects reserved JSON paths even on the internal edit operation", async () => {
  await expect(
    edit("", "", "speech.wav" + TRANSCRIPT_FILE_EXTENSION),
  ).rejects.toThrow("INVALID_FILE_PATH");
  expect(events).toHaveLength(0);
});
it("hides and reserves recovery files and rejects competing overwrites or copies", async () => {
  fail = (operation) =>
    operation === "update" || operation === "remove" ? "before" : undefined;
  expect(await edit()).toEqual({ status: "recoveryRequired" });
  fail = () => undefined;
  expect((await list("", session())).map((file) => file.name)).toEqual([
    "notes.txt",
  ]);
  expect(() =>
    validateStoragePath("notes.txt" + TEXT_WRITE_FILE_EXTENSION),
  ).toThrow("INVALID_FILE_PATH");
  await expect(
    createFile(new Blob(["replacement"]), "notes.txt", session()),
  ).rejects.toThrow("TEXT_WRITE_RECOVERY_REQUIRED");
  await expect(clearDocumentContent("notes.txt", session())).rejects.toThrow(
    "TEXT_WRITE_RECOVERY_REQUIRED",
  );
  expect(
    await saveDocumentContent(
      { file: true, path: "notes.txt" } as any,
      { type: "markdown", current: "replacement" },
      session(),
    ),
  ).toBe(false);
  await expect(
    transferFile(
      { path: "notes.txt", storageSession: session() },
      { path: "copy.txt", storageSession: session() },
    ),
  ).rejects.toThrow("TEXT_WRITE_RECOVERY_REQUIRED");
  expect(api.copy).not.toHaveBeenCalled();
});
