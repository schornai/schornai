import { beforeEach, expect, it, vi } from "vitest";
import {
  platformRegistry,
  type PlatformContext,
} from "../packages/realtime/src/platform/registry.ts";
import { addXRAGTools } from "../packages/realtime/src/platform/xragTools.ts";
import { database } from "./helpers/supabase.ts";
const calls = vi.hoisted(() => ({
  import: vi.fn(async () => ({
    workspaceId: "workspace",
    imported: [],
    publications: [],
  })),
  workspaces: vi.fn(async () => [{ id: "workspace" }]),
  notify: vi.fn(),
  export: vi.fn(),
  download: vi.fn(),
}));
vi.mock(
  "@schornio/aibox-realtime/documents/database/notifyDatabaseChange",
  () => ({
    notifyDatabaseChange: calls.notify,
  }),
);
vi.mock("@schornio/aibox-database/xrag/importXRAGTransfer", () => ({
  importXRAGTransfer: calls.import,
}));
vi.mock("@schornio/aibox-database/workspace/getWorkspaces", () => ({
  getWorkspaces: calls.workspaces,
}));
vi.mock("@schornio/aibox-database/xrag/exportXRAG", () => ({
  exportXRAG: calls.export,
}));
vi.mock("@schornio/aibox-database/xrag/getXRAGExportDownload", () => ({
  getXRAGExportDownload: calls.download,
}));
const input = {
  source: {
    path: "11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/archive.tar",
    digest: "a".repeat(64),
  },
  target: { workspaceId: "workspace" },
  confirmedRevisions: {},
};
function catalog(
  claims: PlatformContext["claims"],
  level: PlatformContext["level"],
  approvals?: PlatformContext["approvals"],
  overrides: {
    hasDatabaseMounts?: boolean;
    supabase?: object;
    supabaseServiceRole?: object;
    xragUploadUrls?: PlatformContext["xragUploadUrls"];
    xragDownloadUrl?: PlatformContext["xragDownloadUrl"];
  } = {},
) {
  const context = {
    claims,
    level,
    approvals,
    userId: "11111111-1111-4111-8111-111111111111",
    supabase: {},
    supabaseServiceRole: {},
    serverToken: "Worker token",
    websocketProvider: {},
    ...overrides,
  } as PlatformContext;
  const registry = platformRegistry(context);
  addXRAGTools(context, registry);
  return registry.tools;
}
beforeEach(() => vi.clearAllMocks());
it.each([true, false])(
  "supplies signed TUS settings for public or internal XRAG clients (public=%s)",
  async (external) => {
    const path = input.source.path.replace("archive.tar", "upload.xrag.tar");
    const token = "signed";
    const direct = "http://storage.test/storage/v1";
    const publicUrls = {
      url: "https://app.test/put",
      resumableEndpoint: "https://app.test/api/storage/upload/resumable/sign",
    };
    const bucket = {
      createSignedUploadUrl: vi
        .fn()
        .mockResolvedValue({ data: { signedUrl: direct + "/put", token } }),
    };
    const tool = catalog("admin", "admin", undefined, {
      supabaseServiceRole: { storage: { from: () => bucket } },
      xragUploadUrls: external ? () => publicUrls : undefined,
    }).find((tool) => tool.name === "platform_xrag_upload_url")!;
    vi.stubEnv("SUPABASE_URL", "http://storage.test");
    try {
      expect(await tool.execute({ path })).toEqual({
        path,
        token,
        url: external ? publicUrls.url : direct + "/put",
        resumable: {
          endpoint: external
            ? publicUrls.resumableEndpoint
            : direct + "/upload/resumable/sign",
          chunkSize: 6291456,
          headers: { "x-signature": token },
          metadata: {
            bucketName: "xrag-transfers",
            objectName: path,
            contentType: "application/x-tar",
          },
        },
      });
    } finally {
      vi.unstubAllEnvs();
    }
  },
);
it("offers XRAG operations only to workspace administrators and above", () => {
  expect(
    catalog([{ organization_id: "workspace", role: "editor" }], "editor"),
  ).toEqual([]);
  const tools = catalog(
    [{ organization_id: "workspace", role: "workspace-admin" }],
    "workspace",
  );
  expect(tools.map((tool) => tool.name)).toContain("platform_xrag_import");
  expect(tools.map((tool) => tool.name)).not.toContain(
    "platform_xrag_import_admin",
  );
});
it("attenuates even global administrators for the resource-only import tool", async () => {
  const tool = catalog("admin", "admin").find(
    (tool) => tool.name === "platform_xrag_import",
  )!;
  await tool.execute(input);
  expect(calls.import).toHaveBeenCalledWith(
    input,
    expect.objectContaining({
      notifyDatabaseChange: calls.notify,
      authenticated: {
        userId: "11111111-1111-4111-8111-111111111111",
        claims: [{ organization_id: "workspace", role: "workspace-admin" }],
      },
    }),
  );
});
it("retains global authorization only for the explicitly administrative import tool", async () => {
  const tool = catalog("admin", "admin").find(
    (tool) => tool.name === "platform_xrag_import_admin",
  )!;
  await tool.execute(input);
  expect(calls.import).toHaveBeenCalledWith(
    input,
    expect.objectContaining({
      notifyDatabaseChange: calls.notify,
      authenticated: {
        userId: "11111111-1111-4111-8111-111111111111",
        claims: "admin",
      },
    }),
  );
  expect(calls.workspaces).not.toHaveBeenCalled();
});
it("respects a global administrator's workspace ceiling and disabled admin tools", () => {
  expect(
    catalog("admin", "workspace").some(
      (tool) => tool.name === "platform_xrag_import_admin",
    ),
  ).toBe(false);
  expect(
    catalog("admin", "admin", {
      user: "auto",
      editor: "auto",
      workspace: "auto",
      admin: "off",
    }).some((tool) => tool.name === "platform_xrag_import_admin"),
  ).toBe(false);
});
it("validates the preview digest before invoking a mutation", async () => {
  const tool = catalog("admin", "admin").find(
    (tool) => tool.name === "platform_xrag_import",
  )!;
  await expect(
    tool.execute({ ...input, source: { path: input.source.path } }),
  ).rejects.toThrow();
  expect(calls.import).not.toHaveBeenCalled();
});

function modelPackageTools(modelType: string) {
  const packageId = "22222222-2222-4222-8222-222222222222";
  const selection = { kind: "model", id: "model" };
  const { supabase, builders } = database({
    ai_models: {
      data: {
        id: selection.id,
        name: "Model",
        type: modelType,
        config: { ollamaIdentifier: "example:latest" },
      },
    },
    xrag_packages: { data: [{ id: packageId, xrag_package_items: [] }] },
    xrag_package_items: {},
  });
  const tools = catalog(
    [{ organization_id: "workspace", role: "workspace-admin" }],
    "workspace",
    undefined,
    { supabase },
  );
  const choices = tools.find(
    (tool) => tool.name === "platform_xrag_related_objects",
  )!;
  const add = tools.find(
    (tool) => tool.name === "platform_xrag_saved_package_add",
  )!;
  return {
    packageId,
    getRelated: () => choices.execute(selection),
    addModel: () => add.execute({ packageId, selection }),
    upsert: builders.xrag_package_items!.upsert,
  };
}

it("allows a workspace administrator to select a registered local model directly", async () => {
  const model = modelPackageTools("ollama_llm_v1");
  await expect(model.getRelated()).resolves.toEqual([]);
  await model.addModel();
  expect(model.upsert).toHaveBeenCalledWith(
    [
      {
        package_id: model.packageId,
        resource_id: "model",
        kind: "model",
        name: "Model",
      },
    ],
    { onConflict: "package_id,kind,resource_id" },
  );
});

it("exports and packages an authorized database through the workspace tools", async () => {
  const packageId = "22222222-2222-4222-8222-222222222222";
  const selection = {
    kind: "database",
    id: "33333333-3333-4333-8333-333333333333",
  };
  const { supabase, builders } = database({
    workspace_databases: {
      data: [
        {
          id: selection.id,
          organization_id: "workspace",
          name: "Films",
          description: "",
        },
      ],
    },
    xrag_packages: { data: [{ id: packageId, xrag_package_items: [] }] },
    xrag_package_items: {},
  });
  const claims = [
    { organization_id: "workspace", role: "workspace-admin" as const },
  ];
  const service = database({
    xrag_resource_origins: {
      data: { origin_id: "films", workspace_id: "workspace" },
    },
  });
  const tools = catalog(claims, "workspace", undefined, {
    supabase,
    supabaseServiceRole: service.supabase,
  });
  const identity = tools.find(
    (tool) => tool.name === "platform_xrag_identity_get",
  )!;
  await expect(identity.execute(selection)).resolves.toEqual({
    globalId: "films",
  });
  const update = tools.find(
    (tool) => tool.name === "platform_xrag_identity_set",
  )!;
  await expect(
    update.execute({
      ...selection,
      expectedGlobalId: "changed",
      globalId: "new",
    }),
  ).rejects.toThrow("XRAG_IDENTITY_CHANGED");
  expect(service.builders.xrag_resource_origins!.update).not.toHaveBeenCalled();
  const related = tools.find(
    (tool) => tool.name === "platform_xrag_related_objects",
  )!;
  await expect(related.execute(selection)).resolves.toEqual([]);
  expect(supabase.from).toHaveBeenCalledWith("chatbots");
  const file = { name: "database-films.xrag.tar", url: "download" };
  calls.export.mockResolvedValue(file);
  const single = tools.find((tool) => tool.name === "platform_xrag_export")!;
  await expect(single.execute(selection)).resolves.toEqual(file);
  expect(calls.export).toHaveBeenCalledWith(
    selection,
    expect.objectContaining({
      authenticated: expect.objectContaining({ claims }),
    }),
  );
  const add = tools.find(
    (tool) => tool.name === "platform_xrag_saved_package_add",
  )!;
  await add.execute({ packageId, selection });
  expect(builders.xrag_package_items!.upsert).toHaveBeenCalledWith(
    [
      {
        kind: "database",
        resource_id: selection.id,
        package_id: packageId,
        name: "Films",
      },
    ],
    { onConflict: "package_id,kind,resource_id" },
  );
});

it("prevents scoped roles bypassing table grants through direct or saved exports", async () => {
  const { supabase } = database({
    ai_models: {
      data: {
        id: "example",
        name: "Model",
        type: "ollama_llm_v1",
        config: { ollamaIdentifier: "example:latest" },
      },
    },
  });
  const tools = catalog(
    "admin",
    "admin",
    {
      user: "auto",
      editor: "auto",
      workspace: "auto",
      admin: "auto",
    },
    { hasDatabaseMounts: true, supabase },
  );
  const find = (name: string) =>
    tools.find((tool) => tool.name === "platform_xrag_" + name)!;
  const selection = {
    kind: "database",
    id: "33333333-3333-4333-8333-333333333333",
  };
  const packageId = "22222222-2222-4222-8222-222222222222";
  for (const name of [
    "export",
    "related_objects",
    "identity_get",
    "identity_set",
  ]) {
    expect(JSON.stringify(find(name).inputSchema)).not.toContain('"database"');
    await expect(find(name).execute(selection)).rejects.toThrow();
  }
  await expect(
    find("saved_package_add").execute({ packageId, selection }),
  ).rejects.toThrow();
  await expect(
    find("saved_package_add").execute({
      packageId,
      selection: { kind: "agent", id: "agent" },
      related: [selection],
    }),
  ).rejects.toThrow();
  expect(calls.export).not.toHaveBeenCalled();
  await expect(
    find("related_objects").execute({ kind: "model", id: "example" }),
  ).resolves.toEqual([]);
  expect(find("saved_package_export").approval?.({ packageId })).toBe("ask");
  expect(find("export_download").approval?.({ jobId: packageId })).toBe("ask");
  expect(find("export").approval?.({ kind: "model", id: "model" })).toBe(
    "auto",
  );
});

it("rejects direct selection of an external API model before changing the package", async () => {
  const model = modelPackageTools("external_llm_v1");
  await expect(model.getRelated()).rejects.toThrow(
    "XRAG_MODEL_ARCHIVE_UNAVAILABLE",
  );
  await expect(model.addModel()).rejects.toThrow(
    "XRAG_MODEL_ARCHIVE_UNAVAILABLE",
  );
  expect(model.upsert).not.toHaveBeenCalled();
});

it("keeps export metadata and exposes a usable download URL for both kinds of export", async () => {
  const file = {
    name: "file.xrag.tar",
    path: "transfer/path",
    size: 50,
    url: "internal",
  };
  const xragPackage = { name: "package.xrag.tar", url: "internal" };
  calls.export.mockResolvedValue(file);
  calls.download.mockResolvedValue(xragPackage);
  const tools = catalog("admin", "admin", undefined, {
    xragDownloadUrl: () => "public",
  });
  const single = tools.find((tool) => tool.name === "platform_xrag_export")!;
  const saved = tools.find(
    (tool) => tool.name === "platform_xrag_export_download",
  )!;
  await expect(single.execute({ kind: "model", id: "model" })).resolves.toEqual(
    { ...file, url: "public" },
  );
  await expect(
    saved.execute({ jobId: "11111111-1111-4111-8111-111111111111" }),
  ).resolves.toEqual({ ...xragPackage, url: "public" });
  const native = catalog("admin", "admin").find(
    (tool) => tool.name === "platform_xrag_export",
  )!;
  await expect(native.execute({ kind: "model", id: "model" })).resolves.toEqual(
    file,
  );
});

it("requires agent consent for both import tools even when workspace and admin actions are automatic", () => {
  const tools = catalog("admin", "admin", {
    user: "auto",
    editor: "auto",
    workspace: "auto",
    admin: "auto",
  });
  for (const name of ["platform_xrag_import", "platform_xrag_import_admin"])
    expect(tools.find((tool) => tool.name === name)?.approval?.(input)).toBe(
      "ask",
    );
  for (const name of ["platform_xrag_inspect", "platform_xrag_preview"])
    expect(tools.find((tool) => tool.name === name)?.readOnly).toBe(false);
});

it("reports the caller's import status without reading or copying the archive", async () => {
  const rpc = vi.fn().mockResolvedValue({ data: "committed", error: null });
  const tool = catalog("admin", "workspace", undefined, {
    supabase: { rpc },
  }).find((t) => t.name === "platform_xrag_import_status")!;
  const uploadId = input.source.path.split("/")[1]!;
  expect(tool.readOnly).toBe(true);
  await expect(tool.execute({ uploadId })).resolves.toBe("committed");
  expect(rpc).toHaveBeenCalledWith("get_xrag_import_status", {
    p_upload_id: uploadId,
  });
});

it("queues large uploads once through the owner-scoped background inspection entry point", async () => {
  const rpc = vi.fn().mockResolvedValue({ data: null, error: null });
  const info = vi.fn().mockResolvedValue({
    data: { createdAt: new Date().toISOString() },
    error: null,
  });
  const upsert = vi.fn().mockResolvedValue({ error: null });
  const tools = catalog("admin", "admin", undefined, {
    supabase: { rpc, storage: { from: () => ({ info }) } },
    supabaseServiceRole: { from: () => ({ upsert }) },
  });
  const tool = tools.find((t) => t.name === "platform_xrag_inspect")!;
  const uploadId = input.source.path.split("/")[1]!;
  await expect(
    tool.execute({ source: input.source, background: true }),
  ).resolves.toEqual({ uploadId });
  expect(upsert).toHaveBeenCalledWith(
    expect.objectContaining({
      kind: "xrag.import.prepare",
      payload: expect.objectContaining({ source: input.source }),
    }),
    { onConflict: "id", ignoreDuplicates: true },
  );
  rpc.mockResolvedValue({ data: "inspecting", error: null });
  await expect(
    tool.execute({ source: input.source, background: true }),
  ).resolves.toEqual({ uploadId });
  expect(upsert).toHaveBeenCalledTimes(1);
  expect(info).toHaveBeenCalledTimes(1);
  await expect(
    tool.execute({
      source: {
        path: input.source.path.replace(/^.{36}/, crypto.randomUUID()),
      },
      background: true,
    }),
  ).rejects.toThrow("NOT_AUTHORIZED");
});
