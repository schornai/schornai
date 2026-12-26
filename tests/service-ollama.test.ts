import { createHash } from "node:crypto";
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import {
  configSchema,
  loadConfig,
  type Context,
} from "../packages/service/src/config.ts";
import {
  ollamaConfiguration,
  prepareOllama,
  waitForOllama,
} from "../packages/service/src/ollama.ts";
import {
  installOllamaModel,
  verifyOllamaModels,
} from "../packages/service/src/ollamaModels.ts";
import { serviceCommands } from "../packages/service/src/serviceCommands.ts";
import {
  getOllamaVersionWarning,
  OLLAMA_BUNDLED_VERSION,
} from "../packages/utils/src/ollamaVersion.ts";

const roots: string[] = [];
const signal = new AbortController().signal;
const checksum = (data: string) =>
  createHash("sha256").update(data).digest("hex");
const path = [
  "manifests",
  "registry.ollama.ai",
  "library",
  "example",
  "latest",
];

afterEach(async () => {
  for (const root of roots.splice(0))
    await rm(root, { recursive: true, force: true });
});

async function fixture(services = ["core", "ollama"]) {
  const root = await mkdtemp(join(tmpdir(), "service-ollama-"));
  roots.push(root);
  const models = join(root, "mac/models");
  const legacy = join(root, "ollama/models");
  const context: Context = {
    config: configSchema.parse({
      version: 1,
      id: "00000000-0000-4000-8000-000000000001",
      services,
    }),
    root,
    configPath: join(root, "config.json"),
    environment: { OLLAMA_MODELS: models },
  };
  return { context, models, legacy, log: vi.fn() };
}

async function model(root: string, weights = "original", segments = path) {
  const digest = checksum(weights);
  const content = JSON.stringify({
    config: { size: weights.length, digest: "sha256:" + digest },
    layers: [],
  });
  const file = join(root, ...segments);
  const blobs = join(root, "blobs");
  const blob = join(blobs, `sha256-${digest}`);
  await mkdir(dirname(file), { recursive: true });
  await mkdir(blobs, { recursive: true });
  await writeFile(file, content);
  await writeFile(blob, weights);
  return {
    file,
    blob,
    blobs,
    content,
    entry: { name: "example:latest", digest: checksum(content) },
  };
}

const refused = () =>
  new TypeError("fetch failed", { cause: { code: "ECONNREFUSED" } });

it.each([
  ["0.9.9", "older"],
  ["v0.40.24", "older"],
  ["0.40.25-rc1", "older"],
  ["0.40.25", undefined],
  ["v0.40.25+metal", undefined],
  ["0.40.100", undefined],
  ["0.41.0", undefined],
  ["1.0.0", undefined],
  ["dev", "unknown"],
  [undefined, "unknown"],
])("compares the external version %s numerically", (current, kind) => {
  expect(getOllamaVersionWarning(current, "0.40.25")?.kind).toBe(kind);
});

it("disables Ollama for a Core without the role or an explicit endpoint", async () => {
  const { context, log } = await fixture(["core"]);
  const runtime = await prepareOllama(context, log, signal);
  expect(fetch).not.toHaveBeenCalled();
  expect(runtime).toMatchObject({
    enabled: false,
    external: false,
    models: undefined,
  });
  const { compose, native } = serviceCommands(context, runtime);
  expect(native).toEqual([]);
  expect(compose[0]?.spec.env).toMatchObject({
    OLLAMA_ENABLED: "false",
    OLLAMA_EXTERNAL: "false",
    OLLAMA_MODEL_DIRECTORY: join(context.root, "ollama/unavailable"),
  });
});

it("selects the Mac user store for installed roles, keeping development and Linux isolated", async () => {
  const { context, legacy } = await fixture();
  delete context.environment.OLLAMA_MODELS;
  const platform = vi
    .spyOn(process, "platform", "get")
    .mockReturnValue("darwin");
  expect(ollamaConfiguration(context).models).toBe(
    join(homedir(), ".ollama/models"),
  );
  platform.mockReturnValue("linux");
  expect(ollamaConfiguration(context).models).toBe(legacy);
  platform.mockReturnValue("darwin");
  context.config.development = { workspace: context.root };
  expect(ollamaConfiguration(context).models).toBe(legacy);
  context.environment.OLLAMA_HOST = "0.0.0.0:11435";
  expect(ollamaConfiguration(context)).toMatchObject({
    hostUrl: "http://127.0.0.1:11435",
    containerUrl: "http://host.docker.internal:11435",
  });
  context.environment.OLLAMA_HOST = "http://[::]";
  expect(ollamaConfiguration(context)).toMatchObject({
    hostUrl: "http://[::1]:11434",
    containerUrl: "http://host.docker.internal:11434",
  });
});

it("treats docker.env as an explicit endpoint with or without the Ollama role", async () => {
  const { context, log } = await fixture(["core"]);
  vi.stubEnv("OLLAMA_URL", undefined);
  await writeFile(context.configPath, JSON.stringify(context.config));
  await writeFile(
    join(context.root, "docker.env"),
    "OLLAMA_URL=http://mac.lan:11434/\n",
  );
  const config = await loadConfig(context.configPath);
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ version: "0.1.1" }));
  const remote = await prepareOllama(config, log, signal);
  expect(remote).toMatchObject({
    enabled: true,
    external: true,
    hostUrl: "http://mac.lan:11434",
    models: undefined,
    ollamaVersionWarning: {
      kind: "older",
      current: "0.1.1",
      bundled: OLLAMA_BUNDLED_VERSION,
    },
  });
  config.config.endpoints.ollama = "https://service.test/ollama/";
  config.config.services.push("ollama");
  vi.mocked(fetch).mockRejectedValueOnce(refused());
  const unavailable = await prepareOllama(config, log, signal);
  const plan = serviceCommands(config, unavailable);
  expect(plan.native).toEqual([]);
  expect(plan.compose[0]?.spec.env).toMatchObject({
    OLLAMA_EXTERNAL: "true",
    OLLAMA_ENABLED: "true",
    OLLAMA_URL: "https://service.test/ollama",
  });
  expect(unavailable.ollamaVersionWarning?.kind).toBe("unknown");
});

it("shares an endpoint from only one app with all Core processes", async () => {
  const { context } = await fixture(["core"]);
  context.config.development = { workspace: context.root };
  context.developmentEnvironments = {
    realtime: { OLLAMA_URL: "http://localhost:11500" },
  };
  const { native } = serviceCommands(context);
  expect(native.map((c) => c.name)).toEqual(["web", "realtime"]);
  for (const command of native)
    expect(command.env).toMatchObject({
      OLLAMA_URL: "http://localhost:11500",
      OLLAMA_ENABLED: "true",
      OLLAMA_EXTERNAL: "true",
      OLLAMA_BUNDLED_VERSION,
    });
});

it("reuses a running Ollama, verifies the active store and imports missing legacy tags once", async () => {
  const { context, legacy, models, log } = await fixture();
  const current = await model(models);
  const extra = [...path.slice(0, -2), "another", "v1"];
  const old = await model(legacy, "existing Box model", extra);
  const conflict = await model(legacy, "different");
  const query = vi
    .mocked(fetch)
    .mockImplementation(async (url) =>
      String(url).endsWith("/api/version")
        ? Response.json({ version: OLLAMA_BUNDLED_VERSION })
        : Response.json({ models: [current.entry] }),
    );
  const runtime = await prepareOllama(context, log, signal);
  expect(runtime).toMatchObject({
    enabled: true,
    external: true,
    models,
    ollamaStorageWarning: "migration",
  });
  expect(runtime.ollamaVersionWarning).toBeUndefined();
  const plan = serviceCommands(context, runtime);
  expect(plan.native).toEqual([]);
  expect(plan.compose[0]?.spec.env).toMatchObject({
    OLLAMA_URL: "http://host.docker.internal:11434",
    OLLAMA_ENABLED: "true",
    OLLAMA_EXTERNAL: "true",
    OLLAMA_MODEL_DIRECTORY: models,
  });
  expect(await readFile(current.file, "utf8")).toBe(current.content);
  expect(await readFile(conflict.file, "utf8")).toBe(conflict.content);
  expect(await readFile(join(models, ...extra), "utf8")).toBe(old.content);
  expect(await readFile(old.file, "utf8")).toBe(old.content);
  expect(query).toHaveBeenCalledTimes(2);
  await rm(join(models, ...extra));
  await prepareOllama(context, log, signal);
  await expect(readFile(join(models, ...extra))).rejects.toMatchObject({
    code: "ENOENT",
  });
});

it.each([
  "empty",
  "invalid",
  "unreachable",
  "different",
  "symlink",
  "http",
  "missing",
])("refuses an unverified external model store (%s)", async (scenario) => {
  const { context, models, legacy, log } = await fixture();
  const { entry, file } = await model(models);
  await model(legacy);
  if (scenario === "symlink") {
    await rm(file);
    await symlink(join(legacy, ...path), file);
  }
  if (scenario === "missing") await rm(file);
  if (scenario === "different") entry.digest = "wrong";
  vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 404 }));
  if (scenario === "unreachable")
    vi.mocked(fetch).mockRejectedValueOnce(new Error("offline"));
  else
    vi.mocked(fetch).mockResolvedValueOnce(
      scenario === "http"
        ? new Response(null, { status: 503 })
        : Response.json(
            scenario === "invalid"
              ? {}
              : { models: scenario === "empty" ? [] : [entry] },
          ),
    );
  const runtime = await prepareOllama(context, log, signal);
  expect(runtime).toMatchObject({
    external: true,
    models: undefined,
    ollamaStorageWarning: "unverified",
    ollamaVersionWarning: { kind: "unknown" },
  });
  expect(serviceCommands(context, runtime).native).toEqual([]);
  expect(await readdir(join(context.root, "ollama"))).toEqual(["models"]);
});

it("permits an empty external store only for an explicitly selected and empty manifest directory", async () => {
  const { context, models, legacy, log } = await fixture();
  const old = await model(legacy);
  await mkdir(join(models, "manifests"), { recursive: true });
  vi.mocked(fetch)
    .mockResolvedValueOnce(Response.json({ models: [] }))
    .mockResolvedValueOnce(Response.json({ version: OLLAMA_BUNDLED_VERSION }))
    .mockResolvedValueOnce(Response.json({ models: [] }));
  expect(await verifyOllamaModels("http://test", models, signal, false)).toBe(
    false,
  );
  const runtime = await prepareOllama(context, log, signal);
  expect(runtime.models).toBe(models);
  expect(await readFile(join(models, ...path), "utf8")).toBe(old.content);
});

it("runs the bundled server on a refused connection and waits for readiness before Core", async () => {
  const { context, models, log } = await fixture();
  vi.useFakeTimers({ fakeNodeBuiltins: true });
  const binary = join(context.root, "bin/ollama/ollama");
  await mkdir(dirname(binary), { recursive: true });
  await writeFile(binary, "fixture");
  vi.mocked(fetch)
    .mockRejectedValueOnce(refused())
    .mockRejectedValueOnce(refused())
    .mockResolvedValueOnce(Response.json({ version: OLLAMA_BUNDLED_VERSION }));
  const runtime = await prepareOllama(context, log, signal);
  expect(runtime).toMatchObject({ enabled: true, external: false, models });
  expect(serviceCommands(context, runtime).native[0]).toMatchObject({
    name: "ollama",
    command: binary,
    args: ["serve"],
    env: { OLLAMA_MODELS: models },
  });
  const ready = waitForOllama(runtime, signal);
  await vi.advanceTimersByTimeAsync(500);
  await expect(ready).resolves.toBe(true);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(fetch).toHaveBeenCalledTimes(3);
});

it("bounds a failed startup probe and preserves shutdown cancellation", async () => {
  const { context, log } = await fixture();
  vi.useFakeTimers({ fakeNodeBuiltins: true });
  vi.mocked(fetch).mockRejectedValue(refused());
  const runtime = ollamaConfiguration(context);
  const ready = waitForOllama(runtime, signal);
  await vi.advanceTimersByTimeAsync(20_000);
  await expect(ready).resolves.toBe(false);
  const controller = new AbortController();
  controller.abort();
  await expect(
    prepareOllama(context, log, controller.signal),
  ).rejects.toMatchObject({ name: "AbortError" });
});

it("keeps successfully migrated models deleted during a later retry", async () => {
  const { context, models, legacy, log } = await fixture();
  const old = await model(legacy);
  const other = [...path.slice(0, -1), "partial"];
  const partial = await model(legacy, "incomplete", other);
  await rm(partial.blob);
  vi.mocked(fetch).mockRejectedValue(refused());
  expect((await prepareOllama(context, log, signal)).ollamaStorageWarning).toBe(
    "migration",
  );
  await rm(join(models, ...path));
  await model(legacy, "incomplete", other);
  await prepareOllama(context, log, signal);
  expect(await readFile(old.file, "utf8")).toBe(old.content);
  expect(await readFile(join(models, ...other), "utf8")).toBe(partial.content);
  await expect(readFile(join(models, ...path))).rejects.toMatchObject({
    code: "ENOENT",
  });
});

it.each(["digest", "size", "existing", "symlink", "directory"])(
  "never activates an invalid XRAG model (%s)",
  async (scenario) => {
    const { legacy, models } = await fixture();
    const data = await model(legacy);
    await mkdir(models, { recursive: true });
    if (scenario === "digest") await writeFile(data.blob, "modified");
    if (scenario === "size") await writeFile(data.blob, "short");
    if (scenario === "existing") {
      await mkdir(join(models, "blobs"));
      await writeFile(data.blob.replace(legacy, models), "bad");
    }
    if (scenario === "symlink")
      await symlink(join(legacy, "manifests"), join(models, "manifests"));
    if (scenario === "directory") {
      await rm(data.file);
      await mkdir(data.file);
    }
    await expect(
      installOllamaModel(models, path, data.file, data.blobs, signal),
    ).rejects.toThrow();
    if (scenario !== "symlink")
      await expect(readFile(join(models, ...path))).rejects.toMatchObject({
        code: "ENOENT",
      });
  },
);
