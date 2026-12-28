import { importedOllamaLocation } from "xrag/ollamaModelLocation";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { installOllamaModel } from "./ollamaModels.ts";
import { isDeepStrictEqual } from "node:util";
import {
  distributionSchema,
  artifactTargets,
  artifactSchema,
  catalogSchema,
  xragSchema,
  type Artifact,
} from "xrag/schema";
import { extractArchive } from "xrag/archive";
import { latestSetupFor, setupMatches, compareSetupReleases } from "xrag/setup";
import type { Context } from "./config.ts";
import { writeJson } from "./files.ts";
import type { Log } from "./log.ts";
import { run } from "./process.ts";
import { activateArtifactDirectory } from "./activateArtifactDirectory.ts";
import {
  artifactLimits,
  cleanArtifactCache,
  downloadArtifact,
  requireArtifactSpace,
} from "./artifactDownload.ts";

export function needsArtifact(artifact: Artifact, services: string[]) {
  if (
    artifact.xrag.xrag_type === "setup" &&
    !setupMatches(artifact, process.platform, process.arch)
  )
    return false;
  return artifactTargets(artifact.xrag).some(
    (target) => target === "service" || services.includes(target),
  );
}
async function install(
  artifact: Artifact,
  directory: string,
  context: Context,
  log: Log,
  signal: AbortSignal,
  ollamaModels?: string,
) {
  const { root } = context;
  const xrag = distributionSchema.parse(artifact.xrag);
  switch (xrag.xrag_type) {
    case "setup":
      await run(
        {
          name: "setup",
          command: "bash",
          args: [join(directory, "setup.sh")],
          cwd: directory,
          env: {
            // Keep file-based settings out of the process environment: the
            // installer and replacement daemon must reread updated docker.env.
            ...process.env,
            SCHORNAI_HOME: root,
            SCHORNAI_CONFIG: context.configPath,
            SCHORNAI_SERVICE_UPDATE: "1",
          },
        },
        log,
        signal,
      );
      return true;
    case "mlxWhisperModel": {
      if (!artifact.fileSystemIdentifier)
        throw new Error("Missing shared model filesystem identifier");
      const models = join(root, "mlx/whisper/models");
      await mkdir(models, { recursive: true });
      const target = join(models, artifact.fileSystemIdentifier);
      await writeJson(join(directory, "model.json"), {
        identifier: xrag.meta.identifier,
      });
      await activateArtifactDirectory(directory, target);
      return true;
    }
    case "ollamaModel": {
      if (!ollamaModels) throw new Error("OLLAMA_MODELS_UNAVAILABLE");
      await installOllamaModel(
        ollamaModels,
        importedOllamaLocation(xrag).manifest,
        join(directory, "manifest.json"),
        join(directory, "blobs"),
        signal,
      );
      return false;
    }
    case "files": {
      const target = join(root, "assets", xrag.name, artifact.id);
      await mkdir(join(root, "assets", xrag.name), { recursive: true });
      await activateArtifactDirectory(directory, target);
      return false;
    }
  }
}

export async function syncArtifacts(
  context: Context,
  log: Log,
  signal: AbortSignal,
  hooks: {
    ollamaModels?: () => string | undefined;
    beforeInstall: () => Promise<void>;
    afterInstall: (restart: boolean) => Promise<void>;
  },
) {
  const sharing = context.config.sharing;
  if (!sharing) return;
  const token = context.environment[sharing.tokenEnv];
  if (!token || token.length < 32)
    throw new Error(
      "Sharing requires a SERVICE_API_TOKEN of at least 32 characters",
    );
  const headers = { Authorization: `Bearer ${token}` };
  const serviceUrl = `${sharing.url.replace(/\/$/, "")}/api/service`;
  const base = `${serviceUrl}/artifacts`;
  const limits = artifactLimits(context.config);
  // Offline retries must also enforce retention before contacting the catalog.
  const cache = await cleanArtifactCache(context.root, limits);
  const stateFile = join(context.root, "service-artifacts.json");
  const releaseFile = join(context.root, "service-release.json");
  const releaseSchema = artifactSchema.pick({ id: true, createdAt: true });
  let release: ReturnType<typeof releaseSchema.parse> | undefined;
  try {
    release = releaseSchema.parse(
      JSON.parse(await readFile(releaseFile, "utf8")),
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  let installed: Record<string, string> = {};
  try {
    installed = JSON.parse(await readFile(stateFile, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  let offset: number | null = 0;
  const all: Artifact[] = [];
  while (offset !== null) {
    const response = await fetch(`${base}?offset=${offset}`, {
      headers,
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
    });
    if (!response.ok)
      throw new Error(`Catalog unavailable (HTTP ${response.status})`);
    const page = catalogSchema.parse(await response.json());
    all.push(...page.artifacts);
    if (page.nextOffset !== null && page.nextOffset <= offset)
      throw new Error("Invalid catalog pagination");
    offset = page.nextOffset;
  }
  all.sort(
    (a, b) =>
      a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );
  const latestSetup = latestSetupFor(all, process.platform, process.arch);
  let failed = 0;
  let refreshOllama = false;
  for (const artifact of all) {
    if (
      artifact.deletedAt ||
      (context.config.development && artifact.xrag.xrag_type === "setup") ||
      installed[artifact.id] ||
      (artifact.xrag.xrag_type === "setup" &&
        (artifact.id !== latestSetup?.id ||
          (release && compareSetupReleases(artifact, release) < 0))) ||
      !needsArtifact(artifact, context.config.services)
    )
      continue;
    signal.throwIfAborted();
    const ollamaModels =
      artifact.xrag.xrag_type === "ollamaModel"
        ? hooks.ollamaModels?.()
        : undefined;
    if (artifact.xrag.xrag_type === "ollamaModel" && !ollamaModels) {
      log(
        "xrag",
        `Skipped ${artifact.name}: no verified local Ollama model directory`,
        "stderr",
      );
      continue;
    }
    const temporary = await mkdtemp(join(cache, "xrag-"));
    let paused = false;
    try {
      log("xrag", `Downloading ${artifact.name} (${artifact.xrag.xrag_type})`);
      const archive = await downloadArtifact(
        artifact,
        `${base}/${artifact.id}`,
        headers,
        cache,
        limits,
        signal,
      );
      const extracted = join(temporary, "payload");
      await mkdir(extracted, { mode: 0o700 });
      const inspected = await extractArchive(
        archive,
        extracted,
        artifact.id,
        signal,
        {
          limits,
          beforeExtract: async ({ extractedBytes, entryCount }) => {
            // Large payloads are consumed by rename, not copied a second time.
            await requireArtifactSpace(
              cache,
              extractedBytes + entryCount * 4096,
              limits,
              archive,
            );
          },
        },
      );
      if (!isDeepStrictEqual(inspected.xrag, xragSchema.parse(artifact.xrag)))
        throw new Error("Catalog metadata differs from archive");
      if (artifact.xrag.xrag_type === "setup") {
        // Persist the forward-only boundary before changing a runtime. Retrying
        // this release after a crash is allowed, falling back to an older one is not.
        release = releaseSchema.parse(artifact);
        await writeJson(releaseFile, release);
      }
      const disruptive = ["setup", "mlxWhisperModel"].includes(
        artifact.xrag.xrag_type,
      );
      if (disruptive) {
        await hooks.beforeInstall();
        paused = true;
      }
      // A server change during a large download can revoke file access.
      if (ollamaModels && hooks.ollamaModels?.() !== ollamaModels)
        throw new Error("Ollama model directory changed during download");
      const restart = await install(
        artifact,
        extracted,
        context,
        log,
        signal,
        ollamaModels,
      );
      if (artifact.xrag.xrag_type === "ollamaModel") refreshOllama = true;
      installed[artifact.id] = new Date().toISOString();
      await writeJson(stateFile, installed);
      await rm(archive, { force: true });
      log("xrag", `Installed ${artifact.name}`);
      if (paused) {
        paused = false;
        await hooks.afterInstall(
          restart && artifact.xrag.xrag_type === "setup",
        );
      }
    } catch (error) {
      failed++;
      log(
        "xrag",
        `Installation failed for ${artifact.name}: ${String(error)}`,
        "stderr",
      );
      // Leave failed artifacts retryable; independent model packages can still install.
    } finally {
      await rm(temporary, { recursive: true, force: true });
      if (paused && !signal.aborted) await hooks.afterInstall(false);
    }
  }
  if (refreshOllama && !signal.aborted) {
    // All manifests are visible now. A failed notification is not a failed
    // installation and must not cause another download of the same model.
    try {
      const result = await fetch(`${serviceUrl}/ollama`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "refresh" }),
        redirect: "error",
        // Allow for the realtime connection (10 s) and discovery (120 s).
        signal: AbortSignal.any([signal, AbortSignal.timeout(140_000)]),
      });
      if (!result.ok) throw new Error("Refresh failed");
    } catch {
      log(
        "xrag",
        "Ollama model installed. Refresh the model list manually.",
        "stderr",
      );
    }
  }
  return { failed };
}
