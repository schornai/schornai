import { expect, it, vi } from "vitest";
import { compareStorageVersions } from "../packages/database/src/storage/compareStorageVersions";
import {
  MARKDOWN_FILE_EXTENSION as markdown,
  TEXT_WRITE_FILE_EXTENSION as journal,
  TRANSCRIPT_FILE_EXTENSION as transcript,
} from "../packages/database/src/storage/_utils/toStorageObjectArray";
import { encodeBlob } from "../packages/database/src/storage/_utils/textWriteRecovery";
import { query } from "./helpers/supabase";

const storage = {
  type: "documentRepository",
  workspaceId: "ws",
  documentRepositoryId: "repo",
} as const;
const timestamp = "2026-12-18T12:34:56.123456+00:00";
const limit = 1024 * 1024;
function bucket() {
  const files = new Map<string, Blob>();
  const info = vi.fn(async (key: string) => {
    const blob = files.get(key);
    return { data: blob ? { size: blob.size, contentType: blob.type } : null };
  });
  const download = vi.fn((key: string) => {
    const blob = files.get(key);
    if (key.endsWith(journal))
      return blob
        ? { data: blob }
        : { data: null, error: { statusCode: "404" } };
    return { asStream: async () => ({ data: blob?.stream() }) };
  });
  return { files, info, download };
}

function setup(path = "folder/hello.txt", suffix = "") {
  const key = "ws/repo/" + path;
  const archived = {
    repository_id: "repo",
    path,
    id: crypto.randomUUID(),
    entry_id: crypto.randomUUID(),
    parts: ["", markdown, transcript] as string[] | null,
    created_at: "2026-12-17T00:00:00Z",
    size: 3,
    trash_id: null,
    trashed_at: null,
    pending_import_id: null,
    pending_source: null,
  };
  const current = {
    ...archived,
    id: crypto.randomUUID(),
    entry_id: crypto.randomUUID(),
    created_at: timestamp,
    parts: null,
  };
  const rows: Record<string, unknown>[] = [current, archived];
  const archive = bucket();
  const live = bucket();
  const archivedKey = archived.id + "/file" + suffix;
  archive.files.set(archivedKey, new Blob(["old"]));
  live.files.set(key + suffix, new Blob(["new"]));
  const repo = query({ data: { organization_id: "ws" } });
  const supabase = {
    from: vi.fn(() => repo),
    storage: { from: vi.fn(() => live) },
  };
  const queries: ReturnType<typeof query>[] = [];
  const service = {
    from: vi.fn((table: string) => {
      expect(table).toBe("repository_file_versions");
      const request = query({
        get data() {
          return rows
            .filter((row) => {
              for (const [field, value] of [
                ...request.eq.mock.calls,
                ...request.is.mock.calls,
              ])
                if (row[field] !== value) return false;
              for (const [field, values] of request.in.mock.calls)
                if (!values.includes(row[field])) return false;
              return true;
            })
            .map((row) => ({ ...row }));
        },
      });
      queries.push(request);
      return request;
    }),
    storage: { from: vi.fn(() => archive) },
  };
  const createServiceClient = vi.fn(() => service as any);
  const options = {
    path,
    fromId: archived.entry_id,
    toId: current.entry_id,
    currentCreatedAtISO: timestamp,
    supabase: supabase as any,
    createServiceClient,
    authenticatedClaims: [{ organization_id: "ws", role: "editor" as const }],
  };
  const compare = (
    extra: Partial<Parameters<typeof compareStorageVersions>[1]> = {},
  ) => compareStorageVersions(storage, { ...options, ...extra });
  return {
    compare,
    options,
    supabase,
    service,
    archive,
    live,
    rows,
    archived,
    current,
    key,
    archivedKey,
    queries,
  };
}

it.each(["html", "htm", "xhtml", "js", "md", "txt", "csv", "svg", "ics"])(
  "reads %s originals using public handles, ignoring stale extracts",
  async (extension) => {
    const f = setup("folder/start." + extension);
    f.live.files.set(f.key + markdown, new Blob(["extracted"]));
    f.archive.files.set(f.archivedKey + markdown, new Blob(["extracted"]));
    expect(await f.compare({ currentCreatedAtISO: timestamp })).toEqual({
      kind: "source",
      before: "old",
      after: "new",
    });
    expect(f.supabase.storage.from).toHaveBeenCalledWith("database_files");
    expect(f.service.storage.from).toHaveBeenCalledWith("repository-versions");
    expect(f.archive.download.mock.calls.map(([key]) => key)).toEqual([
      f.archived.id + "/file",
    ]);
    expect(f.live.download.mock.calls.map(([key]) => key)).toEqual([
      f.key + journal,
      f.key,
    ]);
    expect(f.queries).toHaveLength(2);
    expect(
      await f.compare({
        fromId: f.current.entry_id,
        toId: f.archived.entry_id,
      }),
    ).toEqual({ kind: "source", before: "new", after: "old" });
  },
);

it("compares two immutable snapshots without consulting the live bucket", async () => {
  const f = setup();
  const second = {
    ...f.archived,
    id: crypto.randomUUID(),
    entry_id: crypto.randomUUID(),
  };
  f.rows.push(second);
  f.archive.files.set(second.id + "/file", new Blob(["two"]));
  expect(
    await f.compare({ toId: second.entry_id, currentCreatedAtISO: undefined }),
  ).toEqual({
    kind: "source",
    before: "old",
    after: "two",
  });
  expect(f.supabase.storage.from).not.toHaveBeenCalled();
  expect(f.queries.filter((q) => !q.in.mock.calls.length)).toHaveLength(0);
  expect(
    await f.compare({ toId: second.entry_id, currentCreatedAtISO: timestamp }),
  ).toEqual({ kind: "stale" });
});

it("uses the last committed source from the edit journal without recovering it", async () => {
  const f = setup();
  f.live.files.set(
    f.key + journal,
    new Blob([
      JSON.stringify({
        version: 1,
        original: await encodeBlob(new Blob(["bak"])),
        sidecar: null,
      }),
    ]),
  );
  expect(await f.compare()).toEqual({
    kind: "source",
    before: "old",
    after: "bak",
  });
  expect(f.live.download.mock.calls.map(([key]) => key)).toEqual([
    f.key + journal,
  ]);
  expect(f.live.files.has(f.key + journal)).toBe(true);
});

it.each(["pdf", "png", "docx", "svgz"])(
  "reads only extracted text for large %s originals with legacy or literal changelogs",
  async (extension) => {
    const f = setup("contract." + extension, markdown);
    f.current.size = f.archived.size = limit + 42;
    f.archive.files.set(
      f.archivedKey,
      new Blob([
        "old\n# CHANGELOG\n\n## Version 1\n\n2026-12-01T10:00:00.000Z\n\n| action | row | change |\n",
      ]),
    );
    f.live.files.set(
      f.key + markdown,
      new Blob(["new\n# CHANGELOG\n\n"], { type: "text/markdown" }),
    );
    expect(await f.compare()).toEqual({
      kind: "markdown",
      before: "old",
      after: "new\n# CHANGELOG\n\n",
    });
    expect(f.archive.download.mock.calls.map(([key]) => key)).toEqual([
      f.archivedKey,
    ]);
    expect(f.live.download.mock.calls.map(([key]) => key)).toEqual([
      f.key + markdown,
    ]);
  },
);

it("renders corrected transcript text without downloading media or returning metadata", async () => {
  const f = setup("recording.webm", transcript);
  const segment = {
    timeStart: 0,
    timeEnd: 1,
    words: [
      { timeStart: 0, timeEnd: 1, word: "wrong", wordOverride: "corrected" },
    ],
  };
  f.archive.files.set(
    f.archivedKey,
    new Blob([JSON.stringify({ segments: [], textOverride: "old" })]),
  );
  f.live.files.set(
    f.key + transcript,
    new Blob([
      JSON.stringify({
        segments: [segment, { ...segment, segmentOverride: "second" }],
      }),
    ]),
  );
  expect(await f.compare()).toEqual({
    kind: "transcript",
    before: "old",
    after: "corrected\nsecond",
  });
  expect(f.live.download.mock.calls.map(([key]) => key)).toEqual([
    f.key + transcript,
  ]);
  f.live.files.set(f.key + transcript, new Blob(["invalid JSON"]));
  expect(await f.compare()).toEqual({ kind: "unavailable" });
});

it("requires editor access in the right workspace before opening any privileged client", async () => {
  const f = setup();
  await expect(f.compare({ authenticatedClaims: [] })).rejects.toThrow(
    "STORAGE_NOT_AUTHORIZED",
  );
  await expect(
    compareStorageVersions({ ...storage, workspaceId: "other" }, f.options),
  ).rejects.toThrow("STORAGE_NOT_AUTHORIZED");
  await expect(
    compareStorageVersions(
      { type: "activity", agentId: "a", activityId: "c" },
      f.options,
    ),
  ).rejects.toThrow("REPOSITORY_REQUIRED");
  await expect(f.compare({ path: "../unsafe.txt" })).rejects.toThrow(
    "INVALID_FILE_PATH",
  );
  expect(f.options.createServiceClient).not.toHaveBeenCalled();
});

it.each([
  "repository_id",
  "path",
  "trash_id",
  "trashed_at",
  "pending_import_id",
  "pending_source",
  "entry_id",
])(
  "refuses a mismatched or unpublished %s before reading Storage",
  async (field) => {
    const f = setup();
    f.rows[1]![field] = "other";
    expect(await f.compare()).toEqual({ kind: "stale" });
    expect(f.service.storage.from).not.toHaveBeenCalled();
    expect(f.supabase.storage.from).not.toHaveBeenCalled();
  },
);

it("refuses duplicate IDs, private IDs and missing or outdated live timestamps", async () => {
  const f = setup();
  expect(await f.compare({ fromId: f.current.entry_id })).toEqual({
    kind: "stale",
  });
  expect(await f.compare({ fromId: f.archived.id })).toEqual({ kind: "stale" });
  expect(await f.compare({ currentCreatedAtISO: undefined })).toEqual({
    kind: "stale",
  });
  expect(
    await f.compare({
      fromId: f.current.entry_id,
      toId: f.archived.entry_id,
      currentCreatedAtISO: undefined,
    }),
  ).toEqual({ kind: "stale" });
  expect(
    await f.compare({
      currentCreatedAtISO: timestamp.replace("123456", "123455"),
    }),
  ).toEqual({ kind: "stale" });
  expect(f.archive.download).not.toHaveBeenCalled();
  expect(f.live.download).not.toHaveBeenCalled();
});

it.each(["pending_import_id", "pending_source"])(
  "blocks downloads before an in-flight %s can roll back",
  async (field) => {
    const f = setup();
    f.rows.push({
      ...f.archived,
      entry_id: crypto.randomUUID(),
      [field]: crypto.randomUUID(),
    });
    f.live.files.set(f.key, new Blob(["tmp"]));
    f.live.info.mockImplementationOnce(async () => {
      f.rows.pop();
      return { data: { size: 3, contentType: "text/plain" } };
    });
    expect(await f.compare()).toEqual({ kind: "stale" });
    expect(f.live.download).not.toHaveBeenCalled();
    expect(f.archive.download).not.toHaveBeenCalled();
  },
);

it.each(["before", "during"])(
  "withholds a live version if cleanup exposed an unpublished archive %s the read",
  async (when) => {
    const f = setup();
    const snapshot = {
      ...f.archived,
      id: crypto.randomUUID(),
      entry_id: crypto.randomUUID(),
      created_at: f.current.created_at,
    };
    if (when === "before") f.rows.push(snapshot);
    else
      f.archive.info.mockImplementationOnce(async () => {
        f.rows.push(snapshot);
        return { data: { size: 3, contentType: "text/plain" } };
      });
    expect(await f.compare()).toEqual({ kind: "unavailable" });
    if (when === "before") expect(f.live.download).not.toHaveBeenCalled();
  },
);

it("ignores matching archive timestamps in the trash, other files or other repositories", async () => {
  const f = setup();
  const snapshot = { ...f.archived, created_at: f.current.created_at };
  for (const other of [
    { trash_id: crypto.randomUUID(), trashed_at: timestamp },
    { path: "other.txt" },
    { repository_id: "other" },
  ]) {
    f.rows.push({
      ...snapshot,
      ...other,
      id: crypto.randomUUID(),
      entry_id: crypto.randomUUID(),
    });
  }
  expect(await f.compare()).toEqual({
    kind: "source",
    before: "old",
    after: "new",
  });
});

it.each(["archivedKey", "published", "deleted", "pending"])(
  "discards the comparison when %s changes during the download",
  async (change) => {
    const f = setup();
    f.archive.info.mockImplementationOnce(async () => {
      if (change === "archivedKey") f.archived.id = crypto.randomUUID();
      if (change === "published") f.current.created_at = "2026-12-18T13:00:00Z";
      if (change === "deleted") f.rows.splice(0, 1);
      if (change === "pending")
        f.rows.push({
          ...f.archived,
          entry_id: crypto.randomUUID(),
          pending_source: {},
        });
      return { data: { size: 3, contentType: "text/plain" } };
    });
    expect(await f.compare()).toEqual({ kind: "stale" });
  },
);

it("does not fetch unsupported originals or missing archive extracts", async () => {
  const binary = setup("report.zip");
  expect(await binary.compare()).toEqual({ kind: "unavailable" });
  expect(binary.archive.download).not.toHaveBeenCalled();
  const f = setup("report.pdf", markdown);
  f.archived.parts = [""];
  expect(await f.compare()).toEqual({ kind: "unavailable" });
  expect(f.live.download).not.toHaveBeenCalled();
  expect(f.archive.download).not.toHaveBeenCalled();
});

it("enforces the byte limit before download and during streaming even with stale size metadata", async () => {
  const source = setup();
  source.archived.size = limit + 1;
  expect(await source.compare()).toEqual({ kind: "tooLarge" });
  expect(source.live.download).not.toHaveBeenCalled();
  expect(source.archive.download).not.toHaveBeenCalled();
  const f = setup("image.png", markdown);
  f.archive.files.set(f.archivedKey, new Blob(["ä".repeat(limit / 2 + 1)]));
  expect(await f.compare()).toEqual({ kind: "tooLarge" });
  expect(f.archive.download).not.toHaveBeenCalled();
  f.archive.info.mockResolvedValueOnce({
    data: { size: 3, contentType: "text/markdown" },
  });
  expect(await f.compare()).toEqual({ kind: "tooLarge" });
});

it("reports storage failures without disclosing privileged metadata or partial text", async () => {
  const f = setup();
  f.archive.info.mockRejectedValueOnce(new Error("private bucket details"));
  expect(await f.compare()).toEqual({ kind: "unavailable" });
  f.archive.files.clear();
  expect(await f.compare()).toEqual({ kind: "unavailable" });
  f.service.from.mockReturnValueOnce(
    query({ error: new Error("private history details") }),
  );
  expect(await f.compare()).toEqual({ kind: "unavailable" });
});

it("protects text-looking paths containing binary objects and a live original with mismatched length", async () => {
  const f = setup();
  f.archive.files.set(
    f.archivedKey,
    new Blob(["pdf"], { type: "application/pdf" }),
  );
  expect(await f.compare()).toEqual({ kind: "unavailable" });
  expect(f.archive.download).not.toHaveBeenCalled();
  f.archive.files.set(f.archivedKey, new Blob(["old"]));
  f.live.files.set(f.key, new Blob(["changed outside version history"]));
  expect(await f.compare()).toEqual({ kind: "stale" });
});

it.each([
  ["application/octet-stream", new Uint8Array([0x61, 0, 0x62])],
  ["application/octet-stream", new Uint8Array([0xe2, 0x80, 0xff])],
  ["", new Uint8Array([0x61, 0, 0x62])],
  ["text/plain", new Uint8Array([0x61, 0x62, 0xc3])],
] as const)(
  "rejects binary or malformed source bytes even with MIME %s",
  async (type, bytes) => {
    const f = setup();
    f.live.files.set(f.key, new Blob([bytes], { type }));
    expect(await f.compare()).toEqual({ kind: "unavailable" });
    f.live.files.set(f.key, new Blob(["new"]));
    f.archive.files.set(f.archivedKey, new Blob([bytes], { type }));
    expect(await f.compare()).toEqual({ kind: "unavailable" });
  },
);

it("accepts valid UTF-8 originals with absent or generic MIME types", async () => {
  const f = setup();
  f.live.files.set(f.key, new Blob(["€"]));
  f.archive.files.set(
    f.archivedKey,
    new Blob(["Ä."], { type: "application/octet-stream" }),
  );
  expect(await f.compare()).toEqual({
    kind: "source",
    before: "Ä.",
    after: "€",
  });
});

it("accepts exactly 1 MiB and bounds malformed text after UTF-8 conversion", async () => {
  const f = setup("report.pdf", markdown);
  f.archive.files.set(f.archivedKey, new Blob(["ä".repeat(limit / 2)]));
  expect((await f.compare()).kind).toBe("markdown");
  f.archive.files.set(
    f.archivedKey,
    new Blob([new Uint8Array(limit / 2).fill(255)]),
  );
  expect(await f.compare()).toEqual({ kind: "tooLarge" });
});
