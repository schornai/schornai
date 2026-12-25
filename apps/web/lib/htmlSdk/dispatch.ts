import "server-only";
import type {
  CellValue,
  DatabaseRow,
  RowReview,
} from "@schornio/aibox-package-database/database/_types";
import type { SdkDetails, SdkRowPreview, SdkTableLog } from "./log";
import {
  accessModesForTable,
  createRowWriter,
  usesRowOwner,
} from "@schornio/aibox-package-database/database/rowAccess";
import { executeFiles, filesRequestSchema } from "./files";
import { executeTable, tableRequestSchema } from "./tables";
import { requestDetails, resultDetails, targetDetails } from "./audit";
import type { SdkResource } from "./manifest";
import type { SupabaseClient } from "@schornio/aibox-package-database/_shared/_types";
import { createHash } from "node:crypto";
import { createSupabaseServerClient } from "../supabase/createSupabaseServerClient";
import { getAuthorizationUser } from "../platformMcp/getAuthorizationUser";
import { getDatabaseCatalog } from "@schornio/aibox-package-database/database/getDatabaseCatalog";
import { getDatabaseRowAccess } from "@schornio/aibox-package-database/database/getDatabaseRowAccess";
import { getDatabaseRowPage } from "@schornio/aibox-package-database/database/getDatabaseRowPage";
import { getDatabaseTableDefinition } from "@schornio/aibox-package-database/database/getDatabaseTableDefinition";
import { getDatabaseVisibleRevision } from "@schornio/aibox-package-database/database/getDatabaseVisibleRevision";
import { getDocumentRepositoryById } from "@schornio/aibox-package-database/documentRepositories/getDocumentRepositoryById";
import { readProfile } from "./profile";
import { requirePlatformAccess } from "@schornio/aibox-package-database/mcp/platformAccess";
import { requireStorageAccess } from "@schornio/aibox-package-database/storage/requireStorageAccess";
import { resolveHtmlSdk } from "../htmlPreview";
import { validateCells } from "@schornio/aibox-package-database/database/_validation";
import { z } from "zod";

const sdkRequest = z.union([
  z.strictObject({
    op: z.enum(["table.subscribe", "files.subscribe", "user.get"]),
    resource: z.string().min(1).max(64),
  }),
  tableRequestSchema,
  filesRequestSchema,
]);
export type SdkRequest = z.infer<typeof sdkRequest>;

const invocation = z.strictObject({
  confirmation: z.uuid().optional(),
  id: z.uuid(),
  key: z.uuid(),
  payload: z
    .string()
    .max(524288)
    .refine((raw) => Buffer.byteLength(raw) <= 524288),
  reject: z.boolean().optional(),
  requestId: z.uuid().optional(),
});

// Only the parent sends this envelope. An iframe can supply only the
// invocation's payload, never the list of listeners to keep alive.
const renewal = z.strictObject({
  id: z.uuid(),
  key: z.uuid(),
  requestId: z.uuid(),
  subscriptions: z
    .array(z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,63}$/))
    .max(32),
});
export const sdkInput = z.union([invocation, renewal]);

export type SdkApproval = {
  kind: "approval";
  confirmation: string;
  mode: "ask" | "auto" | "external" | "profile";
  target: string;
  resource: SdkResource;
  request: SdkRequest;
  row?: SdkRowPreview;
};

export type ObservedTable = {
  databaseId: string;
  tableId: string;
  revision: string;
};
export type Reply =
  | SdkApproval
  | { kind: "result"; value: unknown; observed?: ObservedTable }
  | {
      kind: "subscribed";
      resource: Exclude<SdkResource, { type: "user" }>;
      observed?: ObservedTable;
    }
  | { kind: "error"; error: "DENIED" | "INVALID_REQUEST" | "SESSION_EXPIRED" };

const denied = { error: "DENIED", kind: "error" } as const;
const expired = { error: "SESSION_EXPIRED", kind: "error" } as const;

function isRead(op: SdkRequest["op"]) {
  return (
    op === "user.get" ||
    op === "table.list" ||
    op === "table.get" ||
    op === "table.subscribe" ||
    op === "files.read" ||
    op === "files.list" ||
    op === "files.transcript" ||
    op === "files.subscribe"
  );
}

// Resolve names and workspace ownership through RLS. Check live roles even
// when a signed session still reflects privileges that have since been removed.
async function authorize(
  resource: SdkResource,
  source: string,
  write: boolean,
  supabase: SupabaseClient,
  { claims, user }: Awaited<ReturnType<typeof getAuthorizationUser>>,
) {
  requirePlatformAccess(claims, "admin", "user", source);
  if (resource.type === "user") return { external: false, target: "", user };
  if (resource.type === "table") {
    const [db] = await getDatabaseCatalog({ supabase }, [resource.databaseId]);
    const table = db?.tables.find((t) => t.id === resource.tableId);
    if (!db || !table) throw new Error("NOT_AUTHORIZED");
    requirePlatformAccess(
      claims,
      "admin",
      write ? "editor" : "user",
      db.workspaceId,
    );
    const { workspaceAdmin } = getDatabaseRowAccess(db.workspaceId, claims);
    return {
      external: source !== db.workspaceId,
      table: { database: db.name, name: table.name },
      target: db.name + " / " + table.name,
      user,
      workspaceAdmin,
    };
  }
  const { workspaceId, documentRepositoryId, path } = resource;
  requirePlatformAccess(
    claims,
    "admin",
    write ? "editor" : "user",
    workspaceId,
  );
  await requireStorageAccess(
    { documentRepositoryId, type: "documentRepository", workspaceId },
    write ? "write" : "read",
    { authenticatedClaims: claims, supabase },
  );
  const repo = await getDocumentRepositoryById(documentRepositoryId, {
    supabase,
  });
  return {
    external: source !== workspaceId,
    target: repo.name + " /" + path,
    user,
  };
}

function approvalMode(
  resource: SdkResource,
  write: boolean,
  external: boolean,
  enabled: boolean,
): SdkApproval["mode"] | undefined {
  if (write && resource.access === "ask") return "ask";
  if (enabled) return;
  if (write) return "auto";
  if (resource.type === "user") return "profile";
  return external ? "external" : undefined;
}

// Only the parent sees these cells. Read a single row from the authorized
// table, never following links or exposing the grid's lock information.
async function previewRow(
  resource: Extract<SdkResource, { type: "table" }>,
  request: Extract<
    SdkRequest,
    { op: "table.create" | "table.update" | "table.delete" }
  >,
  supabase: SupabaseClient,
  userId: string,
  workspaceAdmin = false,
) {
  const table = await getDatabaseTableDefinition(resource, {
    supabase,
  });
  const { columns } = table;
  const { editorRead, editorWrite } = accessModesForTable(table);
  if (!workspaceAdmin && (editorRead === "none" || editorWrite === "none"))
    return;
  const writable =
    !workspaceAdmin && table.rowAccess
      ? createRowWriter(table, userId)
      : undefined;
  let proposed: Record<string, CellValue> = {};
  if ("values" in request) {
    try {
      // Apply the same defaults and validation as the actual write.
      proposed = validateCells(
        columns,
        request.values,
        request.op === "table.create",
      );
    } catch (error) {
      if (error instanceof Error && error.message === "DATABASE_INVALID_CELL")
        return;
      throw error;
    }
  }
  let current: DatabaseRow = {
    id: "",
    owner: { name: "", userId },
    values: {},
  };
  if ("rowId" in request) {
    const [row] = await getDatabaseRowPage(
      resource.tableId,
      {
        limit: 1,
        offset: 0,
        // The signed session may predate a workspace role change.
        ownerId: editorRead === "own" && !workspaceAdmin ? userId : undefined,
        ...(writable && usesRowOwner(table) && { includeOwner: true }),
        rowId: request.rowId,
      },
      { supabase },
    );
    if (!row || row.canWrite === false || (writable && !writable(row))) return;
    current = row;
  }
  if (
    writable &&
    request.op !== "table.delete" &&
    !writable({
      ...current,
      values: { ...current.values, ...proposed },
    })
  )
    return;
  const cells: SdkRowPreview = [];
  for (const { id, name, type } of columns) {
    const value = current.values[id] ?? null;
    const next = proposed[id];
    if (next !== undefined) cells.push({ name, next, type, value });
    else if (
      value !== null &&
      value !== "" &&
      !(Array.isArray(value) && !value.length)
    )
      cells.push({ name, type, value });
  }
  return { cells, review: { columns, values: current.values } };
}

type Audit = {
  operation?: SdkRequest["op"] | "session.renew";
  repositoryId?: string;
  details: SdkDetails;
  folder?: string;
};

function accessDenied(error: unknown) {
  return (
    error instanceof Error &&
    (error.message === "NOT_AUTHORIZED" ||
      error.message === "STORAGE_NOT_AUTHORIZED")
  );
}

async function renew(
  { id, key, subscriptions }: z.infer<typeof renewal>,
  audit: Audit,
) {
  audit.operation = "session.renew";
  audit.details.count = subscriptions.length;
  const supabase = await createSupabaseServerClient();
  try {
    const preview = await resolveHtmlSdk(id, key, supabase, "renew");
    if (!preview) return expired;
    const { sdk, resources, storage } = preview;
    audit.repositoryId = storage.documentRepositoryId;
    const viewer = await getAuthorizationUser();
    if (viewer.user.id !== sdk.userId) return expired;
    requirePlatformAccess(viewer.claims, "admin", "user", storage.workspaceId);
    // Losing access to one target must not interrupt independent listeners.
    // Rechecking never prompts for or confers a new grant.
    const refused: string[] = [];
    for (const alias of new Set(subscriptions)) {
      const resource = Object.hasOwn(resources, alias)
        ? resources[alias]
        : undefined;
      if (!resource || resource.type === "user") {
        refused.push(alias);
        continue;
      }
      try {
        const { external } = await authorize(
          resource,
          storage.workspaceId,
          false,
          supabase,
          viewer,
        );
        if (external && !sdk.enabled.has("read:" + alias)) refused.push(alias);
      } catch (error) {
        if (!accessDenied(error)) throw error;
        refused.push(alias);
      }
    }
    const expires = preview.renew();
    if (!expires) return expired;
    return { denied: refused, expires, kind: "renewed" as const };
  } catch (error) {
    if (accessDenied(error)) return denied;
    throw error;
  }
}

// The parent may display table names and write previews. Keep this data
// outside the server audit and the SDK value sent through the message port.
type ParentReply = Reply & { table?: SdkTableLog };

async function dispatch(
  { id, key, payload, confirmation, reject }: z.infer<typeof invocation>,
  audit: Audit,
): Promise<ParentReply> {
  let request: SdkRequest;
  try {
    request = sdkRequest.parse(JSON.parse(payload));
  } catch {
    return { error: "INVALID_REQUEST", kind: "error" };
  }
  audit.operation = request.op;
  audit.details = requestDetails(request);
  const supabase = await createSupabaseServerClient();
  const preview = await resolveHtmlSdk(id, key, supabase);
  if (!preview || !preview.storage.workspaceId) return expired;
  const { resources, sdk } = preview;
  audit.repositoryId = preview.storage.documentRepositoryId;
  const alias = request.resource;
  const resource = Object.hasOwn(resources, alias)
    ? resources[alias]
    : undefined;
  const write = !isRead(request.op);
  // A refused write still needs to explain the manifest limit. Record target
  // identifiers only after the user has passed the resource checks.
  if (resource) audit.details.access = resource.access;
  if (
    !resource ||
    (write && resource.access === "read") ||
    !request.op.startsWith(
      resource.type === "folder" ? "files." : resource.type + ".",
    )
  )
    return denied;
  const viewer = await getAuthorizationUser();
  if (viewer.user.id !== sdk.userId) return expired;
  const authorized = await authorize(
    resource,
    preview.storage.workspaceId,
    write,
    supabase,
    viewer,
  );
  const { target, external, user } = authorized;
  const table: SdkTableLog | undefined = authorized.table;
  Object.assign(audit.details, targetDetails(resource));
  if (resource.type === "folder") audit.folder = resource.path || "/";
  const scope = (write ? "write:" : "read:") + alias;
  const mode = approvalMode(resource, write, external, sdk.enabled.has(scope));
  if (!mode && (confirmation || reject)) return denied;
  let review: RowReview | undefined;
  if (
    resource.type === "table" &&
    (request.op === "table.create" ||
      request.op === "table.update" ||
      request.op === "table.delete")
  ) {
    const preview = await previewRow(
      resource,
      request,
      supabase,
      user.id,
      authorized.workspaceAdmin,
    );
    if (!preview || !table) return denied;
    review = preview.review;
    table.row = preview.cells;
    table.columns = preview.cells
      .filter(({ next }) => request.op === "table.delete" || next !== undefined)
      .map(({ name }) => name);
  }
  // Never interpret a frame-supplied flag as consent. Only the parent receives
  // a challenge. Consume it synchronously, once, for this exact operation.
  if (mode) {
    const row = table?.row;
    // Rebuild the preview on confirmation so a change to the row or its
    // column labels invalidates the previous decision.
    const digest = createHash("sha256")
      .update(JSON.stringify([payload, target, mode, row, review]))
      .digest("hex");
    if (!confirmation && !reject) {
      const token = crypto.randomUUID();
      sdk.pending = { digest, expires: Date.now() + 120000, id: token };
      return {
        confirmation: token,
        kind: "approval",
        mode,
        request,
        resource,
        row,
        table,
        target,
      };
    }
    const challenge = sdk.pending;
    if (
      !challenge ||
      challenge.id !== confirmation ||
      challenge.digest !== digest ||
      challenge.expires <= Date.now()
    )
      return denied;
    delete sdk.pending;
    if (reject) return denied;
    if (mode !== "ask") sdk.enabled.add(scope);
  }
  if (preview.expires <= Date.now()) return expired;
  if (resource.type === "user")
    return {
      kind: "result",
      value: await readProfile(resource, user, supabase),
    };
  // Only the trusted host receives the snapshot. Read it before the rows
  // to avoid overlooking changes committed while the page is assembled.
  const observed =
    resource.type === "table" && !write
      ? {
          databaseId: resource.databaseId,
          revision: await getDatabaseVisibleRevision(
            resource.databaseId,
            { supabase },
            resource.tableId,
          ),
          tableId: resource.tableId,
        }
      : undefined;
  if (request.op === "table.subscribe" || request.op === "files.subscribe")
    return { kind: "subscribed", observed, resource, table };
  const value =
    resource.type === "table"
      ? await executeTable(tableRequestSchema.parse(request), resource, review)
      : await executeFiles(
          filesRequestSchema.parse(request),
          resource,
          supabase,
        );
  if (
    table &&
    request.op === "table.list" &&
    value &&
    typeof value === "object" &&
    "columns" in value
  )
    table.columns = value.columns.map(({ name }) => name);
  Object.assign(audit.details, resultDetails(request, value));
  return { kind: "result", observed, table, value };
}

export async function dispatchSdk(input: z.infer<typeof sdkInput>): Promise<
  (Reply | Awaited<ReturnType<typeof renew>>) & {
    details: SdkDetails;
    table?: SdkTableLog;
  }
> {
  const started = Date.now();
  const audit: Audit = { details: {} };
  let outcome = "FAILED";
  try {
    const reply =
      "subscriptions" in input
        ? await renew(input, audit)
        : await dispatch(input, audit);
    outcome = reply.kind === "error" ? reply.error : reply.kind;
    const details = audit.folder
      ? { ...audit.details, folder: audit.folder }
      : audit.details;
    return { ...reply, details };
  } finally {
    // Omit paths, preview URLs, personal values, raw inputs and results.
    const { operation, repositoryId, details } = audit;
    // eslint-disable-next-line no-console -- Structured server audit for the preview's request ID.
    console.info(
      "schornai-sdk",
      JSON.stringify({
        details,
        durationMs: Date.now() - started,
        operation,
        outcome,
        repositoryId,
        requestId: input.requestId,
      }),
    );
  }
}
