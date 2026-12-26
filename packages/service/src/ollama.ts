import { mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import {
  getOllamaVersionWarning,
  OLLAMA_BUNDLED_VERSION,
  type OllamaWarnings,
} from "@schornio/aibox-package-utils/ollamaVersion";
import { resolveFrom, type Context } from "./config.ts";
import type { Log } from "./log.ts";
import { verifyOllamaModels } from "./ollamaModels.ts";

export type OllamaRuntime = OllamaWarnings & {
  enabled: boolean;
  external: boolean;
  hostUrl: string;
  containerUrl: string;
  models?: string;
};

const loopback = ["localhost", "127.0.0.1", "[::1]"];

/** One endpoint for both Core processes, including when only one development
 * app has an explicit URL. An endpoint never implicitly enables supervision. */
export function ollamaConfiguration(context: Context): OllamaRuntime {
  const { config, root, environment, developmentEnvironments } = context;
  const endpoint =
    config.endpoints.ollama ||
    environment.OLLAMA_URL ||
    developmentEnvironments?.realtime?.OLLAMA_URL ||
    developmentEnvironments?.web?.OLLAMA_URL;
  const local = config.services.includes("ollama");
  const enabled =
    local || (config.services.includes("core") && Boolean(endpoint));
  const bind = (local && environment.OLLAMA_HOST) || "127.0.0.1:11434";
  const url = new URL(
    endpoint || (bind.includes("://") ? bind : `http://${bind}`),
  );
  if (!endpoint && !url.port) url.port = "11434";
  if (url.hostname === "0.0.0.0") url.hostname = "127.0.0.1";
  if (url.hostname === "[::]") url.hostname = "[::1]";
  const hostUrl = url.toString().replace(/\/+$/, "");
  const onHost = loopback.includes(url.hostname);
  if (onHost)
    url.hostname = environment.AIBOX_DOCKER_HOST || "host.docker.internal";
  const models =
    local && !endpoint
      ? resolveFrom(root, environment.OLLAMA_MODELS || "ollama/models")
      : undefined;
  return {
    enabled,
    external: enabled && Boolean(endpoint),
    hostUrl,
    containerUrl: url.toString().replace(/\/+$/, ""),
    models,
  };
}

export function ollamaEnvironment(
  runtime: OllamaRuntime,
  target: "host" | "container",
) {
  return {
    OLLAMA_URL: target === "host" ? runtime.hostUrl : runtime.containerUrl,
    OLLAMA_ENABLED: String(runtime.enabled),
    OLLAMA_EXTERNAL: String(runtime.external),
    OLLAMA_BUNDLED_VERSION,
  };
}

// A bound but slow, incompatible or unidentified listener must never trigger
// another server on the same port. Only a refused connection is safe to claim.
export async function probeOllama(url: string, signal: AbortSignal) {
  try {
    const response = await fetch(`${url}/api/version`, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(2500)]),
      redirect: "error",
    });
    const body = response.ok ? await response.json() : undefined;
    return {
      version:
        body &&
        typeof body === "object" &&
        "version" in body &&
        typeof body.version === "string"
          ? body.version
          : undefined,
    };
  } catch (error) {
    signal.throwIfAborted();
    const cause = (error as Error).cause as NodeJS.ErrnoException | undefined;
    if (cause?.code === "ECONNREFUSED") return undefined;
    return { version: undefined };
  }
}

export async function prepareOllama(
  context: Context,
  log: Log,
  signal: AbortSignal,
) {
  const runtime = ollamaConfiguration(context);
  if (!runtime.enabled) return runtime;
  const running = await probeOllama(runtime.hostUrl, signal);
  if (!runtime.external && !running) {
    if (runtime.models)
      await mkdir(runtime.models, { recursive: true, mode: 0o755 });
    return runtime;
  }

  // A running server owns its model store. Only expose files to Core and
  // XRAG after checking the local directory against that server's inventory.
  runtime.models = undefined;
  runtime.external = true;
  runtime.ollamaVersionWarning = getOllamaVersionWarning(running?.version);
  if (runtime.ollamaVersionWarning?.kind === "older")
    log(
      "ollama",
      `External Ollama ${runtime.ollamaVersionWarning.current} is older than the bundled version ${runtime.ollamaVersionWarning.bundled}`,
      "stderr",
    );
  else if (runtime.ollamaVersionWarning)
    log("ollama", "Could not determine the external Ollama version", "stderr");
  else log("ollama", "Using the existing Ollama server");
  if (
    context.config.services.includes("ollama") &&
    loopback.includes(new URL(runtime.hostUrl).hostname)
  ) {
    const configured = context.environment.OLLAMA_MODELS;
    const directory = configured
      ? resolveFrom(context.root, configured)
      : join(homedir(), ".ollama/models");
    if (
      await verifyOllamaModels(
        runtime.hostUrl,
        directory,
        signal,
        Boolean(configured),
      )
    ) {
      runtime.models = directory;
    } else {
      log(
        "ollama",
        "Cannot verify the active Ollama model directory. Local XRAG model installation is unavailable.",
        "stderr",
      );
      runtime.ollamaStorageWarning = "unverified";
    }
  }
  return runtime;
}

/** Bounded readiness check for our just-launched child, never a model poll. */
export async function waitForOllama(
  runtime: OllamaRuntime,
  signal: AbortSignal,
) {
  const deadline = Date.now() + 15_000;
  do {
    if ((await probeOllama(runtime.hostUrl, signal))?.version) return true;
    await delay(250, undefined, { signal });
  } while (Date.now() < deadline);
  return false;
}
