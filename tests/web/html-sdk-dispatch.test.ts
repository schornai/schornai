import "./client-setup";
import { beforeEach, expect, it, vi } from "vitest";
import { manifestSchema } from "../../apps/web/lib/htmlSdk/manifest";
import { dispatchSdk, sdkInput } from "../../apps/web/lib/htmlSdk/dispatch";
import {
  openHtmlPreview,
  htmlPreviewResponse,
} from "../../apps/web/lib/htmlPreview";

const io = vi.hoisted(() => ({
  manifest: vi.fn(),
  inspect: vi.fn(),
  access: vi.fn(),
  auth: vi.fn(),
  session: vi.fn(),
  claims: vi.fn(),
  catalog: vi.fn(),
  revision: vi.fn(),
  definition: vi.fn(),
  rows: vi.fn(),
  table: vi.fn(),
  files: vi.fn(),
  repository: vi.fn(),
}));
vi.mock("@/lib/supabase/createSupabaseServerClient", () => ({
  createSupabaseServerClient: async () => client,
}));
vi.mock("@/lib/platformMcp/getAuthorizationUser", () => ({
  getAuthorizationUser: io.auth,
}));
vi.mock("@schornio/aibox-package-database/database/getDatabaseCatalog", () => ({
  getDatabaseCatalog: io.catalog,
}));
vi.mock(
  "@schornio/aibox-package-database/database/getDatabaseVisibleRevision",
  () => ({
    getDatabaseVisibleRevision: io.revision,
  }),
);
vi.mock(
  "@schornio/aibox-package-database/database/getDatabaseTableDefinition",
  () => ({
    getDatabaseTableDefinition: io.definition,
  }),
);
vi.mock("@schornio/aibox-package-database/database/getDatabaseRowPage", () => ({
  getDatabaseRowPage: io.rows,
}));
vi.mock(
  "@schornio/aibox-package-database/documentRepositories/getDocumentRepositoryById",
  () => ({ getDocumentRepositoryById: io.repository }),
);
vi.mock(
  "@schornio/aibox-package-database/storage/requireStorageAccess",
  () => ({ requireStorageAccess: io.access }),
);
vi.mock("@schornio/aibox-package-database/storage/getDocumentBlob", () => ({
  getDocumentBlob: io.manifest,
}));
vi.mock("@schornio/aibox-package-database/storage/inspect", () => ({
  inspect: io.inspect,
}));
vi.mock("@/lib/storageOriginalResponse", () => ({
  storageOriginalResponse: async () => new Response("site"),
}));
vi.mock("@supabase/supabase-js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@supabase/supabase-js")>()),
  createClient: () => client,
}));
vi.mock("@/lib/htmlSdk/tables", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../apps/web/lib/htmlSdk/tables")
  >()),
  executeTable: io.table,
}));
vi.mock("@/lib/htmlSdk/files", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../apps/web/lib/htmlSdk/files")
  >()),
  executeFiles: io.files,
}));

const source = {
  type: "documentRepository",
  documentRepositoryId: "repo",
  workspaceId: "demo",
} as const;
const table = {
  type: "table",
  databaseId: crypto.randomUUID(),
  tableId: crypto.randomUUID(),
  access: "read",
};
const folder = {
  type: "folder",
  documentRepositoryId: "target",
  workspaceId: "demo",
  path: "data",
  access: "ask",
};
const client = {
  auth: { getSession: io.session, getClaims: io.claims },
  storage: { from: vi.fn() },
} as any;
const manifest = (resources: object) => ({ resources, version: 1 });
const upload = (resources: object) =>
  io.manifest.mockResolvedValue(
    new Blob([JSON.stringify(manifest(resources))]),
  );
const open = () => openHtmlPreview(source, "site/index.html", client);
const row = { resource: "films", op: "table.create", values: {} };
const file = {
  resource: "notes",
  op: "files.create",
  path: "a.txt",
  text: "note",
};
const read = { resource: "films", op: "table.list" };
const tableNames = { database: "Diary", name: "Film" };
const viewer = { id: "secret-id" };
const minute = 60_000;
function login(
  token: string,
  {
    sub = viewer.id,
    session_id = "login",
    exp = Math.floor(Date.now() / 1000) + 3600,
  } = {},
) {
  io.session.mockResolvedValue({
    data: { session: { access_token: token, expires_at: exp } },
  });
  io.claims.mockResolvedValue({ data: { claims: { sub, session_id, exp } } });
}
async function connect(resources: object = { films: table, notes: folder }) {
  upload(resources);
  const { sdk } = await open();
  if (!sdk) throw Error("missing SDK");
  const { id, key } = sdk;
  return {
    id,
    key,
    expires: sdk.expires,
    renew: (subscriptions: string[] = []) =>
      dispatchSdk({ id, key, requestId: crypto.randomUUID(), subscriptions }),
    call: (request: object, confirmation?: string) =>
      dispatchSdk({ id, key, payload: JSON.stringify(request), confirmation }),
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  io.revision.mockResolvedValue("scope.visible");
  io.inspect.mockImplementation(async (path: string) => ({
    file: true,
    name: path.split("/").at(-1),
    size: 150,
    updatedAtISO: "same",
  }));
  login("private");
  io.auth.mockResolvedValue({
    user: viewer,
    claims: [{ organization_id: "demo", role: "editor" }],
  });
  io.catalog.mockResolvedValue([
    {
      workspaceId: "demo",
      name: "Diary",
      tables: [{ id: table.tableId, name: "Film" }],
    },
  ]);
  io.repository.mockResolvedValue({ name: "Documents" });
  io.definition.mockResolvedValue({ columns: [], ownRowsOnly: false });
  io.rows.mockResolvedValue([]);
  io.table.mockResolvedValue({ rows: [] });
  io.files.mockResolvedValue({ path: "a.txt" });
});

it("requires a bounded, strict and unambiguous manifest next to the HTML", async () => {
  for (const resources of [
    {},
    { films: { ...table, access: "edit" } },
    { films: { ...table, secret: "ignored?" } },
    { "bad.name": folder },
    { a: folder, b: { ...folder, path: "data/child" } },
    { a: table, b: { ...table, tableId: table.tableId.toUpperCase() } },
    ...[
      "data/../secret",
      "/data//a",
      "data/%2e",
      "data/..",
      "/a/",
      "a\\b",
      "a#b",
      "/data/ ",
    ].map((path) => ({ a: { ...folder, path } })),
  ])
    expect(manifestSchema.safeParse(manifest(resources)).success).toBe(false);
  const valid = manifestSchema.parse(
    manifest({
      a: { ...folder, path: "/data" },
      b: { ...folder, path: "data2" },
    }),
  );
  expect(valid.resources.a).toMatchObject({ path: "data" });
  expect((await open()).sdk).toBeUndefined();
  io.manifest
    .mockResolvedValueOnce(new Blob(["{bad"]))
    .mockResolvedValueOnce(new Blob([" ".repeat(65537)]));
  expect((await open()).sdk).toBeUndefined();
  expect((await open()).sdk).toBeUndefined();
  expect(io.manifest).toHaveBeenCalledWith(
    "site/schornai-manifest.json",
    expect.anything(),
  );
  expect(
    sdkInput.safeParse({
      id: crypto.randomUUID(),
      key: crypto.randomUUID(),
      payload: "ö".repeat(300000),
    }).success,
  ).toBe(false);
});

it("keeps the parent key out of the virtual script and revokes it on navigation", async () => {
  const { id, key, call, renew } = await connect();
  const load = (path: string, dest: string) =>
    htmlPreviewResponse(
      new Request("https://box.test/", { headers: { "sec-fetch-dest": dest } }),
      id,
      [path],
    );
  await load("index.html", "iframe");
  const response = await load("schornai-sdk.js", "script");
  expect(response.headers.get("content-type")).toContain("text/javascript");
  const js = await response.text();
  expect(js).toContain("window.schornai");
  expect(js).not.toContain(key);
  expect(js).not.toContain("private");
  expect(await call(read)).toMatchObject({
    kind: "result",
    observed: {
      databaseId: table.databaseId,
      tableId: table.tableId,
      revision: "scope.visible",
    },
    value: { rows: [] },
  });
  expect(io.revision).toHaveBeenCalledWith(
    table.databaseId,
    { supabase: client },
    table.tableId,
  );
  expect(io.revision).toHaveBeenCalledBefore(io.table);
  expect(io.table).toHaveBeenCalledWith(read, table, undefined);
  io.catalog.mockImplementationOnce(async () => {
    await load("other.html", "iframe");
    return [];
  });
  expect(await renew(["films"])).toMatchObject({ error: "SESSION_EXPIRED" });
  expect(await call(read)).toMatchObject({ error: "SESSION_EXPIRED" });
  expect(await renew()).toMatchObject({ error: "SESSION_EXPIRED" });
});

it("does not accept injected resource IDs, flags, malformed operations, guessed aliases or read-only writes", async () => {
  const { call, id } = await connect();
  for (const request of [
    { ...read, tableId: table.tableId },
    { ...file, approved: true },
    { ...file, path: "../a" },
    { op: "table.drop" },
  ])
    expect(await call(request)).toMatchObject({ error: "INVALID_REQUEST" });
  const denied = await call(row);
  expect(denied).toMatchObject({
    error: "DENIED",
    details: { access: "read", columnIds: [] },
  });
  expect(denied.table).toBeUndefined();
  for (const request of [
    { ...row, resource: "notes" },
    { ...read, resource: "constructor" },
    { ...read, resource: "absent" },
    { op: "files.subscribe", resource: "films" },
  ])
    expect(await call(request)).toMatchObject({ error: "DENIED" });
  expect(
    await dispatchSdk({ id, key: id, payload: JSON.stringify(read) }),
  ).toMatchObject({ error: "SESSION_EXPIRED" });
  expect(io.files).not.toHaveBeenCalled();
  expect(io.table).not.toHaveBeenCalled();
});

it("pins the manifest and session, checks actual table membership and user roles on reads and subscriptions", async () => {
  const { call } = await connect();
  const subscribe = { ...read, op: "table.subscribe" };
  expect(await call(subscribe)).toMatchObject({
    kind: "subscribed",
    observed: {
      databaseId: table.databaseId,
      tableId: table.tableId,
      revision: "scope.visible",
    },
    resource: table,
    table: tableNames,
  });
  expect(
    await call({ op: "files.subscribe", resource: "notes" }),
  ).toMatchObject({ kind: "subscribed", resource: folder });
  io.catalog.mockResolvedValueOnce([{ workspaceId: "demo", tables: [] }]);
  await expect(call(subscribe)).rejects.toThrow("NOT_AUTHORIZED");
  io.auth.mockResolvedValueOnce({ claims: [], user: viewer });
  await expect(call(read)).rejects.toThrow("NOT_AUTHORIZED");
  io.auth.mockResolvedValueOnce({
    user: viewer,
    claims: [{ organization_id: "demo", role: "user" }],
  });
  await expect(call(file)).rejects.toThrow("NOT_AUTHORIZED");
  upload({ films: { ...table, access: "auto" } });
  expect(await call(subscribe)).toMatchObject({ error: "SESSION_EXPIRED" });
  expect(io.files).not.toHaveBeenCalled();
  expect(io.table).not.toHaveBeenCalled();
});

it("accepts renewal only in a bounded parent envelope and logs no credentials or aliases", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  const { id, key, call } = await connect();
  const requestId = crypto.randomUUID();
  const input = { id, key, requestId, subscriptions: ["films", "notes"] };
  expect(sdkInput.parse(input)).toEqual(input);
  for (const extra of [
    { payload: JSON.stringify(read) },
    { confirmation: crypto.randomUUID() },
    { reject: false },
    { requestId: undefined },
    { subscriptions: ["../notes"] },
    { subscriptions: Array(33).fill("films") },
  ])
    expect(sdkInput.safeParse({ ...input, ...extra }).success).toBe(false);
  expect(await call({ op: "session.renew", subscriptions: [] })).toMatchObject({
    error: "INVALID_REQUEST",
  });
  expect(await dispatchSdk({ ...input, key: id })).toMatchObject({
    error: "SESSION_EXPIRED",
  });
  expect(await dispatchSdk(input)).toMatchObject({
    kind: "renewed",
    denied: [],
    details: { count: 2 },
  });
  const logged = log.mock.calls.at(-1)![1];
  expect(JSON.parse(logged)).toMatchObject({
    operation: "session.renew",
    requestId,
    outcome: "renewed",
    details: { count: 2 },
  });
  for (const secret of [key, "private", viewer.id, "login", "films", "notes"])
    expect(logged).not.toContain(secret);
});

it("accepts a rotated token for the same login without extending access to static assets", async () => {
  vi.useFakeTimers();
  const { id, expires, call, renew } = await connect();
  expect(io.claims).toHaveBeenCalledWith("private");
  const asset = () =>
    htmlPreviewResponse(
      new Request("https://box.test/", {
        headers: { "sec-fetch-dest": "script" },
      }),
      id,
      ["schornai-sdk.js"],
    );
  expect((await asset()).ok).toBe(true);
  vi.advanceTimersByTime(14 * minute);
  login("rotated");
  expect(await call(read)).toMatchObject({ kind: "result" });
  expect(io.claims).toHaveBeenLastCalledWith("rotated");
  expect(await renew(["films"])).toMatchObject({
    kind: "renewed",
    expires: Date.now() + 15 * minute,
    denied: [],
  });
  vi.advanceTimersByTime(expires - Date.now());
  await expect(asset()).rejects.toThrow("PREVIEW_EXPIRED");
  expect(await call(read)).toMatchObject({ kind: "result" });
});

it("resumes a sleeping preview only through the parent, up to one hour after its latest SDK expiry", async () => {
  vi.useFakeTimers();
  const { expires, call, renew } = await connect();
  vi.advanceTimersByTime(expires - Date.now() + 59 * minute);
  login("refreshed");
  expect(await call(read)).toMatchObject({ error: "SESSION_EXPIRED" });
  const renewedExpiry = Date.now() + 15 * minute;
  expect(await renew()).toMatchObject({
    kind: "renewed",
    expires: renewedExpiry,
  });
  // The original cleanup timer must observe the renewed deadline.
  vi.advanceTimersByTime(minute);
  expect(await call(read)).toMatchObject({ kind: "result" });
  vi.advanceTimersByTime(renewedExpiry + 60 * minute - Date.now());
  login("refreshed-again");
  expect(await renew()).toMatchObject({ error: "SESSION_EXPIRED" });
});

it.each([
  { session_id: "different-login" },
  { sub: "different-account" },
  { session_id: "" },
])(
  "rejects a changed or missing login identity %o for requests and renewals",
  async (changes) => {
    const { call, renew } = await connect();
    login("other", changes);
    expect(await call(read)).toMatchObject({ error: "SESSION_EXPIRED" });
    expect(await renew(["films"])).toMatchObject({ error: "SESSION_EXPIRED" });
    expect(io.table).not.toHaveBeenCalled();
  },
);

it("limits SDK access to the verified token expiry and fails closed on missing or invalid sessions", async () => {
  vi.useFakeTimers();
  const exp = Math.floor(Date.now() / 1000) + 60;
  io.claims.mockResolvedValueOnce({
    data: { claims: { sub: viewer.id, session_id: "login", exp } },
  });
  const { expires, call, renew } = await connect();
  expect(expires).toBe(exp * 1000);
  io.session.mockResolvedValueOnce({ data: { session: null } });
  expect(await renew()).toMatchObject({ error: "SESSION_EXPIRED" });
  io.claims.mockResolvedValueOnce({ data: null, error: { status: 401 } });
  expect(await renew()).toMatchObject({ error: "SESSION_EXPIRED" });
  io.auth.mockResolvedValue({
    claims: "admin",
    user: { id: "another-user" },
  });
  expect(await call(read)).toMatchObject({ error: "SESSION_EXPIRED" });
  expect(await renew()).toMatchObject({ error: "SESSION_EXPIRED" });
  io.auth.mockResolvedValue({ claims: "admin", user: viewer });
  login("expired", { exp: Math.floor(Date.now() / 1000) });
  expect(await renew()).toMatchObject({ error: "SESSION_EXPIRED" });
});

it("rechecks the source file, manifest and workspace even with no active subscriptions", async () => {
  const { renew } = await connect();
  io.access.mockRejectedValueOnce(new Error("STORAGE_NOT_AUTHORIZED"));
  expect(await renew()).toMatchObject({ error: "DENIED" });
  io.auth.mockResolvedValueOnce({ claims: [], user: viewer });
  expect(await renew()).toMatchObject({ error: "DENIED" });
  io.inspect.mockResolvedValueOnce({ file: true, updatedAtISO: "changed" });
  expect(await renew()).toMatchObject({ error: "SESSION_EXPIRED" });
  upload({ films: { ...table, access: "auto" } });
  expect(await renew()).toMatchObject({ error: "SESSION_EXPIRED" });
});

it("revokes just the affected subscriptions and checks duplicate aliases once", async () => {
  const { call, renew } = await connect();
  expect((await call({ op: "table.subscribe", resource: "films" })).kind).toBe(
    "subscribed",
  );
  expect((await call({ op: "files.subscribe", resource: "notes" })).kind).toBe(
    "subscribed",
  );
  io.catalog.mockClear().mockResolvedValueOnce([]);
  expect(await renew(["films", "notes", "films"])).toMatchObject({
    kind: "renewed",
    denied: ["films"],
  });
  expect(io.catalog).toHaveBeenCalledTimes(1);
  io.access.mockImplementation(async (storage) => {
    if (storage.documentRepositoryId === folder.documentRepositoryId)
      throw new Error("STORAGE_NOT_AUTHORIZED");
  });
  expect(await renew(["films", "notes"])).toMatchObject({
    kind: "renewed",
    denied: ["notes"],
  });
  expect(io.table).not.toHaveBeenCalled();
  expect(io.files).not.toHaveBeenCalled();
});

it("keeps transient authentication and target errors retryable without prolonging the grant", async () => {
  vi.useFakeTimers();
  const { call, renew } = await connect();
  vi.advanceTimersByTime(14 * minute);
  io.session.mockResolvedValueOnce({
    data: { session: null },
    error: { status: 0 },
  });
  await expect(renew()).rejects.toMatchObject({ status: 0 });
  io.claims.mockResolvedValueOnce({ data: null, error: { status: 503 } });
  await expect(renew()).rejects.toMatchObject({ status: 503 });
  io.catalog.mockRejectedValueOnce(new Error("offline"));
  await expect(renew(["films"])).rejects.toThrow("offline");
  vi.advanceTimersByTime(minute);
  expect(await call(read)).toMatchObject({ error: "SESSION_EXPIRED" });
  expect(await renew(["films"])).toMatchObject({ kind: "renewed", denied: [] });
});

it("preserves a pending approval through renewal without restarting its two-minute deadline or allowing replay", async () => {
  vi.useFakeTimers();
  const { call, renew } = await connect();
  vi.advanceTimersByTime(14 * minute);
  const first = await call(file);
  if (first.kind !== "approval") throw Error("expected approval");
  vi.advanceTimersByTime(minute);
  login("rotated");
  expect((await renew()).kind).toBe("renewed");
  expect((await call(file, first.confirmation)).kind).toBe("result");
  expect(await call(file, first.confirmation)).toMatchObject({
    error: "DENIED",
  });
  const second = await call(file);
  if (second.kind !== "approval") throw Error("expected approval");
  vi.advanceTimersByTime(minute);
  expect((await renew()).kind).toBe("renewed");
  vi.advanceTimersByTime(minute);
  expect(await call(file, second.confirmation)).toMatchObject({
    error: "DENIED",
  });
  expect(io.files).toHaveBeenCalledTimes(1);
});

it("binds a one-time approval to exact content, current permission and preview, including concurrent replays", async () => {
  const { call } = await connect();
  const other = await connect();
  const reply = await call(file);
  if (reply.kind !== "approval") throw Error("expected approval");
  expect(reply).toMatchObject({
    mode: "ask",
    target: "Documents /data",
    request: file,
  });
  expect(io.files).not.toHaveBeenCalled();
  const token = reply.confirmation;
  expect(await other.call(file, token)).toMatchObject({ error: "DENIED" });
  expect(await call({ ...file, text: "changed" }, token)).toMatchObject({
    error: "DENIED",
  });
  io.auth.mockResolvedValueOnce({
    user: viewer,
    claims: [{ organization_id: "demo", role: "user" }],
  });
  await expect(call(file, token)).rejects.toThrow("NOT_AUTHORIZED");
  const results = await Promise.all([call(file, token), call(file, token)]);
  expect(results.map((r) => r.kind).sort()).toEqual(["error", "result"]);
  expect(io.files).toHaveBeenCalledExactlyOnceWith(file, folder, client);
  expect(await call(file)).toMatchObject({ mode: "ask" });
});

it("shares the validated write preview with the parent log while excluding it from audit details and the SDK result", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  const films = { ...table, access: "ask" };
  const { call } = await connect({ films });
  const rowId = crypto.randomUUID();
  const title = crypto.randomUUID();
  const watch = crypto.randomUUID();
  const note = crypto.randomUUID();
  const empty = crypto.randomUUID();
  const columns = [
    { id: title, name: "Titel", type: "text" },
    { id: empty, name: "Tags", type: "select", multiple: true },
    { id: watch, name: "Watchlist", type: "checkbox" },
    { id: note, name: "Notiz", type: "text" },
  ];
  io.definition.mockResolvedValue({ columns });
  io.rows.mockResolvedValue([
    {
      id: rowId,
      lock: { name: "Private viewer" },
      values: {
        [watch]: false,
        [empty]: [],
        [title]: "Private title",
        [note]: "Private note",
      },
    },
  ]);
  const update = {
    ...row,
    op: "table.update",
    rowId,
    values: { [note]: null, [watch]: true },
  };
  const reply = await call(update);
  if (reply.kind !== "approval") throw Error("expected approval");
  expect(io.definition).toHaveBeenCalledExactlyOnceWith(films, {
    supabase: client,
  });
  expect(io.rows).toHaveBeenCalledExactlyOnceWith(
    films.tableId,
    { limit: 1, offset: 0, rowId },
    { supabase: client },
  );
  expect(reply.row).toEqual([
    { name: "Titel", type: "text", value: "Private title" },
    { name: "Watchlist", type: "checkbox", value: false, next: true },
    { name: "Notiz", type: "text", value: "Private note", next: null },
  ]);
  expect(reply.table).toEqual({
    ...tableNames,
    columns: ["Watchlist", "Notiz"],
    row: reply.row,
  });
  expect(reply.table?.row).toBe(reply.row);
  expect(io.table).not.toHaveBeenCalled();
  io.table.mockResolvedValue({ id: rowId });
  const result = await call(update, reply.confirmation);
  if (result.kind !== "result") throw Error("expected saved row");
  expect(result.value).toEqual({ id: rowId });
  expect(result.table).toEqual(reply.table);
  expect(io.definition).toHaveBeenCalledTimes(2);
  expect(io.rows).toHaveBeenCalledTimes(2);
  expect(io.table).toHaveBeenCalledExactlyOnceWith(update, films, {
    columns,
    values: {
      [watch]: false,
      [empty]: [],
      [title]: "Private title",
      [note]: "Private note",
    },
  });
  expect(result).not.toHaveProperty("review");
  const audit = JSON.stringify([result.details, reply.details, log.mock.calls]);
  for (const secret of [
    "Private",
    "Diary",
    "Film",
    "Watchlist",
    "Notiz",
    reply.confirmation,
  ])
    expect(audit).not.toContain(secret);
});

it("previews defaults on create and refuses stale row or column previews on confirmation", async () => {
  const { call } = await connect({ films: { ...table, access: "ask" } });
  const column = {
    id: crypto.randomUUID(),
    name: "Punkte",
    type: "number",
    defaultValue: 3,
  };
  io.definition.mockResolvedValue({ columns: [column] });
  const creation = await call(row);
  if (creation.kind !== "approval") throw Error("expected approval");
  expect(creation.row).toEqual([
    { name: "Punkte", type: "number", value: null, next: 3 },
  ]);
  expect(creation.table).toEqual({
    ...tableNames,
    columns: ["Punkte"],
    row: creation.row,
  });
  expect(io.rows).not.toHaveBeenCalled();
  io.definition.mockResolvedValueOnce({
    columns: [{ ...column, name: "Preis" }],
  });
  const staleColumn = await call(row, creation.confirmation);
  expect(staleColumn).toMatchObject({ error: "DENIED" });
  expect(staleColumn.table).toBeUndefined();

  const remove = {
    resource: "films",
    op: "table.delete",
    rowId: crypto.randomUUID(),
  };
  io.rows.mockResolvedValueOnce([{ values: { [column.id]: 0 } }]);
  const deletion = await call(remove);
  if (deletion.kind !== "approval") throw Error("expected approval");
  expect(deletion.row).toEqual([{ name: "Punkte", type: "number", value: 0 }]);
  expect(deletion.table).toEqual({
    ...tableNames,
    columns: ["Punkte"],
    row: deletion.row,
  });
  io.rows.mockResolvedValueOnce([{ values: { [column.id]: 1 } }]);
  const staleRow = await call(remove, deletion.confirmation);
  expect(staleRow).toMatchObject({ error: "DENIED" });
  expect(staleRow.table).toBeUndefined();
  // An empty cell has no preview label. Its definition is still part of
  // the approved schema and must not be silently replaced before deletion.
  io.rows.mockResolvedValue([{ values: {} }]);
  const emptyRow = await call(remove);
  if (emptyRow.kind !== "approval") throw Error("expected approval");
  io.definition.mockResolvedValueOnce({ columns: [] });
  expect(await call(remove, emptyRow.confirmation)).toMatchObject({
    error: "DENIED",
  });
  expect(io.table).not.toHaveBeenCalled();
});

it("does not reissue row data on a rejected or invalid confirmation", async () => {
  const { call, id, key } = await connect({
    films: { ...table, access: "ask" },
  });
  const title = crypto.randomUUID();
  io.definition.mockResolvedValue({
    columns: [{ id: title, name: "Titel", type: "text" }],
  });
  io.rows.mockResolvedValue([{ values: { [title]: "Private title" } }]);
  const remove = {
    resource: "films",
    op: "table.delete",
    rowId: crypto.randomUUID(),
  };
  const first = await call(remove);
  if (first.kind !== "approval") throw Error("expected approval");
  expect(first.table?.row).toEqual([
    { name: "Titel", type: "text", value: "Private title" },
  ]);
  const declined = await dispatchSdk({
    id,
    key,
    payload: JSON.stringify(remove),
    reject: true,
    confirmation: first.confirmation,
  });
  const replay = await call(remove, first.confirmation);
  for (const denied of [declined, replay]) {
    expect(denied).toMatchObject({ error: "DENIED" });
    expect(denied.table).toBeUndefined();
    expect(JSON.stringify(denied)).not.toContain("Private title");
  }
  expect(io.table).not.toHaveBeenCalled();
});

it("rejects missing rows or unknown columns and never reads row previews without editor access", async () => {
  const { call } = await connect({ films: { ...table, access: "ask" } });
  const remove = {
    resource: "films",
    op: "table.delete",
    rowId: crypto.randomUUID(),
  };
  io.auth.mockResolvedValueOnce({
    user: viewer,
    claims: [{ organization_id: "demo", role: "user" }],
  });
  await expect(call(remove)).rejects.toThrow("NOT_AUTHORIZED");
  expect(io.definition).not.toHaveBeenCalled();
  expect(io.rows).not.toHaveBeenCalled();
  expect(
    await call({ ...row, values: { [crypto.randomUUID()]: "secret" } }),
  ).toMatchObject({ error: "DENIED" });
  const missing = await call(remove);
  expect(missing).toMatchObject({ error: "DENIED" });
  expect(missing.table).toBeUndefined();
  expect(io.table).not.toHaveBeenCalled();
});

it.each(["ask", "auto"])(
  "blocks protected table writes before %s consent and checks again on confirmation",
  async (access) => {
    const { call } = await connect({ films: { ...table, access } });
    const rowId = crypto.randomUUID();
    const deletion = { resource: "films", op: "table.delete", rowId };
    const protectedTable = {
      columns: [],
      editorsReadOnly: true,
      ownRowsOnly: false,
    };
    io.definition.mockResolvedValue(protectedTable);
    for (const input of [
      row,
      { ...row, op: "table.update", rowId },
      deletion,
    ]) {
      const reply = await call(input);
      expect(reply).toMatchObject({ kind: "error", error: "DENIED" });
      expect(reply.table).toBeUndefined();
    }
    expect(io.rows).not.toHaveBeenCalled();
    expect(io.table).not.toHaveBeenCalled();
    io.definition.mockResolvedValueOnce({
      ...protectedTable,
      editorsReadOnly: false,
    });
    io.rows.mockResolvedValue([{ values: {} }]);
    const first = await call(deletion);
    if (first.kind !== "approval") throw Error("expected approval");
    expect(await call(deletion, first.confirmation)).toMatchObject({
      error: "DENIED",
    });
    expect(io.rows).toHaveBeenCalledTimes(1);
    expect(io.table).not.toHaveBeenCalled();
    io.auth.mockResolvedValue({
      user: viewer,
      claims: [{ organization_id: "demo", role: "workspace-admin" }],
    });
    const admin = await call(deletion);
    if (admin.kind !== "approval") throw Error("expected approval");
    expect((await call(deletion, admin.confirmation)).kind).toBe("result");
    expect(io.table).toHaveBeenCalledTimes(1);
  },
);

it("rechecks the current private-row owner filter on approval after an administrator loses access", async () => {
  const { call } = await connect({ films: { ...table, access: "ask" } });
  const rowId = crypto.randomUUID();
  const deletion = { resource: "films", op: "table.delete", rowId };
  io.definition.mockResolvedValue({ columns: [], ownRowsOnly: true });
  io.auth.mockResolvedValueOnce({ claims: "admin", user: viewer });
  io.rows.mockResolvedValueOnce([{ values: {} }]);
  const first = await call(deletion);
  if (first.kind !== "approval") throw Error("expected approval");
  expect(io.rows.mock.calls[0][1].ownerId).toBeUndefined();
  const result = await call(deletion, first.confirmation);
  expect(io.rows).toHaveBeenLastCalledWith(
    table.tableId,
    { limit: 1, offset: 0, ownerId: viewer.id, rowId },
    { supabase: client },
  );
  expect(result).toMatchObject({ error: "DENIED" });
  expect(result.table).toBeUndefined();
  expect(io.table).not.toHaveBeenCalled();
});
it("checks read and write policies against both versions before showing a table preview", async () => {
  const { call } = await connect({ films: { ...table, access: "ask" } });
  const id = crypto.randomUUID();
  const rowId = crypto.randomUUID();
  io.definition.mockResolvedValue({
    columns: [{ id, name: "Public", type: "checkbox" }],
    rowAccess: {
      userRead: { mode: "none" },
      editorRead: { mode: "own" },
      editorWrite: {
        mode: "filter",
        filters: [{ columnId: id, operator: "equals", value: true }],
      },
    },
  });
  const create = { ...row, values: { [id]: true } };
  expect((await call(create)).kind).toBe("approval");
  expect((await call(row)).kind).toBe("error");
  const update = { ...create, op: "table.update", rowId };
  io.rows
    .mockResolvedValueOnce([
      { id: rowId, owner: { userId: viewer.id }, values: { [id]: false } },
    ])
    .mockResolvedValue([
      { id: rowId, owner: { userId: viewer.id }, values: { [id]: true } },
    ]);
  expect((await call(update)).kind).toBe("error");
  expect((await call({ ...update, values: { [id]: false } })).kind).toBe(
    "error",
  );
  expect((await call(update)).kind).toBe("approval");
  expect(io.table).not.toHaveBeenCalled();
});

it("allows automatic writes only after a per-target grant and rechecks access until expiry", async () => {
  vi.useFakeTimers();
  const { call, renew } = await connect({
    films: { ...table, access: "auto" },
  });
  const first = await call(row);
  if (first.kind !== "approval") throw Error("expected approval");
  expect(first.mode).toBe("auto");
  expect(first.row).toEqual([]);
  const created = await call(row, first.confirmation);
  expect(created.kind).toBe("result");
  expect(created.table).toEqual({ ...tableNames, columns: [], row: [] });
  vi.advanceTimersByTime(15 * minute);
  expect((await renew()).kind).toBe("renewed");
  const rowId = crypto.randomUUID();
  const watch = crypto.randomUUID();
  io.definition.mockResolvedValue({
    columns: [{ id: watch, name: "Watchlist", type: "checkbox" }],
  });
  io.rows.mockResolvedValue([{ values: { [watch]: true } }]);
  const updated = await call({
    resource: "films",
    op: "table.update",
    rowId,
    values: { [watch]: false },
  });
  expect(updated.kind).toBe("result");
  expect(updated.table).toEqual({
    ...tableNames,
    columns: ["Watchlist"],
    row: [{ name: "Watchlist", type: "checkbox", value: true, next: false }],
  });
  io.rows.mockResolvedValue([{ values: { [watch]: false } }]);
  const deleted = await call({ resource: "films", op: "table.delete", rowId });
  expect(deleted.kind).toBe("result");
  expect(deleted.table).toEqual({
    ...tableNames,
    columns: ["Watchlist"],
    row: [{ name: "Watchlist", type: "checkbox", value: false }],
  });
  expect(io.rows).toHaveBeenCalledTimes(2);
  io.auth.mockResolvedValueOnce({
    user: viewer,
    claims: [{ organization_id: "demo", role: "user" }],
  });
  await expect(call(row)).rejects.toThrow();
  vi.advanceTimersByTime(15 * minute);
  expect(await call(row)).toMatchObject({ error: "SESSION_EXPIRED" });
  expect(io.table).toHaveBeenCalledTimes(3);
});

it("separates cross-workspace read consent from individual writes and refuses stale confirmations", async () => {
  vi.useFakeTimers();
  const { call, renew } = await connect({
    notes: { ...folder, workspaceId: "other" },
  });
  io.auth.mockResolvedValue({ claims: "admin", user: viewer });
  const list = { resource: "notes", op: "files.list", path: "" };
  const write = await call(file);
  if (write.kind !== "approval") throw Error("expected write approval");
  expect((await call(file, write.confirmation)).kind).toBe("result");
  expect(await renew(["notes"])).toMatchObject({
    kind: "renewed",
    denied: ["notes"],
  });
  const prompt = await call(list);
  if (prompt.kind !== "approval") throw Error("expected read approval");
  expect(prompt.mode).toBe("external");
  vi.advanceTimersByTime(120001);
  expect(await call(list, prompt.confirmation)).toMatchObject({
    error: "DENIED",
  });
  const next = await call(list);
  if (next.kind !== "approval") throw Error("expected read approval");
  expect((await call(list, next.confirmation)).kind).toBe("result");
  expect(await renew(["notes"])).toMatchObject({ kind: "renewed", denied: [] });
  expect((await call(list)).kind).toBe("result");
  expect(await call(file)).toMatchObject({ mode: "ask" });
});

it("requires explicit profile consent and releases only requested fields, never session or profile values in logs", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  const me = { type: "user", access: "read", fields: ["email"] };
  io.auth.mockResolvedValue({
    claims: "admin",
    user: {
      id: viewer.id,
      email: "private@example.test",
      app_metadata: { secret: "private-metadata" },
    },
  });
  const { call, renew } = await connect({ me, films: table });
  const request = { op: "user.get", resource: "me" };
  expect(await call({ ...read, resource: "me" })).toMatchObject({
    error: "DENIED",
  });
  expect(await call({ ...request, resource: "films" })).toMatchObject({
    error: "DENIED",
  });
  expect(await call({ ...request, fields: ["id"] })).toMatchObject({
    error: "INVALID_REQUEST",
  });
  const first = await call(request);
  if (first.kind !== "approval") throw Error("profile confirmation required");
  expect(first.table).toBeUndefined();
  expect(first.mode).toBe("profile");
  expect(JSON.stringify(first)).not.toContain("private@example.test");
  const allowed = { kind: "result", value: { email: "private@example.test" } };
  const profile = await call(request, first.confirmation);
  expect(profile).toMatchObject(allowed);
  expect(profile.table).toBeUndefined();
  expect(await renew(["films", "me", "absent"])).toMatchObject({
    kind: "renewed",
    denied: ["me", "absent"],
  });
  expect(await call(request)).toMatchObject(allowed);
  expect(JSON.parse(log.mock.calls.at(-1)![1])).toMatchObject({
    operation: "user.get",
    outcome: "result",
    details: { access: "read", fields: ["email"] },
  });
  const logged = JSON.stringify(log.mock.calls);
  for (const sensitive of [
    "secret-id",
    "private@example.test",
    "private-metadata",
    first.confirmation,
  ])
    expect(logged).not.toContain(sensitive);
  expect(manifestSchema.safeParse(manifest({ me, other: me })).success).toBe(
    false,
  );
});

it("consumes rejected approvals without performing writes and omits request bodies from server logs", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  const { call, id, key } = await connect();
  const write = await call(file);
  if (write.kind !== "approval") throw Error("expected write approval");
  const input = {
    id,
    key,
    payload: JSON.stringify(file),
    confirmation: write.confirmation,
  };
  expect(await dispatchSdk({ ...input, reject: true })).toMatchObject({
    error: "DENIED",
  });
  expect(await dispatchSdk(input)).toMatchObject({ error: "DENIED" });
  expect(io.files).not.toHaveBeenCalled();
  expect(JSON.parse(log.mock.calls.at(-1)![1])).toMatchObject({
    operation: "files.create",
    outcome: "DENIED",
    details: { documentRepositoryId: "target", bytes: 4, access: "ask" },
  });
  expect(JSON.stringify(log.mock.calls)).not.toContain(file.path);
  expect(JSON.stringify(log.mock.calls)).not.toContain(file.text);
});

it("uses the authorized table name for single-row reads without storing their result or making extra queries", async () => {
  const { call } = await connect();
  const rowId = crypto.randomUUID();
  const result = {
    id: rowId,
    values: { [crypto.randomUUID()]: "Private title" },
  };
  io.table.mockResolvedValue(result);
  const get = await call({ op: "table.get", resource: "films", rowId });
  expect(get).toMatchObject({ kind: "result", value: result });
  expect(get.table).toEqual(tableNames);
  expect(io.rows).not.toHaveBeenCalled();
  expect(io.definition).not.toHaveBeenCalled();
});

it("uses only column names from the authorized page in the parent log and keeps IDs and counts in the server audit", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  const { id, key } = await connect();
  io.table.mockResolvedValue({
    columns: [
      {
        id: crypto.randomUUID(),
        name: "Titel",
        description: "private description",
      },
      { id: crypto.randomUUID(), name: "Watchlist" },
    ],
    rows: [{ values: { title: "very private" } }],
    nextOffset: 4,
  });
  const requestId = crypto.randomUUID();
  const reply = await dispatchSdk({
    id,
    key,
    requestId,
    payload: JSON.stringify({ ...read, offset: 3, limit: 1 }),
  });
  expect(reply.table).toEqual({
    ...tableNames,
    columns: ["Titel", "Watchlist"],
  });
  expect(io.rows).not.toHaveBeenCalled();
  expect(io.definition).not.toHaveBeenCalled();
  expect(reply.details).toMatchObject({
    databaseId: table.databaseId,
    tableId: table.tableId,
    access: "read",
    offset: 3,
    limit: 1,
    nextOffset: 4,
    count: 1,
  });
  expect(JSON.parse(log.mock.calls.at(-1)![1])).toMatchObject({
    operation: "table.list",
    requestId,
    durationMs: expect.any(Number),
    details: reply.details,
  });
  for (const secret of ["Diary", "Film", "Titel", "Watchlist", "private", key])
    expect(JSON.stringify(log.mock.calls)).not.toContain(secret);
});
