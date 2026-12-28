import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import type { ChildProcess } from "node:child_process";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { ServiceStatus } from "@schornio/aibox-realtime/documents/services/_schema";
import { loadConfig, type Context } from "./config.ts";
import type { Log } from "./log.ts";
import { completion, launch, run, terminate, type Command } from "./process.ts";
import { binary, composeContainers, ensureDocker } from "./docker.ts";
import { canRecoverRealtime, watchRealtime } from "./realtimeWatchdog.ts";
import { serviceCommands } from "./serviceCommands.ts";
import {
  prepareOllama,
  probeOllama,
  waitForOllama,
  type OllamaRuntime,
} from "./ollama.ts";

const supabaseStartupTimeoutSeconds = 30 * 60;
const composeStartupTimeoutSeconds = 180;

/** Include the database copy window as well as the existing launcher allowance. */
export function serviceStartupTimeoutMs(config: Context["config"]) {
  if (config.development || !config.services.includes("supabase"))
    return 240_000;
  const otherStacks = config.services.filter((service) =>
    ["core", "document-extractor"].includes(service),
  ).length;
  return (
    240_000 +
    (supabaseStartupTimeoutSeconds +
      otherStacks * composeStartupTimeoutSeconds) *
      1000
  );
}

export class Services {
  private nativeStates = new Map<string, ServiceStatus>();
  private children = new Set<ChildProcess>();
  private activeCompose: Command[] = [];
  private controller = new AbortController();
  private loops: Promise<void>[] = [];
  private colima?: Command;
  private localSupabase?: Command;
  private ownsLocalSupabase = false;
  private ollama?: OllamaRuntime;
  get ollamaWarnings() {
    return {
      ollamaVersionWarning: this.ollama?.ollamaVersionWarning,
      ollamaStorageWarning: this.ollama?.ollamaStorageWarning,
    };
  }
  get ollamaModels() {
    return this.ollama?.models;
  }
  private context: Context;
  private log: Log;
  constructor(context: Context, log: Log) {
    this.context = context;
    this.log = log;
  }
  reconfigure(context: Context) {
    this.context = context;
  }
  async start(parentSignal?: AbortSignal) {
    this.controller = new AbortController();
    const abort = () => this.controller.abort();
    parentSignal?.addEventListener("abort", abort, { once: true });
    if (parentSignal?.aborted) abort();
    const { signal } = this.controller;
    try {
      this.ollama = await prepareOllama(this.context, this.log, signal);
      const { native, compose, env, localSupabase } = serviceCommands(
        this.context,
        this.ollama,
      );
      if (this.context.config.services.includes("core")) {
        await mkdir(join(this.context.root, "mlx/whisper/models"), {
          recursive: true,
        });
        if (!this.ollama.models)
          await mkdir(join(this.context.root, "ollama/unavailable"), {
            recursive: true,
            mode: 0o700,
          });
      }
      const ollama = native.find((command) => command.name === "ollama");
      if (ollama) {
        this.monitor(ollama);
        if (!(await waitForOllama(this.ollama, signal))) {
          this.log(
            "ollama",
            "Ollama is not ready. Refresh models once it is available.",
            "stderr",
          );
        }
      }
      if (compose.length || localSupabase)
        this.colima =
          (await ensureDocker(this.context, env, this.log, signal)) ??
          this.colima;
      if (localSupabase) {
        this.localSupabase = localSupabase;
        try {
          // `status` contains credentials: never forward its output to logs.
          await run(
            { ...localSupabase, args: [...localSupabase.args, "status"] },
            () => {},
            signal,
          );
          this.log("supabase", "Using the running local Supabase project");
        } catch {
          signal.throwIfAborted();
          // `start` also prints credentials. Report progress without that output.
          this.log(
            "supabase",
            "Starting the repository's local Supabase project",
          );
          try {
            await run(
              { ...localSupabase, args: [...localSupabase.args, "start"] },
              () => {},
              signal,
            );
            this.ownsLocalSupabase = true;
          } catch {
            signal.throwIfAborted();
            throw new Error(
              "Local Supabase failed to start; check its CLI status and Docker container logs",
            );
          }
        }
      }
      if (compose.length) {
        const network =
          this.context.environment.SERVICE_DOCKER_NETWORK ?? "schornai";
        const spec = {
          name: "docker",
          command: binary(this.context.root, "docker"),
          env,
        };
        try {
          await run(
            { ...spec, args: ["network", "inspect", network] },
            () => {},
            signal,
          );
        } catch {
          await run(
            { ...spec, args: ["network", "create", network] },
            this.log,
            signal,
          );
        }
      }
      for (const { spec, services } of compose) {
        this.activeCompose.push(spec);
        // Follow startup work too, including the first PostgreSQL data copy.
        // The existing retry loop reconnects when Compose creates/replaces containers.
        this.monitor({
          ...spec,
          name: `${spec.name}:logs`,
          args: [
            ...spec.args,
            "logs",
            "--follow",
            "--no-color",
            "--tail",
            "100",
          ],
        });
        const installedCore = services.includes("realtimeyjs");
        const up = {
          ...spec,
          args: [
            ...spec.args,
            "up",
            "-d",
            "--wait",
            "--wait-timeout",
            String(
              !this.context.config.development && spec.name === "supabase"
                ? supabaseStartupTimeoutSeconds
                : composeStartupTimeoutSeconds,
            ),
            ...(this.context.config.development && spec.name === "core"
              ? ["--build"]
              : []),
            ...services,
          ],
        };
        try {
          await run(up, this.log, signal);
        } catch (error) {
          if (
            !installedCore ||
            !(await canRecoverRealtime(spec, services, signal))
          )
            throw error;
          this.log(
            "core",
            "Realtime started unhealthy. Keeping Core running for recovery",
            "stderr",
          );
        }
        if (installedCore) {
          this.loops.push(
            watchRealtime(
              spec,
              binary(this.context.root, "docker"),
              this.log,
              parentSignal ? AbortSignal.any([signal, parentSignal]) : signal,
            ),
          );
        }
        if (
          spec.name === "supabase" &&
          this.context.config.services.includes("supabase")
        ) {
          try {
            await run(
              {
                ...spec,
                args: [...spec.args, "run", "--rm", "--no-deps", "migrate"],
              },
              this.log,
              signal,
            );
          } catch (error) {
            signal.throwIfAborted();
            // Keep the web app reachable for diagnosis and another setup update.
            this.log(
              "migrate",
              `Database migration failed: ${String(error)}`,
              "stderr",
            );
          }
        }
      }
      const boxConfig = this.context.config.development?.boxSupabaseConfig;
      if (boxConfig) await this.useBoxAuthHook(boxConfig, signal);
      for (const spec of native) if (spec !== ollama) this.monitor(spec);
      this.log(
        "service",
        `Started services: ${this.context.config.services.join(", ") || "none"}`,
      );
    } catch (error) {
      await this.stop();
      throw error;
    } finally {
      parentSignal?.removeEventListener("abort", abort);
    }
  }
  private async useBoxAuthHook(configPath: string, signal: AbortSignal) {
    const box = await loadConfig(configPath);
    const stack =
      !box.config.development &&
      serviceCommands(box).compose.find(({ spec }) => spec.name === "supabase");
    if (!stack)
      throw new Error(
        "The selected Box configuration must run installed Supabase.",
      );
    const host =
      this.context.environment.AIBOX_DOCKER_HOST ?? "host.docker.internal";
    // The Box owns this stack. Its next regular start reapplies its configured
    // hook URL; development must never stop the shared Auth or database.
    try {
      await run(
        {
          ...stack.spec,
          args: [
            ...stack.spec.args,
            "up",
            "-d",
            "--no-deps",
            // After a VM restart the running hook can retain a different
            // network namespace even when its target URL hasn't changed.
            "--force-recreate",
            "--pull",
            "never",
            "auth-hook",
          ],
          env: { ...stack.spec.env, AUTH_HOOK_URL: `http://${host}:3003` },
        },
        () => {},
        signal,
      );
    } catch (error) {
      signal.throwIfAborted();
      throw new Error(
        "Could not switch the Box Auth hook. Check that the installed Supabase Auth container is running.",
        { cause: error },
      );
    }
    this.log("supabase", "Box Auth hook now points to development Core");
  }
  private monitor(spec: Command) {
    const { signal } = this.controller;
    const loop = (async () => {
      let retry = 1000;
      while (!signal.aborted) {
        this.nativeStates.set(spec.name, {
          name: spec.name,
          state: "starting",
        });
        const started = Date.now();
        const child = launch(spec, this.log);
        child.once("spawn", () =>
          this.nativeStates.set(spec.name, {
            name: spec.name,
            state: "running",
          }),
        );
        this.children.add(child);
        try {
          // Descendants can keep inherited pipes open after the worker exits.
          // Clean them up before waiting for pipe closure or restarting it.
          await completion(child, "exit");
        } catch (error) {
          this.nativeStates.set(spec.name, { name: spec.name, state: "error" });
          if (!signal.aborted) this.log(spec.name, String(error), "stderr");
        } finally {
          await terminate(child);
          this.children.delete(child);
        }
        if (signal.aborted) break;
        this.nativeStates.set(spec.name, {
          name: spec.name,
          state: "restarting",
        });
        if (Date.now() - started > 60_000) retry = 1000;
        this.log(spec.name, `Restarting in ${retry} ms`, "stderr");
        await delay(retry, undefined, { signal }).catch(() => {});
        if (spec.name === "ollama" && !signal.aborted && this.ollama) {
          // Another process may have acquired the port since the child exited.
          // Do not race it or continue installing into an unverified store.
          const listener = await probeOllama(this.ollama.hostUrl, signal).catch(
            () => undefined,
          );
          if (listener && this.ollama) {
            this.ollama.models = undefined;
            this.ollama.ollamaStorageWarning = "unverified";
            this.log(
              "ollama",
              "Another listener owns the Ollama port. Restart the service to reconnect.",
              "stderr",
            );
            break;
          }
        }
        retry = Math.min(retry * 2, 30_000);
      }
      this.nativeStates.set(spec.name, { name: spec.name, state: "stopped" });
    })();
    this.loops.push(loop);
  }
  async status(): Promise<ServiceStatus[]> {
    const native = [...this.nativeStates.values()].filter(
      ({ name }) => !name.endsWith(":logs"),
    );
    const compose = await Promise.all(
      this.activeCompose.map(async (spec): Promise<ServiceStatus[]> => {
        try {
          const rows = await composeContainers(spec);
          return rows.map((row) => ({
            name: `${spec.name}:${row.Service}`,
            state:
              row.State === "running"
                ? "running"
                : row.State === "restarting"
                  ? "restarting"
                  : row.State === "created"
                    ? "starting"
                    : row.State === "exited" || row.State === "dead"
                      ? "stopped"
                      : "unknown",
            ...(["healthy", "unhealthy", "starting"].includes(row.Health ?? "")
              ? { health: row.Health as ServiceStatus["health"] }
              : {}),
          }));
        } catch {
          return [{ name: spec.name, state: "unknown" }];
        }
      }),
    );
    if (this.localSupabase) {
      try {
        await promisify(execFile)(
          this.localSupabase.command,
          [...this.localSupabase.args, "status"],
          {
            cwd: this.localSupabase.cwd,
            env: this.localSupabase.env,
            timeout: 5000,
          },
        );
        native.push({ name: "supabase", state: "running" });
      } catch {
        native.push({ name: "supabase", state: "error" });
      }
    }
    return [...native, ...compose.flat()];
  }
  async stop({ keepDocker = false }: { keepDocker?: boolean } = {}) {
    this.controller.abort();
    this.ollama = undefined;
    await Promise.all([...this.children].map((child) => terminate(child)));
    await Promise.all(this.loops);
    this.loops = [];
    const failures: unknown[] = [];
    for (const spec of this.activeCompose.reverse()) {
      try {
        await run(
          { ...spec, args: [...spec.args, "stop", "--timeout", "30"] },
          this.log,
        );
      } catch (error) {
        failures.push(error);
        this.log(spec.name, "Could not stop Compose project", "stderr");
      }
    }
    this.activeCompose = [];
    if (this.localSupabase && this.ownsLocalSupabase) {
      try {
        await run(
          { ...this.localSupabase, args: [...this.localSupabase.args, "stop"] },
          this.log,
        );
      } catch (error) {
        failures.push(error);
      }
    }
    this.localSupabase = undefined;
    this.ownsLocalSupabase = false;
    if (this.colima && !keepDocker) {
      try {
        await run({ ...this.colima, args: ["stop"] }, this.log);
      } catch (error) {
        failures.push(error);
      }
      this.colima = undefined;
    }
    if (failures.length)
      throw new AggregateError(failures, "Some services could not be stopped");
  }
}
