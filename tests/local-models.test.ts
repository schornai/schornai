import { createClient } from "@supabase/supabase-js";
import { expect, it, vi } from "vitest";
import type { SupabaseDatabase } from "../packages/database/src/_shared/_types";
import { getAIModels } from "../packages/database/src/aiModel/getAIModels";
import { getAIModelByOllamaIdentifier } from "../packages/database/src/aiModel/getAIModelByOllamaIdentifier";
import { getLocalModelStatus } from "../packages/database/src/aiModel/getLocalModelStatus";
import { getModelUsage } from "../packages/database/src/aiModel/getModelUsage";
import { ollamaProvider } from "../packages/realtime/src/localModels/ollama";
import { createLocalModelInventory } from "../packages/realtime/src/localModels/inventory";
import { database } from "./helpers/supabase";

const local = { name: "qwen:latest", digest: "one" };
const llm = {
  capabilities: ["completion", "vision", "thinking", "tools"],
  parameters: "temperature 1\nnum_ctx 4096",
  model_info: { "general.architecture": "qwen", "qwen.context_length": 32768 },
};
const refresh = { action: "refresh-local-models" } as const;
const remove = {
  action: "delete-local-model",
  id: "1",
  digest: "one",
} as const;

function setup(environment: NodeJS.ProcessEnv = {}) {
  const state = {
    tags: [local],
    show: new Map<string, unknown>([[local.name, llm]]),
    status: undefined as string | undefined,
    rows: [] as any[],
    online: true,
    version: "0.9.4",
    canDelete: true,
  };
  const dbFetch = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      const data = init?.body && JSON.parse(String(init.body));
      if (url.pathname.endsWith("/system_settings")) {
        if (data) state.status = data.value;
        return Response.json(state.status ? { value: state.status } : null);
      }
      expect(url.pathname).toMatch(/ai_models$/);
      if (init?.method === "POST") {
        state.rows.push({
          ...data,
          id: String(state.rows.length + 1),
          created_at: "2026-01-02T00:00:00Z",
        });
        return Response.json({});
      }
      const key = url.searchParams.get("id");
      const row = state.rows.find((item) => key === "eq." + item.id);
      if (init?.method === "PATCH") {
        expect(url.searchParams.get("config")).toEqual(
          "eq." + JSON.stringify(row.config),
        );
        expect(Object.keys(data).sort()).toEqual(["config", "type"]);
        Object.assign(row, data);
        return Response.json({ id: row.id });
      }
      if (url.searchParams.has("config->>ollamaIdentifier")) {
        expect(url.searchParams.get("config->>ollamaIdentifier")).toEqual(
          "in.(qwen:latest,qwen)",
        );
        return Response.json(state.rows[0]);
      }
      return Response.json(key ? row : state.rows);
    },
  );
  const supabase = createClient<SupabaseDatabase>(
    "https://db.test",
    "test-key",
    {
      global: { fetch: dbFetch },
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  const request = vi.fn(async (url: string, options: RequestInit) => {
    expect(options.redirect).toBe("error");
    expect(options.signal).toBeInstanceOf(AbortSignal);
    if (!state.online) return new Response("private", { status: 503 });
    if (url.endsWith("/api/tags")) return Response.json({ models: state.tags });
    if (url.endsWith("/api/version"))
      return Response.json({ version: state.version });
    const { model } = JSON.parse(String(options.body));
    if (url.endsWith("/api/show") && options.method === "POST")
      return Response.json(state.show.get(model) ?? null);
    if (
      url.endsWith("/api/delete") &&
      options.method === "DELETE" &&
      state.canDelete
    ) {
      state.tags = state.tags.filter((tag) => tag.name !== model);
      return Response.json({});
    }
    return new Response(null, { status: 400 });
  });
  vi.stubGlobal("fetch", request);
  const provider = ollamaProvider(
    {
      OLLAMA_URL: "http://ollama.test/",
      OLLAMA_BUNDLED_VERSION: "0.10.0",
      ...environment,
    },
    new AbortController().signal,
  );
  const inventory = createLocalModelInventory(provider, supabase);
  return { state, request, inventory, dbFetch, supabase, provider };
}

it("discovers once, preserves aliases and curated metadata, and refreshes changed digests only", async () => {
  const { inventory, state, request, supabase, dbFetch } = setup();
  const notified = vi.fn();
  inventory.changes.addEventListener("change", notified);
  await inventory.run(refresh);
  expect(inventory.identifiers()).toEqual(["qwen:latest", "qwen"]);
  expect(notified).toHaveBeenCalledOnce();
  expect(await getLocalModelStatus({ supabase })).toMatchObject({
    enabled: true,
    offline: false,
    warning: { kind: "older", current: "0.9.4", bundled: "0.10.0" },
  });
  expect(state.rows[0]).toMatchObject({
    identifier: local.name,
    name: local.name,
    type: "ollama_llm_v1",
    config: {
      ollamaIdentifier: local.name,
      contextSize: 4096,
      featureTools: true,
      featureVision: true,
      featureThinking: true,
      digest: "one",
      discovered: true,
      availability: "available",
    },
  });
  expect(
    (await getAIModelByOllamaIdentifier("qwen", { supabase })).identifier,
  ).toBe("qwen:latest");
  Object.assign(state.rows[0], { name: "My model", description: "user text" });
  request.mockClear();
  dbFetch.mockClear();
  await inventory.run(refresh);
  expect(request.mock.calls.map(([url]) => url)).toEqual([
    "http://ollama.test/api/tags",
    "http://ollama.test/api/version",
  ]);
  expect(dbFetch.mock.calls.some(([, init]) => init?.method === "PATCH")).toBe(
    false,
  );
  state.version = "0.11.0";
  state.tags = [{ ...local, digest: "sha256:two" }];
  state.show.set(local.name, {
    ...llm,
    capabilities: ["completion"],
    parameters: "",
  });
  await inventory.run(refresh);
  expect(state.rows).toHaveLength(1);
  expect(state.rows[0]).toMatchObject({
    id: "1",
    name: "My model",
    description: "user text",
    config: { digest: "two", contextSize: 32768, featureTools: false },
  });
  expect(await getLocalModelStatus({ supabase })).toEqual({
    enabled: true,
    offline: false,
  });
});

it("keeps unavailable and unsupported tags out of model selections, restores the same identity after a pull", async () => {
  const { inventory, state, supabase } = setup({ OLLAMA_EXTERNAL: "false" });
  const embedding = { name: "team/embed:v2", digest: "vec" };
  const unsupported = { name: "large:latest", digest: "large" };
  const cloud = { name: "remote:cloud", digest: "remote" };
  const info = (size: number) => ({
    capabilities: ["embedding"],
    model_info: {
      "general.architecture": "bert",
      "bert.context_length": 2048,
      "bert.embedding_length": size,
    },
  });
  state.tags = [embedding, unsupported, cloud];
  state.show.set(embedding.name, info(768));
  state.show.set(unsupported.name, info(4096));
  state.show.set(cloud.name, { ...llm, remote_host: "https://other.test" });
  await inventory.run(refresh);
  expect(inventory.identifiers()).toEqual([embedding.name]);
  expect((await getAIModels({ supabase })).map((m) => m.identifier)).toEqual([
    embedding.name,
  ]);
  const all = await getAIModels({ supabase, includeUnavailable: true });
  expect(all).toHaveLength(3);
  const original = state.rows.find((r) => r.identifier === embedding.name);
  expect(original).toMatchObject({
    type: "ollama_embedding_v1",
    config: { embeddingVectorSize: 768 },
  });
  state.tags = [];
  await inventory.run(refresh);
  expect(original.config.availability).toBe("missing");
  expect(inventory.identifiers()).toEqual([]);
  state.tags = [embedding];
  await inventory.run(refresh);
  expect(original.config.availability).toBe("available");
  expect(state.rows).toHaveLength(3);
  state.online = false;
  await expect(inventory.run(refresh)).rejects.toThrow(
    "LOCAL_MODEL_SYNC_FAILED",
  );
  expect(inventory.identifiers()).toEqual([]);
  expect(original.config.availability).toBe("offline");
  expect((await getLocalModelStatus({ supabase })).offline).toBe(true);
  expect(
    state.rows.filter((r) => r.config.availability === "missing"),
  ).toHaveLength(2);
});

it("leaves external models alone and never contacts a disabled runtime", async () => {
  const { inventory, request, state, supabase, provider } = setup({
    OLLAMA_ENABLED: "false",
  });
  state.rows.push(
    { name: "Chat", type: "external_llm_v1", config: { provider: "openai" } },
    {
      identifier: "old",
      type: "ollama_llm_v1",
      id: "old",
      config: { ollamaIdentifier: "qwen" },
    },
  );
  await inventory.run(refresh);
  expect(request).not.toHaveBeenCalled();
  expect(inventory.identifiers()).toEqual([]);
  expect(await getLocalModelStatus({ supabase })).toEqual({
    enabled: false,
    offline: false,
  });
  expect(await getAIModels({ supabase })).toHaveLength(1);
  await expect(inventory.run(remove)).rejects.toThrow("INVALID_LOCAL_MODEL");
  await expect(provider.list()).rejects.toThrow("DISABLED");
});

it("serializes refresh with deletion, checks the tag again and updates workers only after deletion", async () => {
  const { inventory, request, state } = setup();
  await Promise.all([inventory.run(refresh), inventory.run(remove)]);
  const deletes = request.mock.calls.filter(
    ([, init]) => init.method === "DELETE",
  );
  expect(deletes).toHaveLength(1);
  expect(deletes[0]![0]).toBe("http://ollama.test/api/delete");
  expect(JSON.parse(String(deletes[0]![1].body))).toEqual({
    model: local.name,
  });
  expect(state.rows[0].config.availability).toBe("missing");
  expect(inventory.identifiers()).toEqual([]);
  await expect(inventory.run(remove)).rejects.toThrow("INVALID_LOCAL_MODEL");
});

it("refuses stale confirmation, external changes and failed runtime deletion", async () => {
  const { inventory, request, state } = setup();
  await inventory.run(refresh);
  await expect(inventory.run({ ...remove, digest: "stale" })).rejects.toThrow(
    "INVALID_LOCAL_MODEL",
  );
  state.tags = [{ ...local, digest: "replaced" }];
  await expect(inventory.run(remove)).rejects.toThrow(
    "LOCAL_MODEL_SYNC_FAILED",
  );
  expect(request.mock.calls.every(([, init]) => init.method !== "DELETE")).toBe(
    true,
  );
  state.canDelete = false;
  await expect(
    inventory.run({ ...remove, digest: "replaced" }),
  ).rejects.toThrow("LOCAL_MODEL_SYNC_FAILED");
  expect(state.rows[0].config.availability).toBe("available");
});

it("preserves archive ids, short names and export restrictions across replacements", async () => {
  const { inventory, state } = setup();
  state.rows.push({
    id: "1",
    identifier: "archive",
    name: "Saved",
    type: "ollama_llm_v1",
    config: {
      ollamaIdentifier: "qwen",
      publishedDigest: "previous",
      publishedIdentifier: "private",
      digest: "previous",
    },
  });
  await inventory.run(refresh);
  expect(state.rows).toHaveLength(1);
  expect(state.rows[0]).toMatchObject({
    identifier: "archive",
    config: {
      ollamaIdentifier: "qwen",
      discovered: true,
      publishedIdentifier: "private",
    },
  });
  state.tags = [{ ...local, digest: "previous" }];
  await inventory.run(refresh);
  expect(state.rows[0].config.discovered).toBe(false);
});

it("isolates failed inspections, retries them on demand, and warns about unknown versions", async () => {
  const { inventory, state, supabase } = setup();
  state.version = "???";
  const bad = { name: "registry:4000/a/b:v2", digest: "broken" };
  state.tags = [local, bad];
  await expect(inventory.run(refresh)).rejects.toThrow(
    "LOCAL_MODEL_SYNC_FAILED",
  );
  expect(inventory.identifiers()).toEqual(["qwen:latest", "qwen"]);
  expect((await getLocalModelStatus({ supabase })).warning?.kind).toBe(
    "unknown",
  );
  state.show.set(bad.name, llm);
  await inventory.run(refresh);
  expect(inventory.identifiers()).toContain(bad.name);
});

it("reports affected agents, role overrides and repository indexes without leaking config", async () => {
  const { supabase } = database({
    ai_models: {
      data: {
        id: "model",
        type: "ollama_llm_v1",
        config: { ollamaIdentifier: "qwen:latest" },
      },
    },
    chatbots: {
      data: [
        { name: "A", model: "qwen" },
        {
          name: "B",
          overrides: [
            { modelIdentifierOverride: "qwen:latest", prompt: "private" },
          ],
        },
        { name: "C", model: "qwen:v2" },
        { name: "D", legacy: { roles: [{ model: { id: "model" } }] } },
      ],
    },
    databases: {
      data: [
        { name: "Docs", model: "qwen" },
        { name: "Old", legacy: "model" },
        { name: "Other", model: "other" },
      ],
    },
  });
  expect(await getModelUsage("model", { supabase: supabase as any })).toEqual({
    agents: ["A", "B", "D"],
    indexes: ["Docs", "Old"],
  });
});

it("keeps the previous embedding type if inspection fails after another tag is deleted", async () => {
  const { inventory, state } = setup();
  await inventory.run(refresh);
  state.rows.push({
    id: "second",
    identifier: "embed",
    type: "ollama_embedding_v1",
    config: {
      ollamaIdentifier: "embed",
      publishedDigest: "hash",
      embeddingVectorSize: 768,
    },
  });
  state.tags.push({ name: "embed:latest", digest: "hash" });
  await inventory.run(remove);
  expect(state.rows[1]).toMatchObject({
    type: "ollama_embedding_v1",
    config: { availability: "unsupported", embeddingVectorSize: 768 },
  });
  expect(inventory.identifiers()).toEqual([]);
});
