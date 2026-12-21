import { describe, expect, it, vi } from "vitest";
import { StorageSession } from "../packages/database/src/storage/_utils/StorageSession";
import {
  captureVersion,
  publishChange,
} from "../packages/database/src/storage/_utils/repositoryHistory";
import { installRepositoryFile } from "../packages/database/src/storage/installRepositoryFile";
import { cleanupStorageHistory } from "../packages/database/src/storage/cleanupStorageHistory";
import { listStorageHistory } from "../packages/database/src/storage/listStorageHistory";
import {
  MARKDOWN_FILE_EXTENSION as markdown,
  TRANSCRIPT_FILE_EXTENSION as transcript,
  TEXT_WRITE_FILE_EXTENSION as journal,
} from "../packages/database/src/storage/_utils/toStorageObjectArray";
import { query } from "./helpers/supabase";

const storage = {
  type: "documentRepository",
  workspaceId: "ws",
  documentRepositoryId: "repo",
} as const;
const path = "notes/report.pdf";
const original = "ws/repo/" + path;
const versionId = crypto.randomUUID();
const uploadId = crypto.randomUUID();
const version = {
  id: versionId,
  entry_id: crypto.randomUUID(),
  parts: ["", markdown],
  trash_id: null,
  trashed_at: null,
};
const deleted = {
  ...version,
  trash_id: versionId,
  trashed_at: new Date().toISOString(),
};
const auth = {
  authenticatedClaims: [{ organization_id: "ws", role: "editor" as const }],
};
function setup(record: any = version) {
  const files = new Map<string, string>([
    [original, "new"],
    [original + transcript, "new transcript"],
  ]);
  const archives = new Map([
    [versionId + "/file", "old"],
    [versionId + "/file" + markdown, "corrected text"],
  ]);
  const staged = new Map([["ws/repo/" + uploadId + "/" + path, "uploaded"]]);
  const bucket = (contents: Map<string, string>) => ({
    info: vi.fn(async (key: string) => ({
      data: contents.has(key)
        ? { contentType: "text/plain", size: contents.get(key)!.length }
        : null,
    })),
    download: vi.fn((key: string) => ({
      asStream: async () => ({ data: contents.get(key) }),
    })),
    remove: vi.fn(async (keys: string[]) => {
      keys.forEach((k) => contents.delete(k));
      return { error: null };
    }),
  });
  const archive = bucket(archives);
  const uploads = bucket(staged);
  const live = {
    ...bucket(files),
    list: vi.fn(async (folder: string) => {
      const prefix = folder.replace(/\/$/, "") + "/";
      return {
        data: [...files.entries()]
          .filter(
            ([key]) =>
              key.startsWith(prefix) && !key.slice(prefix.length).includes("/"),
          )
          .map(([key, value]) => ({
            name: key.slice(prefix.length),
            metadata: { size: value.length, mimetype: "text/plain" },
          })),
      };
    }),
    copy: vi.fn(async (key: string, target: string, options: any) => {
      expect(options.destinationBucket).toBe("repository-versions");
      archives.set(target, files.get(key)!);
      return { error: null as unknown };
    }),
    upload: vi.fn(
      async (key: string, value: string, { upsert }: { upsert: boolean }) => {
        if (files.has(key) && !upsert) throw Error("collision");
        files.set(key, value);
        return { error: null as unknown };
      },
    ),
  };
  const versions = query({ data: record });
  const sources = query();
  const repo = query({ data: { organization_id: "ws" } });
  const service = {
    rpc: vi.fn(async (_operation: string, _args: unknown) => ({
      error: null as unknown,
    })),
    from: vi.fn(() => versions),
    storage: {
      from: vi.fn((name: string) =>
        name === "repository-versions" ? archive : live,
      ),
    },
  };
  const supabase = {
    from: vi.fn((table: string) => (table === "databases" ? repo : sources)),
    storage: {
      from: vi.fn((name: string) =>
        name === "repository-uploads" ? uploads : live,
      ),
    },
    auth: { getUser: async () => ({ data: { user: { id: "editor" } } }) },
  } as any;
  const history = {
    supabase,
    createServiceClient: vi.fn(() => service as any),
    agentId: "assistant",
  };
  const session = Object.assign(
    new StorageSession({ storage, supabaseStorage: supabase.storage, history }),
    { logAction: vi.fn() },
  );
  return {
    history,
    session,
    service,
    files,
    archives,
    live,
    archive,
    uploads,
    versions,
    sources,
  };
}
describe("repository recovery", () => {
  it("checkpoints all current objects before restoring the selected content and recording the authenticated agent", async () => {
    const { session, service, files, archives, versions, sources } = setup();
    const file = await installRepositoryFile(session, { path, versionId });
    expect(file).toMatchObject({ path, readableContent: "text" });
    expect(versions.eq.mock.calls).toEqual([
      ["repository_id", "repo"],
      ["path", path],
      ["entry_id", versionId],
    ]);
    expect(versions.is).toHaveBeenCalledWith("pending_import_id", null);
    expect(versions.is).toHaveBeenCalledWith("pending_source", null);
    expect(service.rpc.mock.calls[0]).toEqual([
      "capture_repository_version",
      expect.objectContaining({ p_parts: ["", transcript] }),
    ]);
    const id = (service.rpc.mock.calls[0]![1] as any).p_id;
    expect(archives.get(id + "/file")).toBe("new");
    expect(archives.get(id + "/file" + transcript)).toBe("new transcript");
    expect(files).toEqual(
      new Map([
        [original, "old"],
        [original + markdown, "corrected text"],
      ]),
    );
    expect(sources.delete).toHaveBeenCalledOnce();
    expect(service.rpc.mock.calls[1]).toEqual([
      "publish_repository_change",
      expect.objectContaining({
        p_user: "editor",
        p_agent: "assistant",
        p_repository: "repo",
        p_path: path,
      }),
    ]);
  });
  it("refuses a collision at the destination or a parent without replacing any data", async () => {
    const { session, files, service } = setup(deleted);
    expect(
      await installRepositoryFile(session, { path, versionId }),
    ).toBeUndefined();
    files.clear();
    files.set("ws/repo/notes", "blocked");
    expect(
      await installRepositoryFile(session, { path, versionId }),
    ).toBeUndefined();
    expect(service.rpc).not.toHaveBeenCalled();
  });
  it("restores a complete trash entry into an empty path and keeps archived bytes private", async () => {
    const { session, files, service, live } = setup(deleted);
    files.clear();
    await installRepositoryFile(session, { path, versionId });
    expect(files.get(original)).toBe("old");
    expect(live.upload.mock.calls[0]![2]).toMatchObject({ upsert: false });
    expect(service.rpc).toHaveBeenCalledWith(
      "publish_repository_change",
      expect.objectContaining({ p_restore: versionId }),
    );
  });
  it.each([
    null,
    { ...version, parts: null },
    { ...deleted, trash_id: "another" },
    { ...deleted, trashed_at: "2000-01-01" },
  ])("denies missing, current, buried or expired versions", async (row) => {
    const { session, live, archive } = setup(row);
    await expect(
      installRepositoryFile(session, { path, versionId }),
    ).rejects.toThrow("VERSION_NOT_FOUND");
    expect(live.copy).not.toHaveBeenCalled();
    expect(archive.download).not.toHaveBeenCalled();
  });
  it("preserves live content if snapshotting fails and rejects pending text recovery", async () => {
    const { session, live, files } = setup();
    live.copy.mockResolvedValueOnce({ error: new Error() });
    await expect(
      installRepositoryFile(session, { path, versionId }),
    ).rejects.toThrow("VERSION_COPY_FAILED");
    expect(live.upload).not.toHaveBeenCalled();
    files.set(original + journal, "pending");
    await expect(captureVersion(session, path)).rejects.toThrow(
      "RECOVERY_REQUIRED",
    );
  });
  it("rolls back a partial replacement including the earlier transcript", async () => {
    const { session, live, files } = setup();
    live.upload
      .mockImplementationOnce(async (key, value) => {
        files.set(key, value);
        return { error: null };
      })
      .mockResolvedValueOnce({ error: new Error() });
    await expect(
      installRepositoryFile(session, { path, versionId }),
    ).rejects.toThrow("INSTALL_FAILED");
    expect(files).toEqual(
      new Map([
        [original, "new"],
        [original + transcript, "new transcript"],
      ]),
    );
    expect(session.logAction).not.toHaveBeenCalled();
  });
  it("allows retry after an interrupted trash restore, without removing a colliding sidecar", async () => {
    const { session, live, files, service } = setup(deleted);
    files.clear();
    live.upload.mockImplementationOnce(async (key, value) => {
      files.set(key, value);
      files.set(original + markdown, "concurrent");
      return { error: null };
    });
    await expect(
      installRepositoryFile(session, { path, versionId }),
    ).rejects.toThrow("collision");
    expect(files).toEqual(new Map([[original + markdown, "concurrent"]]));
    expect(service.rpc).not.toHaveBeenCalled();
    files.clear();
    await installRepositoryFile(session, { path, versionId });
    expect(files.get(original + markdown)).toBe("corrected text");
  });
  it("reads uploads with the user's client and clears obsolete sidecars", async () => {
    const { session, files, uploads } = setup();
    await expect(
      installRepositoryFile(session, { path, uploadId: crypto.randomUUID() }),
    ).rejects.toThrow("UPLOAD_NOT_FOUND");
    await installRepositoryFile(session, { path, uploadId });
    expect(uploads.download).toHaveBeenCalledWith(
      "ws/repo/" + uploadId + "/" + path,
      undefined,
      expect.anything(),
    );
    expect(files).toEqual(new Map([[original, "uploaded"]]));
  });
  it("fails closed when no authorized writer is available", async () => {
    const session = new StorageSession({
      storage,
      supabaseStorage: { from: () => ({}) } as any,
    });
    await expect(captureVersion(session, path)).rejects.toThrow(
      "HISTORY_WRITER_REQUIRED",
    );
    await expect(publishChange(session, path)).rejects.toThrow(
      "HISTORY_WRITER_REQUIRED",
    );
  });
});
describe("history visibility", () => {
  it("checks the exact repository and editor role before creating the privileged client", async () => {
    const { history } = setup();
    await expect(
      listStorageHistory(storage, { ...history, authenticatedClaims: [] }),
    ).rejects.toThrow("NOT_AUTHORIZED");
    await expect(
      listStorageHistory(
        { ...storage, workspaceId: "foreign" },
        { ...history, ...auth },
      ),
    ).rejects.toThrow("NOT_AUTHORIZED");
    await expect(
      listStorageHistory(storage, { ...history, ...auth, path: "../other" }),
    ).rejects.toThrow("INVALID_FILE_PATH");
    expect(history.createServiceClient).not.toHaveBeenCalled();
  });
  it("reports the author for versions and the deleting person and agent for trash", async () => {
    const row = {
      ...deleted,
      path,
      size: 10,
      user_name: "Author",
      agent_name: null,
      removed_by_name: "Remover",
      removed_by_agent_name: "Bot",
    };
    const { history, versions } = setup([row]);
    const trash = await listStorageHistory(storage, { ...history, ...auth });
    expect(trash).toEqual([
      expect.objectContaining({
        userName: "Remover",
        id: row.entry_id,
        agentName: "Bot",
        path,
        expiresAtISO: new Date(
          Date.parse(deleted.trashed_at) + 30 * 86400000,
        ).toISOString(),
      }),
    ]);
    expect(versions.gt).toHaveBeenCalledWith("trashed_at", expect.any(String));
    expect(versions.eq).toHaveBeenCalledWith("is_trash_entry", true);
    expect(versions.is).toHaveBeenCalledWith("pending_source", null);
    const active = setup([
      {
        ...row,
        parts: null,
        created_at: "2026-01-01",
        trash_id: null,
        trashed_at: null,
      },
    ]);
    expect(
      await listStorageHistory(storage, { ...active.history, ...auth, path }),
    ).toEqual([
      expect.objectContaining({
        userName: "Author",
        agentName: null,
        current: true,
        expiresAtISO: null,
      }),
    ]);
    expect(active.versions.is).toHaveBeenCalledWith("trash_id", null);
  });
  it("uses the expiry RPC and deletes physical objects per bucket, surfacing maintenance failures", async () => {
    const remove = vi.fn().mockResolvedValue({ error: null });
    const supabase = {
      rpc: vi.fn().mockResolvedValue({
        data: [
          { bucket: "repository-versions", object_path: "one" },
          { bucket: "repository-uploads", object_path: "two" },
        ],
      }),
      storage: { from: vi.fn(() => ({ remove })) },
    };
    await cleanupStorageHistory({ supabase: supabase as any });
    expect(remove.mock.calls).toEqual([[["one"]], [["two"]]]);
    remove.mockResolvedValueOnce({ error: new Error() });
    await expect(
      cleanupStorageHistory({ supabase: supabase as any }),
    ).rejects.toThrow("CLEANUP_FAILED");
    supabase.rpc.mockResolvedValue({ error: new Error() });
    await expect(
      cleanupStorageHistory({ supabase: supabase as any }),
    ).rejects.toThrow("EXPIRY_FAILED");
  });
});
