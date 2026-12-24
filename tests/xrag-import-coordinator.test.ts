import { inspectXRAGTransfer } from "../packages/database/src/xrag/inspectXRAGTransfer.ts";
import { createReadStream } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { c } from "tar";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { query } from "./helpers/supabase.ts";
import { createResourceArchive } from "../packages/xrag/src/resourceArchive.ts";
import { createCollection } from "../packages/xrag/src/collection.ts";
import { inspectArchive } from "../packages/xrag/src/archive.ts";
import {
  nativeResourceId,
  importedResourceId,
} from "../packages/xrag/src/identity.ts";
import { serializeResource } from "../packages/database/src/xrag/resource.ts";
import { previewXRAGImport } from "../packages/database/src/xrag/previewXRAGImport.ts";
import { importXRAGTransfer } from "../packages/database/src/xrag/importXRAGTransfer.ts";
import { importBackend } from "./helpers/xragImport.ts";
import { recoverXRAGImport } from "../packages/database/src/xrag/recoverXRAGImport.ts";
const operations = vi.hoisted(() => ({ client: undefined as any }));
vi.mock("../packages/database/src/xrag/createImportStorageClient.ts", () => ({
  createImportStorageClient: () => operations.client,
}));
const roots: string[] = [];
const userId = "11111111-1111-4111-8111-111111111111";
const path = `${userId}/22222222-2222-4222-8222-222222222222/archive.tar`;
const repoId = nativeResourceId("documentRepository", "source-repo");
const transcriberId = nativeResourceId("transcriber", "source-transcriber");
const revision = "a".repeat(32);
beforeEach(() => vi.clearAllMocks());
afterEach(async () => {
  vi.unstubAllGlobals();
  await Promise.all(
    roots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});
async function fixture({
  single = false,
  distribution = false,
  onlyDistribution = false,
  existing = false,
  claims = "admin" as any,
} = {}) {
  const root = await mkdtemp(join(tmpdir(), "xrag-import-coordinator-test-"));
  roots.push(root);
  const repo = serializeResource(
    "documentRepository",
    {
      name: "Files",
      color: { type: "color-oklch-hue", oklchHue: 142 },
      icon: { type: "icon-lucide", iconName: "book" },
      description: "",
      type: "database-v2",
      transcriberIdentifier: "source-transcriber",
    },
    repoId,
    [
      {
        kind: "transcriber",
        identifier: "source-transcriber",
        id: transcriberId,
      },
    ],
  );
  const transcriber = serializeResource(
    "transcriber",
    { name: "Transcriber", version: "transcriber-v2" },
    transcriberId,
    [],
  );
  const repoFile = join(root, "repository.tar");
  await createResourceArchive(
    repo,
    (async function* () {
      yield {
        path: "file.txt",
        content: (async function* () {
          yield Buffer.from("file bytes");
        })(),
        contentType: "text/plain",
      };
    })(),
    repoFile,
  );
  const transcriberFile = join(root, "transcriber.tar");
  await createResourceArchive(
    transcriber,
    (async function* () {})(),
    transcriberFile,
  );
  const sources = onlyDistribution ? [] : [repoFile, transcriberFile];
  if (distribution || onlyDistribution) {
    const dir = join(root, "model");
    await mkdir(dir);
    await writeFile(
      join(dir, "xrag.json"),
      JSON.stringify({
        xrag_version: 1,
        xrag_type: "files",
        name: "fixture",
        targets: ["ollama"],
      }),
    );
    await writeFile(join(dir, "payload"), "platform bytes");
    const file = join(root, "platform.tar");
    await c({ cwd: dir, file }, ["xrag.json", "payload"]);
    sources.push(file);
  }
  const file = single ? sources[0]! : join(root, "collection.tar");
  if (!single) await createCollection(sources, file);
  const inspected = await inspectArchive(createReadStream(file));
  const bytes = await readFile(file);
  const backend = importBackend();
  backend.objects.set(`xrag-transfers/${path}`, bytes);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const params = new URL(url).searchParams;
      const bytes = backend.objects.get(
        `${params.get("bucket")}/${params.get("path")}`,
      );
      return bytes ? new Response(bytes) : new Response(null, { status: 404 });
    }),
  );
  const service = backend.client;
  const rpc = service.rpc.getMockImplementation()!;
  service.rpc.mockImplementation(async (name, args) =>
    name === "xrag_resource_revision"
      ? { data: existing ? revision : null, error: null }
      : rpc(name, args),
  );
  operations.client = service;
  const uploads = backend.upload;
  const options = {
    supabase: { rpc: (name: string, args: any) => rpc(name, args) },
    supabaseServiceRole: service,
    authenticated: { userId, claims },
  };
  const input = {
    source: { path, digest: inspected.id },
    target: { workspaceId: "workspace" },
    confirmedRevisions: existing
      ? { [repoId]: revision, [transcriberId]: revision }
      : {},
  };
  return { input, options, service, uploads, repo, transcriber, backend };
}
it("rechecks the destination before preparing an import with stale workspace claims", async () => {
  const f = await fixture({
    claims: [{ organization_id: "workspace", role: "workspace-admin" }],
  });
  f.backend.roles.mockReturnValue([
    { organization_id: "other", role: "workspace-admin" },
  ]);
  await expect(importXRAGTransfer(f.input, f.options as any)).rejects.toThrow(
    "NOT_AUTHORIZED",
  );
  expect(f.backend.jobs.size).toBe(0);
  expect(f.backend.upload).not.toHaveBeenCalled();
});

it("rolls back a prepared import if the owner loses target access before commit", async () => {
  const f = await fixture({
    claims: [{ organization_id: "workspace", role: "workspace-admin" }],
  });
  f.backend.roles
    .mockReturnValueOnce([
      { organization_id: "workspace", role: "workspace-admin" },
    ])
    .mockReturnValue([
      { organization_id: "workspace", role: "editor" },
      { organization_id: "other", role: "workspace-admin" },
    ]);
  await expect(importXRAGTransfer(f.input, f.options as any)).rejects.toThrow(
    "NOT_AUTHORIZED",
  );
  expect([...f.backend.jobs.values()]).toMatchObject([
    { state: "rolled_back" },
  ]);
  expect(f.service.rpc).not.toHaveBeenCalledWith(
    "commit_xrag_import",
    expect.anything(),
  );
});

it("does not commit an administrator plan after a downgrade to workspace administrator", async () => {
  const f = await fixture({ distribution: true });
  f.backend.roles
    .mockReturnValueOnce([{ organization_id: null, role: "admin" }])
    .mockReturnValue([
      { organization_id: "workspace", role: "workspace-admin" },
    ]);
  await expect(importXRAGTransfer(f.input, f.options as any)).rejects.toThrow(
    "NOT_AUTHORIZED",
  );
  expect([...f.backend.jobs.values()]).toMatchObject([
    { state: "rolled_back" },
  ]);
});

it("reports an authorization loss at the SQL commit and rolls back the import", async () => {
  const f = await fixture();
  const rpc = f.service.rpc.getMockImplementation()!;
  f.service.rpc.mockImplementation(async (name, args) =>
    name === "commit_xrag_import"
      ? { data: null, error: new Error("NOT_AUTHORIZED") }
      : rpc(name, args),
  );
  await expect(importXRAGTransfer(f.input, f.options as any)).rejects.toThrow(
    "NOT_AUTHORIZED",
  );
  expect([...f.backend.jobs.values()]).toMatchObject([
    { state: "rolled_back" },
  ]);
});

it("previews conflicts and imports separately identified resources with preserved links", async () => {
  const f = await fixture({ existing: true });
  const preview = await previewXRAGImport(f.input, f.options as any);
  expect(preview.digest).toBe(f.input.source.digest);
  expect(preview.entries.map((entry) => entry.revision)).toEqual([
    revision,
    revision,
  ]);
  const result = await importXRAGTransfer(f.input, f.options as any);
  const repoLocal = importedResourceId(
    "workspace",
    "documentRepository",
    repoId,
  );
  const transcriberLocal = importedResourceId(
    "workspace",
    "transcriber",
    transcriberId,
  );
  expect(result.imported).toEqual(
    expect.arrayContaining([
      { kind: "documentRepository", originId: repoId, localId: repoLocal },
      {
        kind: "transcriber",
        originId: transcriberId,
        localId: transcriberLocal,
      },
    ]),
  );
  const call = f.service.rpc.mock.calls.find(
    ([name]) => name === "reserve_xrag_import",
  ) as any;
  expect(
    call[1].p_plan.entries.find(
      (entry: any) => entry.kind === "documentRepository",
    ).config.transcriberIdentifier,
  ).toBe(transcriberLocal);
  expect(result.documentFileCount).toBe(1);
  expect(
    f.backend.objects
      .get(`database_files/workspace/${repoLocal}/file.txt`)
      ?.toString(),
  ).toBe("file bytes");
});
it("keeps a confirmed selection reserved while fetching files past the selection deadline", async () => {
  const f = await fixture({ distribution: true });
  await inspectXRAGTransfer({ source: f.input.source }, f.options as any);
  const fetchFile = vi.mocked(fetch).getMockImplementation()!;
  let checked = false;
  vi.mocked(fetch).mockImplementation(async (...args) => {
    if (
      new URL(String(args[0])).searchParams.get("bucket") === "xrag-prepared"
    ) {
      const [inventory] = f.backend.prepared.values();
      inventory.created_at = new Date(Date.now() - 3600_001).toISOString();
      const [job] = f.backend.jobs.values();
      expect(job).toMatchObject({
        state: "preparing",
        plan: { source: { path }, files: [] },
      });
      checked = true;
    }
    return fetchFile(...args);
  });
  await expect(
    importXRAGTransfer(f.input, f.options as any),
  ).resolves.toMatchObject({ documentFileCount: 1 });
  expect(checked).toBe(true);
});

it("imports new resources without replacement confirmation", async () => {
  const f = await fixture({
    claims: [{ organization_id: "workspace", role: "workspace-admin" }],
  });
  const preview = await previewXRAGImport(f.input, f.options as any);
  expect(preview.entries.every((entry) => entry.revision === null)).toBe(true);
  await importXRAGTransfer(f.input, f.options as any);
  expect(
    f.uploads.mock.calls.filter(([bucket]) => bucket === "database_files"),
  ).toHaveLength(1);
  expect(
    [...f.backend.objects.keys()].every((key) =>
      key.startsWith("database_files/"),
    ),
  ).toBe(true);
  expect(f.backend.prepared.size).toBe(0);
});
it("rejects a mixed package in full for workspace administrators", async () => {
  const f = await fixture({
    distribution: true,
    claims: [{ organization_id: "workspace", role: "workspace-admin" }],
  });
  await expect(importXRAGTransfer(f.input, f.options as any)).rejects.toThrow(
    "NOT_AUTHORIZED",
  );
  expect(f.service.rpc).not.toHaveBeenCalled();
  expect(
    f.uploads.mock.calls.filter(([bucket]) => bucket !== "xrag-prepared"),
  ).toHaveLength(0);
  expect(
    f.uploads.mock.calls.filter(([bucket]) => bucket !== "xrag-prepared"),
  ).toHaveLength(0);
});
it("publishes distribution contents only after all resource checks pass", async () => {
  const f = await fixture({ distribution: true });
  const preview = await previewXRAGImport(f.input, f.options as any);
  expect(preview.entries.map((entry) => entry.kind)).toContain("files");
  const result = await importXRAGTransfer(f.input, f.options as any);
  expect(result.publications).toEqual(["publication-id"]);
  const [job] = f.backend.jobs.values();
  expect(job.plan.artifacts[0].path).toMatch(/^imported\/xrag-prepared\//);
  expect(
    f.backend.copy.mock.calls.some(
      ([, , , destination]) => destination === "box-action-files",
    ),
  ).toBe(false);
});
it("creates a new workspace even for a distribution-only import", async () => {
  const f = await fixture({ onlyDistribution: true });
  const notifyDatabaseChange = vi.fn();
  await importXRAGTransfer(
    {
      ...f.input,
      target: {
        workspaceId: "new-workspace",
        newWorkspaceName: "New workspace",
      },
    },
    { ...f.options, notifyDatabaseChange } as any,
  );
  expect(notifyDatabaseChange).toHaveBeenCalledExactlyOnceWith();
  expect(f.service.rpc).toHaveBeenCalledWith(
    "reserve_xrag_import",
    expect.objectContaining({
      p_plan: expect.objectContaining({
        target: {
          workspaceId: "new-workspace",
          newWorkspaceName: "New workspace",
        },
        entries: [],
      }),
    }),
  );
});
it("imports distribution-only packages into existing workspaces without resource writes", async () => {
  const f = await fixture({ onlyDistribution: true });
  const notifyDatabaseChange = vi.fn();
  await importXRAGTransfer(f.input, {
    ...f.options,
    notifyDatabaseChange,
  } as any);
  expect(notifyDatabaseChange).not.toHaveBeenCalled();
  expect(f.service.rpc).toHaveBeenCalledWith(
    "commit_xrag_import",
    expect.anything(),
  );
});
it("does not copy files or publish anything when replacement confirmation is missing", async () => {
  const f = await fixture({ existing: true, distribution: true });
  await expect(
    importXRAGTransfer(
      { ...f.input, confirmedRevisions: {} },
      f.options as any,
    ),
  ).rejects.toThrow("XRAG_IMPORT_CONFLICT");
  expect(
    f.uploads.mock.calls.filter(([bucket]) => bucket !== "xrag-prepared"),
  ).toHaveLength(0);
  expect(
    [...f.backend.jobs.values()].some((j) => j.state === "committed"),
  ).toBe(false);
});

it("inspects contents before choosing a workspace and imports only checked objects", async () => {
  const f = await fixture({
    claims: [{ organization_id: "workspace", role: "workspace-admin" }],
  });
  const contents = await inspectXRAGTransfer(
    { source: f.input.source },
    f.options as any,
  );
  expect(contents.entries.map((entry) => entry.name).sort()).toEqual([
    "Files",
    "Transcriber",
  ]);
  expect(
    contents.entries.find((entry) => entry.kind === "documentRepository"),
  ).toMatchObject({
    color: { type: "color-oklch-hue", oklchHue: 142 },
    icon: { type: "icon-lucide", iconName: "book" },
  });
  expect(contents.entries.every((entry) => entry.needsWorkspace)).toBe(true);
  expect(JSON.stringify(contents)).not.toContain("config");
  const selectedEntries = [
    contents.entries.find((entry) => entry.kind === "transcriber")!.archiveId,
  ];
  const preview = await previewXRAGImport(
    { ...f.input, selectedEntries },
    f.options as any,
  );
  expect(preview.entries).toHaveLength(1);
  const result = await importXRAGTransfer(
    { ...f.input, selectedEntries },
    f.options as any,
  );
  expect(result.imported).toHaveLength(1);
  expect(result.imported[0]!.kind).toBe("transcriber");
  expect(
    f.uploads.mock.calls.filter(([bucket]) => bucket !== "xrag-prepared"),
  ).toHaveLength(0);
});
it("requires a workspace only for selected resources, and does not create one for platform-only imports", async () => {
  const f = await fixture({ distribution: true });
  const contents = await inspectXRAGTransfer(
    { source: f.input.source },
    f.options as any,
  );
  const selectedEntries = [
    contents.entries.find((entry) => entry.kind === "files")!.archiveId,
  ];
  await expect(
    previewXRAGImport({ ...f.input, target: undefined }, f.options as any),
  ).rejects.toThrow("XRAG_WORKSPACE_REQUIRED");
  const input = { ...f.input, target: undefined, selectedEntries };
  const preview = await previewXRAGImport(input, f.options as any);
  expect(preview.entries.map((entry) => entry.kind)).toEqual(["files"]);
  const result = await importXRAGTransfer(input, f.options as any);
  expect(result.workspaceId).toBeNull();
  expect(result.publications).toEqual(["publication-id"]);
  expect(result.imported).toEqual([]);
  expect(f.service.rpc).toHaveBeenCalledWith(
    "commit_xrag_import",
    expect.anything(),
  );
});
it("rejects unknown, duplicate and empty selections without writes", async () => {
  const f = await fixture();
  const contents = await inspectXRAGTransfer(
    { source: f.input.source },
    f.options as any,
  );
  for (const selectedEntries of [
    [],
    ["f".repeat(64)],
    [contents.entries[0]!.archiveId, contents.entries[0]!.archiveId],
  ]) {
    await expect(
      importXRAGTransfer({ ...f.input, selectedEntries }, f.options as any),
    ).rejects.toThrow();
  }
  expect(
    f.service.rpc.mock.calls.every(
      ([name]) => name === "removable_xrag_objects",
    ),
  ).toBe(true);
  expect(
    f.uploads.mock.calls.filter(([bucket]) => bucket !== "xrag-prepared"),
  ).toHaveLength(0);
});
it("still rejects forbidden package contents when those entries were deselected", async () => {
  const f = await fixture({ distribution: true });
  const contents = await inspectXRAGTransfer(
    { source: f.input.source },
    f.options as any,
  );
  const selectedEntries = contents.entries
    .filter((entry) => entry.needsWorkspace)
    .map((entry) => entry.archiveId);
  f.options.authenticated.claims = [
    { organization_id: "workspace", role: "workspace-admin" },
  ];
  await expect(
    inspectXRAGTransfer({ source: f.input.source }, f.options as any),
  ).rejects.toThrow("NOT_AUTHORIZED");
  await expect(
    importXRAGTransfer({ ...f.input, selectedEntries }, f.options as any),
  ).rejects.toThrow("NOT_AUTHORIZED");
  expect(
    [...f.backend.jobs.values()].some((j) => j.state === "committed"),
  ).toBe(false);
  expect(
    f.uploads.mock.calls.filter(([bucket]) => bucket !== "xrag-prepared"),
  ).toHaveLength(0);
});

it("restores overwritten files and sidecars and removes new files when metadata commit fails", async () => {
  const f = await fixture({ existing: true, distribution: true });
  const prefix = `database_files/workspace/${importedResourceId("workspace", "documentRepository", repoId)}/file.txt`;
  f.backend.objects.set(prefix, Buffer.from("previous bytes"));
  f.backend.objects.set(
    `${prefix}.__xrag_content.mdc`,
    Buffer.from("previous text"),
  );
  f.backend.objects.set(
    prefix.replace("file.txt", "unrelated.txt"),
    Buffer.from("keep"),
  );
  f.backend.failCommit("before");
  await expect(importXRAGTransfer(f.input, f.options as any)).rejects.toThrow(
    "XRAG_IMPORT_COMMIT_UNCERTAIN",
  );
  expect(f.backend.objects.get(prefix)?.toString()).toBe("previous bytes");
  expect(
    f.backend.objects.get(`${prefix}.__xrag_content.mdc`)?.toString(),
  ).toBe("previous text");
  expect([...f.backend.objects.values()].map((b) => b.toString())).toEqual(
    expect.arrayContaining(["keep", "previous bytes", "previous text"]),
  );
  expect(
    [...f.backend.objects.keys()].filter(
      (key) => !key.startsWith("xrag-prepared/"),
    ),
  ).toHaveLength(3);
  expect([...f.backend.jobs.values()][0].state).toBe("rolled_back");
});
it("does not undo a successful commit when its response is lost", async () => {
  const f = await fixture();
  f.backend.failCommit("after");
  await expect(
    importXRAGTransfer(f.input, f.options as any),
  ).resolves.toMatchObject({ documentFileCount: 1 });
  const job = [...f.backend.jobs.values()][0];
  expect(job.state).toBe("committed");
  expect(f.backend.prepared.size).toBe(0);
  expect(f.backend.objects.size).toBe(1);
  await recoverXRAGImport(job.id, { supabase: f.service as any });
  expect(f.backend.objects.size).toBe(1);
});
it("does not touch target files when staging or backup fails", async () => {
  for (const phase of ["upload", "backup"] as const) {
    const f = await fixture();
    const prefix = `database_files/workspace/${importedResourceId("workspace", "documentRepository", repoId)}/file.txt`;
    f.backend.objects.set(prefix, Buffer.from("original"));
    if (phase === "upload")
      f.backend.upload.mockResolvedValueOnce({
        data: {},
        error: new Error("upload failed"),
      });
    else
      f.backend.copy.mockResolvedValueOnce({
        error: new Error("backup failed"),
      });
    await expect(
      importXRAGTransfer(f.input, f.options as any),
    ).rejects.toThrow();
    expect(f.backend.objects.get(prefix)?.toString()).toBe("original");
    expect(f.backend.remove).not.toHaveBeenCalledWith(
      "database_files",
      expect.anything(),
    );
    expect(
      [...f.backend.objects.keys()].filter((key) =>
        key.startsWith("database_files/"),
      ),
    ).toHaveLength(1);
  }
});
it("retains undo copies after failed recovery and resumes it after a restart", async () => {
  const f = await fixture();
  const prefix = `database_files/workspace/${importedResourceId("workspace", "documentRepository", repoId)}/file.txt`;
  f.backend.objects.set(prefix, Buffer.from("original"));
  const copy = f.backend.copy.getMockImplementation()!;
  f.backend.failCommit("before");
  let fail = true;
  f.backend.copy.mockImplementation(async (bucket, from, to, destination) => {
    if (fail && bucket === "repository-versions")
      return { error: new Error("Storage offline") };
    return copy(bucket, from, to, destination);
  });
  await expect(importXRAGTransfer(f.input, f.options as any)).rejects.toThrow(
    "XRAG_IMPORT_RECOVERY_FAILED",
  );
  const job = [...f.backend.jobs.values()][0];
  expect(job.state).toBe("rolling_back");
  expect(
    f.backend.objects
      .get(`repository-versions/${job.plan.processing[0].versionId}/file`)
      ?.toString(),
  ).toBe("original");
  fail = false;
  await recoverXRAGImport(job.id, { supabase: f.service as any });
  expect(f.backend.objects.get(prefix)?.toString()).toBe("original");
  expect(
    [...f.backend.objects.keys()].filter(
      (key) => !key.startsWith("xrag-prepared/"),
    ),
  ).toHaveLength(1);
  expect(job.state).toBe("rolled_back");
});
it("keeps an overwritten original and its sidecars in one private version after commit", async () => {
  const f = await fixture();
  const prefix = `database_files/workspace/${importedResourceId("workspace", "documentRepository", repoId)}/file.txt`;
  f.backend.objects.set(prefix, Buffer.from("original"));
  f.backend.objects.set(`${prefix}.__xrag_content.mdc`, Buffer.from("stale"));
  f.backend.objects.set(
    `${prefix}.__xrag_transcript.json`,
    Buffer.from("transcript"),
  );
  f.backend.failCommit("after");
  await importXRAGTransfer(f.input, {
    ...f.options,
    agentId: "planner",
  } as any);
  const [job] = f.backend.jobs.values();
  expect(job.plan.agentId).toBe("planner");
  const backup = `repository-versions/${job.plan.processing[0].versionId}/file`;
  expect(f.backend.objects.get(backup)?.toString()).toBe("original");
  expect(
    f.backend.objects.get(backup + ".__xrag_content.mdc")?.toString(),
  ).toBe("stale");
  expect(
    f.backend.objects.get(backup + ".__xrag_transcript.json")?.toString(),
  ).toBe("transcript");
  expect(f.backend.copy).toHaveBeenCalledTimes(3);
  expect(f.backend.objects.get(prefix)?.toString()).toBe("file bytes");
  expect(f.backend.objects.has(`${prefix}.__xrag_content.mdc`)).toBe(false);
  expect(f.backend.objects.has(`${prefix}.__xrag_transcript.json`)).toBe(false);
});
it("uses transient staging for stale sidecars without an old original", async () => {
  const f = await fixture();
  const prefix = `database_files/workspace/${importedResourceId("workspace", "documentRepository", repoId)}/file.txt`;
  f.backend.objects.set(prefix + ".__xrag_content.mdc", Buffer.from("orphan"));
  await importXRAGTransfer(f.input, f.options as any);
  expect(f.backend.copy).toHaveBeenCalledWith(
    "database_files",
    expect.any(String),
    expect.any(String),
    "xrag-import-staging",
  );
  expect([...f.backend.objects.keys()]).toEqual([prefix]);
});

it("prepares a single repository once, deletes its archive and installs directly from extracted files", async () => {
  const f = await fixture({ single: true });
  await inspectXRAGTransfer({ source: f.input.source }, f.options as any);
  expect(f.backend.objects.has(`xrag-transfers/${path}`)).toBe(false);
  expect([...f.backend.objects.keys()]).toHaveLength(1);
  expect([...f.backend.objects.keys()][0]).toMatch(
    /^xrag-prepared\/.*\/files\/0$/,
  );
  const fetches = vi.mocked(fetch).mock.calls.length;
  await previewXRAGImport(f.input, f.options as any);
  expect(vi.mocked(fetch).mock.calls.length).toBe(fetches);
  await importXRAGTransfer(f.input, f.options as any);
  expect(vi.mocked(fetch).mock.calls.length).toBe(fetches);
  expect([...f.backend.objects.keys()]).toHaveLength(1);
  expect([...f.backend.objects.keys()][0]).toMatch(/^database_files\//);
  expect(f.backend.prepared.size).toBe(0);
  expect(
    f.backend.upload.mock.calls.some(
      ([bucket]) => bucket === "xrag-import-staging",
    ),
  ).toBe(false);
});
it("keeps only selected distribution artifacts and consumes unselected contents", async () => {
  const f = await fixture({ distribution: true });
  const contents = await inspectXRAGTransfer(
    { source: f.input.source },
    f.options as any,
  );
  expect(f.backend.objects.has(`xrag-transfers/${path}`)).toBe(false);
  expect([...f.backend.objects.keys()]).toHaveLength(3);
  const selectedEntries = contents.entries
    .filter((entry) => entry.kind === "files")
    .map((entry) => entry.archiveId);
  await importXRAGTransfer({ ...f.input, selectedEntries }, f.options as any);
  expect([...f.backend.objects.keys()]).toHaveLength(1);
  expect([...f.backend.objects.keys()][0]).toMatch(/^xrag-prepared\//);
  expect(f.backend.prepared.size).toBe(0);
});
it("adopts a single original without copying or downloading it again on retry", async () => {
  const f = await fixture({ single: true, onlyDistribution: true });
  await inspectXRAGTransfer({ source: f.input.source }, f.options as any);
  expect([...f.backend.objects.keys()]).toEqual([`xrag-transfers/${path}`]);
  await importXRAGTransfer(f.input, f.options as any);
  expect([...f.backend.objects.keys()]).toHaveLength(1);
  expect([...f.backend.objects.keys()]).toEqual([`xrag-transfers/${path}`]);
  expect(f.backend.copy).not.toHaveBeenCalled();
  expect(f.backend.upload).not.toHaveBeenCalled();
  const reads = vi.mocked(fetch).mock.calls.length;
  await expect(importXRAGTransfer(f.input, f.options as any)).rejects.toThrow(
    "XRAG_IMPORT_ALREADY_STARTED",
  );
  expect(vi.mocked(fetch).mock.calls.length).toBe(reads);
  expect(f.backend.jobs.size).toBe(1);
});
it("retries failed post-commit cleanup without undoing the installed resources", async () => {
  const f = await fixture({ single: true });
  await inspectXRAGTransfer({ source: f.input.source }, f.options as any);
  const remove = f.backend.remove.getMockImplementation()!;
  f.backend.remove.mockImplementation(async (bucket, paths) =>
    bucket === "xrag-prepared"
      ? { error: new Error("offline") }
      : remove(bucket, paths),
  );
  await expect(
    importXRAGTransfer(f.input, f.options as any),
  ).resolves.toMatchObject({ documentFileCount: 1 });
  const job = [...f.backend.jobs.values()][0];
  expect(job.state).toBe("committed");
  expect(f.backend.prepared.size).toBe(1);
  f.backend.remove.mockImplementation(remove);
  await recoverXRAGImport(job.id, { supabase: f.service as any });
  expect(f.backend.prepared.size).toBe(0);
  expect([...f.backend.objects.keys()]).toHaveLength(1);
});
it("keeps a valid selection after a stale digest or invalid preview selection", async () => {
  const f = await fixture();
  const inspected = await inspectXRAGTransfer(
    { source: f.input.source },
    f.options as any,
  );
  await expect(
    inspectXRAGTransfer(
      { source: { ...f.input.source, digest: "f".repeat(64) } },
      f.options as any,
    ),
  ).rejects.toThrow("XRAG_CHECKSUM_MISMATCH");
  await expect(
    previewXRAGImport(
      { ...f.input, selectedEntries: ["f".repeat(64)] },
      f.options as any,
    ),
  ).rejects.toThrow();
  expect(
    await inspectXRAGTransfer({ source: f.input.source }, f.options as any),
  ).toEqual(inspected);
});
it("reuses a published inventory after retrying failed source cleanup", async () => {
  const f = await fixture();
  f.backend.remove.mockResolvedValueOnce({ error: new Error("offline") });
  await expect(
    inspectXRAGTransfer({ source: f.input.source }, f.options as any),
  ).rejects.toThrow("XRAG_TRANSFER_DELETE_FAILED");
  expect(f.backend.prepared.size).toBe(1);
  await inspectXRAGTransfer({ source: f.input.source }, f.options as any);
  expect(f.backend.objects.has(`xrag-transfers/${path}`)).toBe(false);
});
it.each([new Error("connection lost"), null])(
  "preserves files when the verification read cannot see the published inventory (%s)",
  async (error) => {
    const f = await fixture();
    const from = f.service.from.getMockImplementation()!;
    let reads = 0;
    f.service.from.mockImplementation((table: string) => {
      if (table === "xrag_prepared_uploads" && ++reads === 3)
        return query({ data: null, error });
      return from(table);
    });
    await expect(
      inspectXRAGTransfer({ source: f.input.source }, f.options as any),
    ).rejects.toThrow("XRAG_PREPARATION_UNCERTAIN");
    expect(f.backend.prepared.size).toBe(1);
    expect(
      [...f.backend.objects.keys()].some((key) =>
        key.startsWith("xrag-prepared/"),
      ),
    ).toBe(true);
    await expect(
      inspectXRAGTransfer({ source: f.input.source }, f.options as any),
    ).resolves.toHaveProperty("digest");
  },
);
it("does not publish a truncated prepared child", async () => {
  const f = await fixture();
  const upload = f.backend.upload.getMockImplementation()!;
  f.backend.upload.mockImplementation(async (bucket, path, body) => {
    const result = await upload(bucket, path, body);
    f.backend.objects.set(`${bucket}/${path}`, Buffer.alloc(0));
    return result;
  });
  await expect(
    inspectXRAGTransfer({ source: f.input.source }, f.options as any),
  ).rejects.toThrow("XRAG_PREPARATION_FAILED");
  expect(f.backend.prepared.size).toBe(0);
  expect([...f.backend.objects.keys()]).toEqual([`xrag-transfers/${path}`]);
});

it("expires selections after one hour even before the cleanup sweep runs", async () => {
  const f = await fixture();
  await inspectXRAGTransfer({ source: f.input.source }, f.options as any);
  for (const entry of f.backend.prepared.values())
    entry.created_at = new Date(Date.now() - 3600_001).toISOString();
  await expect(importXRAGTransfer(f.input, f.options as any)).rejects.toThrow(
    "XRAG_TRANSFER_EXPIRED",
  );
  expect(f.backend.prepared.size).toBe(1); // The scheduler owns expiration cleanup.
});

it("preserves prepared contents when a concurrent request already reserved the upload", async () => {
  const f = await fixture({ single: true, onlyDistribution: true });
  await inspectXRAGTransfer({ source: f.input.source }, f.options as any);
  const rpc = f.service.rpc.getMockImplementation()!;
  f.service.rpc.mockImplementation((name, args) =>
    name === "reserve_xrag_import"
      ? Promise.resolve({
          data: null,
          error: { code: "23505", message: "xrag_import_once_per_upload" },
        })
      : rpc(name, args),
  );
  await expect(importXRAGTransfer(f.input, f.options as any)).rejects.toThrow(
    "XRAG_IMPORT_ALREADY_STARTED",
  );
  expect(f.backend.prepared.size).toBe(1);
  expect(f.backend.objects.has(`xrag-transfers/${path}`)).toBe(true);
});
