import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { query } from "./helpers/supabase.ts";
import { importBackend } from "./helpers/xragImport.ts";
import { createCollection } from "../packages/xrag/src/collection.ts";
import {
  importedDatabaseId,
  importedResourceId,
} from "../packages/xrag/src/identity.ts";
import { createResourceArchive } from "../packages/xrag/src/resourceArchive.ts";
import { getResourceExport } from "../packages/database/src/xrag/getResourceExport.ts";
import { exportResource } from "../packages/database/src/xrag/exportResource.ts";
import { serializeResource } from "../packages/database/src/xrag/resource.ts";
import { previewXRAGImport } from "../packages/database/src/xrag/previewXRAGImport.ts";
import { importXRAGTransfer } from "../packages/database/src/xrag/importXRAGTransfer.ts";
import { prepareResourceImport } from "../packages/database/src/xrag/prepareResourceImport.ts";
import { stageDatabaseImport } from "../packages/database/src/xrag/stageDatabaseImport.ts";
import {
  databaseManifest,
  maxTableBytes,
  parseTables,
  serializeTables,
  snapshotTables,
  validateSnapshot,
} from "../packages/database/src/xrag/_databaseSnapshot.ts";
import type { XRAGOptions } from "../packages/database/src/xrag/authentication.ts";
vi.mock("../packages/database/src/xrag/createImportStorageClient.ts", () => ({
  createImportStorageClient: () => ({ storage: {} }),
}));
const roots: string[] = [];
afterEach(async () => {
  vi.unstubAllGlobals();
  for (const path of roots.splice(0))
    await rm(path, { recursive: true, force: true });
});

const uuid = () => crypto.randomUUID();
const userId = uuid(),
  databaseId = uuid(),
  tableId = uuid(),
  original = uuid(),
  second = uuid(),
  rowId = uuid(),
  secondRow = uuid(),
  text = uuid(),
  fileId = uuid(),
  link = uuid(),
  attachmentId = uuid();
const db = {
  id: databaseId,
  organization_id: "films",
  name: "Film diary",
  description: "A database",
  color: null,
  icon: null,
};
const path = [databaseId, tableId, fileId, attachmentId].join("/");
const content = Buffer.from("Review");
const attachment = {
  name: "Kritik.txt",
  size: content.length,
  type: "text/plain",
  path,
};
const snapshot = () => ({
  ...db,
  workspaceId: "films",
  color: undefined,
  icon: undefined,
  tables: [
    {
      name: "Films",
      id: tableId,
      originId: original,
      columns: [
        { id: text, name: "Title", type: "text" },
        { id: fileId, name: "Review", type: "attachment" },
      ],
      rows: [
        {
          id: rowId,
          originId: rowId,
          values: { [text]: "Arrival", [fileId]: [{ ...attachment }] },
          lock: { token: "private" },
        },
      ],
    },
    {
      name: "Screenings",
      id: second,
      originId: second,
      columns: [
        { id: link, name: "Film", type: "link", targetTableId: tableId },
      ],
      rows: [{ id: secondRow, originId: secondRow, values: { [link]: rowId } }],
    },
  ],
});
const bot = {
  id: "agent",
  organization_id: "films",
  name: "Critic",
  description: "",
  config: {
    version: "agent-config-version-4",
    additionalFunctions: {},
    color: { type: "color-oklch-hue", oklchHue: 120 },
    icon: { type: "icon-lucide", iconName: "bot" },
    documentation: "",
    recommendedMessages: [],
    modelIdentifier: "model",
    modelThinking: "optional-on",
    roles: [
      {
        id: "role",
        prompt: "",
        documentRepositoryMounts: [],
        databaseMounts: [
          { id: uuid(), databaseId, tableId, permission: "confirm-write" },
        ],
      },
    ],
  },
};
const automation = () =>
  serializeResource(
    "automation",
    {
      name: "Watch",
      agentId: "agent",
      enabled: true,
      message: "Check",
      trigger: {
        type: "database",
        databaseId,
        tableId: original,
        events: ["created", "updated", "deleted"],
      },
    },
    "watch",
    [
      { kind: "agent", id: "critic", identifier: "agent" },
      { kind: "database", id: "films", identifier: databaseId },
    ],
  );
function exporter({ ownRowsOnly = false, editorsReadOnly = false } = {}) {
  const data = snapshot();
  Object.assign(data.tables[0]!, { ownRowsOnly, editorsReadOnly });
  const cell = query({
    data: {
      id: rowId,
      values: { [fileId]: [attachment] },
      owner_id: userId,
      database_tables: { database_id: databaseId, own_rows_only: ownRowsOnly },
    },
  });
  cell.contains = vi.fn(() => cell);
  const read = vi.fn().mockResolvedValue({ data: new Blob([content]) });
  const rpc = vi.fn().mockResolvedValue({ data });
  const auth = { userId, claims: "admin" };
  const client = {
    rpc,
    from: (table: string) => {
      if (table === "database_tables")
        return query({ data: [{ id: tableId, xrag_origin_id: original }] });
      if (table === "chatbots") return query({ data: bot });
      if (table === "visible_database_rows") return cell;
      if (table === "visible_workspace_databases")
        return query({ data: { ...db, revision: uuid() } });
      if (table === "workspace_databases") return query({ data: [db] });
      throw new Error(table);
    },
  };
  const service = {
    storage: { from: () => ({ download: read }) },
    from: (table: string) => {
      if (table === "database_attachments")
        return query({ data: { metadata: attachment } });
      const q = query({ data: null });
      q.single = () =>
        query({
          data: {
            workspace_id: "films",
            origin_id: q.eq.mock.calls[0][1] === "agent" ? "critic" : "films",
          },
        });
      return q;
    },
  };
  return {
    options: {
      supabase: client,
      supabaseServiceRole: service,
      authenticated: auth,
    } as unknown as XRAGOptions,
    data,
    read,
    rpc,
    cell,
  };
}
function destination() {
  const backend = importBackend();
  const { client } = backend;
  const options = {
    supabase: { from: () => query({ data: [] }), rpc: client.rpc },
    supabaseServiceRole: client,
    authenticated: { userId, claims: "admin" },
  } as unknown as XRAGOptions;
  return { backend, options };
}

function policies(filmId: string) {
  return {
    userRead: { mode: "none" },
    editorRead: {
      mode: "filter",
      filters: [
        { columnId: "$owner", operator: "isCurrentUser" },
        { columnId: link, operator: "equals", value: filmId, join: "or" },
      ],
    },
    editorWrite: {
      mode: "filter",
      filters: [{ columnId: link, operator: "notEquals", value: filmId }],
    },
  };
}

it.each([
  { collection: false, ownRowsOnly: false, editorsReadOnly: false },
  { collection: false, ownRowsOnly: true, editorsReadOnly: false },
  { collection: true, ownRowsOnly: true, editorsReadOnly: false },
  { collection: false, ownRowsOnly: false, editorsReadOnly: true },
  { collection: true, ownRowsOnly: true, editorsReadOnly: true },
  {
    collection: true,
    ownRowsOnly: true,
    editorsReadOnly: true,
    withRules: true,
  },
])(
  "round-trips an XRAG database through the real archive, preview and import coordinator (%j)",
  async ({ collection, ownRowsOnly, editorsReadOnly, withRules }) => {
    const root = await mkdtemp(join(tmpdir(), "xrag-database-"));
    roots.push(root);
    const source = exporter({ ownRowsOnly, editorsReadOnly });
    const dateColumnId = uuid();
    const boardId = uuid();
    const extraCard = uuid();
    const status = {
      id: uuid(),
      name: "Status",
      type: "select",
      options: [rowId, "Released"],
    };
    const statusBoard = {
      id: uuid(),
      name: "By status",
      kind: "kanban",
      groupColumnId: status.id,
    };
    const duration = { id: uuid(), type: "duration", name: "Running time" };
    const predecessor = {
      id: uuid(),
      type: "link",
      name: "Predecessor",
      targetTableId: tableId,
    };
    const views = [
      {
        id: uuid(),
        name: "Premieres",
        kind: "calendar",
        dateColumnId,
        titleColumnId: text,
      },
      {
        id: boardId,
        name: "Production",
        kind: "kanban",
        groupColumnId: predecessor.id,
      },
      statusBoard,
      {
        id: uuid(),
        name: "Schedule",
        kind: "gantt",
        startColumnId: dateColumnId,
        endColumnId: duration.id,
        predecessorColumnId: predecessor.id,
      },
    ];
    source.data.tables[0]!.columns.push({
      id: dateColumnId,
      type: "date",
      name: "Premiere",
    });
    const first = source.data.tables[0]!;
    first.columns.push(duration, predecessor, status);
    Object.assign(first, {
      views,
      rows: [
        ...first.rows,
        {
          id: extraCard,
          originId: extraCard,
          values: { [text]: "Dune", [predecessor.id]: rowId },
        },
      ],
      kanbanOrders: { [boardId]: [extraCard, rowId] },
      kanbanColumnOrders: {
        [boardId]: [extraCard, null, rowId],
        [statusBoard.id]: [null, "Released", rowId],
      },
    });
    const screeningsBoard = {
      id: uuid(),
      name: "By film",
      kind: "kanban",
      groupColumnId: link,
    };
    if (withRules)
      Object.assign(source.data.tables[1]!, {
        rowAccess: policies(rowId),
        views: [screeningsBoard],
        kanbanColumnOrders: { [screeningsBoard.id]: [rowId, extraCard, null] },
      });
    Object.assign(source.data.tables[0]!.rows[0]!, {
      owner: { userId, name: "Original user" },
      owner_id: userId,
      owner_name: "Original user",
    });
    const { resource, files } = await getResourceExport(
      "database",
      databaseId,
      source.options,
    );
    expect(resource.data).toEqual({
      name: db.name,
      description: db.description,
      tableIds: [original, second],
    });
    expect(source.read).not.toHaveBeenCalled();
    const archive = join(root, "db.tar");
    await createResourceArchive(resource, files, archive);
    const bytes = await readFile(archive);
    expect(bytes.includes(userId)).toBe(false);
    expect(bytes.includes("Original user")).toBe(false);
    expect(source.cell.contains).toHaveBeenCalledWith("values", {
      [fileId]: [{ path }],
    });
    expect(source.read).toHaveBeenCalledWith(path);
    let file = archive;
    if (collection) {
      const agent = await getResourceExport("agent", bot.id, source.options);
      const agentFile = join(root, "agent.tar"),
        automationFile = join(root, "watch.tar");
      await createResourceArchive(agent.resource, agent.files, agentFile);
      await createResourceArchive(automation(), [], automationFile);
      file = join(root, "package.tar");
      await createCollection([automationFile, agentFile, archive], file);
    }
    const { backend, options } = destination();
    const upload = userId + "/" + uuid() + "/upload.tar";
    backend.objects.set("xrag-transfers/" + upload, await readFile(file));
    vi.stubGlobal("fetch", async (url: string) => {
      const q = new URL(url).searchParams;
      return new Response(
        backend.objects.get(q.get("bucket") + "/" + q.get("path")),
      );
    });
    const input = {
      source: { path: upload },
      target: { workspaceId: "copy" },
      confirmedRevisions: {},
    };
    const preview = await previewXRAGImport(input, options);
    expect(preview.entries).toContainEqual(
      expect.objectContaining({
        kind: "database",
        name: db.name,
        revision: null,
      }),
    );
    expect(JSON.stringify(preview)).not.toContain("Arrival");
    expect(backend.jobs.size).toBe(0);
    const notifyDatabaseChange = vi.fn();
    const result = await importXRAGTransfer(
      { ...input, source: { ...input.source, digest: preview.digest } },
      { ...options, notifyDatabaseChange },
    );
    expect(result.documentFileCount).toBe(0);
    const plan = [...backend.jobs.values()][0].plan;
    expect(plan.processing).toEqual([]);
    const dbEntry = plan.entries.find((item: any) => item.kind === "database");
    const local = importedResourceId("copy", "database", "films");
    expect(dbEntry.localId).toBe(local);
    expect(notifyDatabaseChange).toHaveBeenCalledExactlyOnceWith(local);
    const [films, shows] = dbEntry.config.tables;
    expect(films.views).toEqual(views);
    expect(films.columns).toContainEqual({
      ...predecessor,
      targetTableId: films.id,
    });
    expect(films.rows[1].values[predecessor.id]).toBe(films.rows[0].id);
    expect(films.kanbanOrders).toEqual({
      [boardId]: [films.rows[1].id, films.rows[0].id],
    });
    expect(films.kanbanColumnOrders).toEqual({
      [boardId]: [films.rows[1].id, null, films.rows[0].id],
      [statusBoard.id]: [null, "Released", rowId],
    });
    expect(shows.kanbanOrders).toBeUndefined();
    expect(shows.kanbanColumnOrders).toEqual(
      withRules
        ? { [screeningsBoard.id]: [films.rows[0].id, films.rows[1].id, null] }
        : undefined,
    );
    expect(shows.views).toEqual(withRules ? [screeningsBoard] : []);
    expect(films.ownRowsOnly).toBe(ownRowsOnly);
    expect(films.editorsReadOnly).toBe(editorsReadOnly);
    expect(shows.ownRowsOnly).toBe(false);
    expect(shows.editorsReadOnly).toBe(false);
    expect(films.rows[0]).not.toHaveProperty("owner");
    expect(films.id).toBe(importedDatabaseId(local, "table", original));
    expect(films.rows[0]).not.toHaveProperty("lock");
    expect(films.rows[0].values[text]).toBe("Arrival");
    expect(films.rows[0].id).not.toBe(rowId);
    expect(shows.columns[0].targetTableId).toBe(films.id);
    expect(shows.rows[0].values[link]).toBe(films.rows[0].id);
    if (withRules) {
      expect(shows.rowAccess).toEqual(policies(films.rows[0].id));
      expect(films.rowAccess).toEqual({
        userRead: { mode: "own" },
        editorRead: { mode: "own" },
        editorWrite: { mode: "none" },
      });
    } else {
      expect(shows.rowAccess).toBeUndefined();
      expect(films.rowAccess).toBeUndefined();
    }
    const saved = films.rows[0].values[fileId][0];
    const draftIndex = backend.client.from.mock.calls.findIndex(
      ([table]) => table === "database_attachments",
    );
    expect(
      backend.client.from.mock.results[draftIndex]!.value.insert,
    ).toHaveBeenCalledWith({
      path: saved.path,
      metadata: saved,
      user_id: null,
      pending_import_id: [...backend.jobs.keys()][0],
    });
    expect(saved.path.startsWith([local, films.id, fileId, ""].join("/"))).toBe(
      true,
    );
    expect(saved.path).not.toContain(attachmentId);
    expect(backend.objects.get("database_attachments/" + saved.path)).toEqual(
      content,
    );
    if (collection) {
      const agent = plan.entries.find((item: any) => item.kind === "agent");
      const watching = plan.entries.find(
        (item: any) => item.kind === "automation",
      );
      expect(agent.databaseOrigins).toEqual({ [local]: "films" });
      expect(watching.databaseOrigins).toEqual(agent.databaseOrigins);
      expect(agent.config.roles[0].databaseMounts[0]).toMatchObject({
        permission: "confirm-write",
        tableId: films.id,
        databaseId: local,
      });
      expect(watching.config).toMatchObject({
        agentId: agent.localId,
        trigger: {
          databaseId: local,
          tableId: films.id,
          events: ["created", "updated", "deleted"],
        },
      });
    }
  },
);

it("only accepts complete column orders for the board's own grouping", () => {
  const [films, shows] = snapshot().tables;
  const board = {
    id: uuid(),
    name: "By film",
    kind: "kanban",
    groupColumnId: link,
  };
  const status = {
    id: uuid(),
    name: "Status",
    type: "select",
    options: ["Open", "Closed"],
  };
  const byStatus = {
    ...board,
    id: uuid(),
    name: "By status",
    groupColumnId: status.id,
  };
  const stale = { ...board, id: uuid(), name: "Stale", groupColumnId: uuid() };
  const check = (kanbanColumnOrders: unknown) =>
    validateSnapshot(
      parseTables([
        films,
        {
          ...shows,
          columns: [...shows!.columns, status],
          views: [board, byStatus, stale],
          kanbanColumnOrders,
        },
      ]),
    );
  expect(() =>
    check({
      [board.id]: [null, rowId],
      [byStatus.id]: ["Closed", null, "Open"],
    }),
  ).not.toThrow();
  for (const invalid of [
    { [uuid()]: [null, rowId] },
    { [stale.id]: [null] },
    { [board.id]: [null, secondRow] },
    { [board.id]: [null] },
    { [board.id]: [rowId] },
    { [board.id]: [null, null, rowId] },
    { [byStatus.id]: ["Open", "Open", null] },
    { [byStatus.id]: ["Open", "Missing", null] },
    { [byStatus.id]: ["Open", null] },
  ])
    expect(() => check(invalid)).toThrow();
});

it("keeps stale view bindings repairable but rejects duplicate or malformed views", () => {
  const tables = parseTables(snapshot().tables);
  const view = {
    id: uuid(),
    name: "Tasks",
    kind: "kanban" as const,
    groupColumnId: uuid(),
  };
  tables[0]!.views = [view];
  const saved = JSON.parse(serializeTables(tables).toString());
  expect(parseTables(saved)[0]!.views).toEqual([view]);
  expect(() => validateSnapshot(parseTables(saved))).not.toThrow();
  for (const kanbanOrders of [
    { [view.id]: [] },
    { [view.id]: [secondRow] },
    { [view.id]: [rowId, rowId] },
    { [uuid()]: [rowId] },
  ]) {
    expect(() =>
      validateSnapshot(parseTables([{ ...saved[0], kanbanOrders }, saved[1]])),
    ).toThrow();
  }
  for (const duplicate of [
    { ...view, id: uuid() },
    { ...view, name: "Other" },
  ]) {
    saved[0].views = [view, duplicate];
    expect(() => validateSnapshot(parseTables(saved))).toThrow(
      "XRAG_DUPLICATE_DATABASE_ITEM",
    );
  }
  saved[0].views = [{ ...view, groupColumnId: null }];
  expect(() => parseTables(saved)).toThrow();
  // Board IDs become PostgreSQL UUID keys. Two case variants would collide.
  saved[0].views = [{ ...view, id: "A0000000-0000-4000-8000-000000000000" }];
  expect(() => parseTables(saved)).toThrow();
});

it("keeps legacy public snapshots readable and makes private tables incompatible with old array-only importers", () => {
  const legacy = snapshot().tables;
  const tables = parseTables(legacy);
  expect(
    tables.every((table) => !table.ownRowsOnly && !table.editorsReadOnly),
  ).toBe(true);
  expect(Array.isArray(JSON.parse(serializeTables(tables).toString()))).toBe(
    true,
  );

  tables[0]!.ownRowsOnly = true;
  const payload = JSON.parse(serializeTables(tables).toString());
  expect(snapshotTables.safeParse(payload).success).toBe(false);
  expect(payload.version).toBe(2);
  for (const table of payload.tables) delete table.editorsReadOnly;
  const row = payload.tables[0].rows[0];
  row.owner = { userId, name: "Target account" };
  row.owner_id = userId;
  row.owner_name = "Target account";
  expect(parseTables(payload)).toEqual(tables);
  expect(() => parseTables({ ...payload, version: 3 })).toThrow();
  for (const invalid of ["false", null, undefined]) {
    payload.tables[0].ownRowsOnly = invalid;
    expect(() => parseTables(payload)).toThrow();
  }
});

it("requires a newer format for write protection even on shared tables and validates both settings for each table", () => {
  const tables = parseTables(snapshot().tables);
  tables[1]!.editorsReadOnly = true;
  const payload = JSON.parse(serializeTables(tables).toString());
  expect(payload.version).toBe(3);
  expect(parseTables(payload)).toEqual(tables);
  expect(() => parseTables({ ...payload, version: 2 })).toThrow();
  expect(() => parseTables({ ...payload, version: 4 })).toThrow();
  for (const field of ["ownRowsOnly", "editorsReadOnly"]) {
    for (const invalid of ["false", null, undefined]) {
      const bad = structuredClone(payload);
      bad.tables[0][field] = invalid;
      expect(() => parseTables(bad)).toThrow();
    }
  }
});

it("requires complete policies on every v4 table and rejects downgrading or broken access conditions", () => {
  const tables = parseTables(snapshot().tables);
  Object.assign(tables[1]!, { rowAccess: policies(rowId) });
  const payload = JSON.parse(serializeTables(tables).toString());
  expect(payload.version).toBe(4);
  expect(parseTables(payload)[1]!.rowAccess).toEqual(policies(rowId));
  expect(() => parseTables(payload.tables)).toThrow();
  for (const version of [2, 3])
    expect(() => parseTables({ ...payload, version })).toThrow();
  const missing = structuredClone(payload);
  delete missing.tables[1].rowAccess;
  expect(() => parseTables(missing)).toThrow();
  const incomplete = structuredClone(payload);
  delete incomplete.tables[1].rowAccess.editorRead;
  expect(() => parseTables(incomplete)).toThrow();
  const invalid = structuredClone(payload);
  invalid.tables[1].rowAccess.editorWrite.filters[0].columnId = text;
  expect(() => validateSnapshot(parseTables(invalid))).toThrow(
    "DATABASE_INVALID_ROW_ACCESS",
  );
  payload.tables[1].rowAccess = policies(secondRow);
  expect(() => validateSnapshot(parseTables(payload))).toThrow(
    "DATABASE_INVALID_LINK",
  );
});

it("resolves an earlier table import and refuses to widen a missing table grant", async () => {
  const { options } = destination();
  const agent = (await getResourceExport("agent", bot.id, exporter().options))
    .resource;
  const prepare = () =>
    prepareResourceImport(
      [agent, automation()],
      { workspaceId: "films" },
      options,
    );
  await expect(prepare()).rejects.toThrow("XRAG_REFERENCE_UNAVAILABLE");
  const tables = [{ id: tableId, xrag_origin_id: original }];
  options.supabase.from = vi.fn((name: string) =>
    query({ data: name === "workspace_databases" ? [db] : tables }),
  ) as any;
  // A database can still exist locally after its global ID has changed.
  await expect(prepare()).rejects.toThrow("XRAG_REFERENCE_UNAVAILABLE");
  options.supabaseServiceRole.from = vi.fn(() =>
    query({ data: { local_id: databaseId } }),
  ) as any;
  expect((await prepare())[0]?.config).toMatchObject({
    roles: [{ databaseMounts: [{ databaseId, tableId }] }],
  });
  tables.splice(0);
  await expect(prepare()).rejects.toThrow("XRAG_REFERENCE_UNAVAILABLE");
});

it("checks workspace permissions before taking a snapshot or downloading a cell", async () => {
  const source = exporter();
  source.options.authenticated!.claims = [
    { organization_id: "films", role: "editor" },
  ];
  await expect(
    getResourceExport("database", databaseId, source.options),
  ).rejects.toThrow("NOT_AUTHORIZED");
  expect(source.rpc).not.toHaveBeenCalled();
  expect(source.read).not.toHaveBeenCalled();
});

it("rejects links into the wrong table and paths from another database before downloading", async () => {
  const source = exporter();
  const target = source.data.tables[1]!.rows[0]!.values as Record<
    string,
    unknown
  >;
  target[link] = secondRow;
  await expect(
    getResourceExport("database", databaseId, source.options),
  ).rejects.toThrow("DATABASE_INVALID_LINK");
  target[link] = rowId;
  const files = source.data.tables[0]!.rows[0]!.values[
    fileId
  ] as (typeof attachment)[];
  files[0]!.path = path.replace(databaseId, uuid());
  await expect(
    getResourceExport("database", databaseId, source.options),
  ).rejects.toThrow("DATABASE_ATTACHMENT_INVALID");
  expect(source.read).not.toHaveBeenCalled();
});

it("bounds the table and attachment sizes before preparing the transfer", () => {
  const payload = { path: "tables.json", size: maxTableBytes };
  const file = { path: "attachments/" + uuid(), size: 20 * 1024 ** 2 };
  expect(databaseManifest([payload, file]).attachments.get(file.path)).toBe(
    file,
  );
  for (const files of [
    [{ ...payload, size: maxTableBytes + 1 }],
    [payload, payload],
    [payload, file, file],
    [payload, { ...file, size: file.size + 1 }],
    [payload, { ...file, path: "attachments/bad" }],
  ])
    expect(() => databaseManifest(files)).toThrow(
      "XRAG_INVALID_RESOURCE_PAYLOAD",
    );
});

function preparedDatabases(tableBytes: number) {
  const { backend, options } = destination();
  const uploadId = uuid();
  const source = {
    path: userId + "/" + uploadId + "/package.tar",
    digest: "a".repeat(64),
  };
  backend.prepared.set(uploadId, {
    id: uploadId,
    user_id: userId,
    source_path: source.path,
    created_at: new Date().toISOString(),
    digest: source.digest,
    entries: ["b", "c"].map((id) => ({
      id: id.repeat(64),
      size: tableBytes + 1024,
      xrag: serializeResource(
        "database",
        { name: id, description: "", tableIds: [] },
        id,
        [],
      ),
      files: [
        {
          path: "tables.json",
          source: { bucket: "xrag-prepared", path: id },
          size: tableBytes,
          contentType: "application/json",
        },
      ],
    })),
  });
  return {
    backend,
    options,
    input: { source, target: { workspaceId: "copy" }, confirmedRevisions: {} },
  };
}

it("rechecks the combined table size of a prepared collection before reading cells or staging attachments", async () => {
  const { backend, options, input } = preparedDatabases(maxTableBytes / 2 + 1);
  const notifyDatabaseChange = vi.fn();
  await expect(
    importXRAGTransfer(input, { ...options, notifyDatabaseChange }),
  ).rejects.toThrow("XRAG_COLLECTION_LIMIT");
  expect(notifyDatabaseChange).not.toHaveBeenCalled();
  expect(backend.upload).not.toHaveBeenCalled();
  expect(backend.client.from).not.toHaveBeenCalledWith("database_attachments");
  expect([...backend.jobs.values()][0].state).toBe("rolled_back");
});

it("notifies once for multiple imported databases after confirming a lost commit response", async () => {
  const payload = Buffer.from("[]");
  const { backend, options, input } = preparedDatabases(payload.length);
  for (const id of ["b", "c"])
    backend.objects.set("xrag-prepared/" + id, payload);
  backend.failCommit("after");
  const notifyDatabaseChange = vi.fn();
  const result = await importXRAGTransfer(input, {
    ...options,
    notifyDatabaseChange,
  });
  expect(result.imported.map(({ kind }) => kind)).toEqual([
    "database",
    "database",
  ]);
  expect(notifyDatabaseChange).toHaveBeenCalledExactlyOnceWith();
});

it("checks the portable JSON budget before streaming a database's attachments", async () => {
  const source = exporter();
  const charge = vi.fn(() => {
    throw new Error("XRAG_COLLECTION_LIMIT");
  });
  await expect(
    exportResource("database", databaseId, "unused", source.options, charge),
  ).rejects.toThrow("XRAG_COLLECTION_LIMIT");
  expect(charge).toHaveBeenCalledWith(expect.any(Number));
  expect(source.read).not.toHaveBeenCalled();
  source.rpc.mockResolvedValueOnce({
    error: { message: "XRAG_ARCHIVE_LIMIT" },
  });
  await expect(
    getResourceExport("database", databaseId, source.options),
  ).rejects.toThrow("XRAG_ARCHIVE_LIMIT");
});

it("rejects missing payloads, duplicate tables, extra files, bad cell types and forged image bytes before publishing", async () => {
  const { options, backend } = destination();
  const info = {
    localId: databaseId,
    config: {
      tables: [
        { id: tableId, originId: original },
        { id: second, originId: second },
      ],
    },
  };
  const snap = snapshot();
  const files = snap.tables[0]!.rows[0]!.values[
    fileId
  ] as (typeof attachment)[];
  files[0]!.path = "attachments/" + attachmentId;
  const payload = {
    path: "tables.json",
    source: { bucket: "xrag-prepared", path: "tables" },
    contentType: "application/json",
    size: 0,
  };
  const part = {
    path: files[0]!.path,
    source: { bucket: "xrag-prepared", path: "file" },
    size: content.length,
    contentType: "application/octet-stream",
  };
  const run = async (parts = [payload, part]) => {
    const bytes = Buffer.from(JSON.stringify(snap.tables));
    payload.size = bytes.length;
    backend.objects.set("xrag-prepared/tables", bytes);
    return stageDatabaseImport(info, databaseManifest(parts), {
      ...options,
      importId: uuid(),
    });
  };
  await expect(run([])).rejects.toThrow("XRAG_INVALID_RESOURCE_PAYLOAD");
  await expect(
    run([payload, part, { ...part, path: "extra" }]),
  ).rejects.toThrow("XRAG_INVALID_RESOURCE_PAYLOAD");
  await expect(run([payload])).rejects.toThrow("XRAG_INVALID_RESOURCE_PAYLOAD");
  await expect(run()).rejects.toThrow("XRAG_FILE_IMPORT_FAILED");
  snap.tables.push(snap.tables[0]!);
  await expect(run()).rejects.toThrow("XRAG_DUPLICATE_DATABASE_ITEM");
  snap.tables.pop();
  const values = snap.tables[0]!.rows[0]!.values as Record<string, unknown>;
  values[text] = 42;
  await expect(run()).rejects.toThrow("DATABASE_INVALID_CELL");
  values[text] = "OK";
  files[0]!.type = "IMAGE/PNG";
  await expect(run()).rejects.toThrow("DATABASE_ATTACHMENT_INVALID");
  files[0]!.type = "image/png";
  backend.objects.set("xrag-prepared/file", content);
  await expect(run()).rejects.toThrow("DATABASE_ATTACHMENT_INVALID");
  expect(backend.upload).not.toHaveBeenCalled();
});
