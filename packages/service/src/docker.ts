import { existsSync } from "node:fs";
import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";
import type { Context } from "./config.ts";
import type { Log } from "./log.ts";
import { run, type Command } from "./process.ts";

export function binary(root: string, name: string, fallback = name) {
  const file = join(root, "bin", name, name);
  return existsSync(file) ? file : fallback;
}

type ComposeContainer = {
  ID: string;
  Service: string;
  State: string;
  Health?: string;
};

export async function composeContainers(
  spec: Command,
  signal?: AbortSignal,
): Promise<ComposeContainer[]> {
  const { stdout } = await promisify(execFile)(
    spec.command,
    [...spec.args, "ps", "--all", "--format", "json"],
    {
      env: spec.env,
      cwd: spec.cwd,
      timeout: 3000,
      maxBuffer: 1024 * 1024,
      signal,
    },
  );
  // Compose versions return either an array or one JSON object per line.
  const source = stdout.trim();
  return source.startsWith("[")
    ? JSON.parse(source)
    : source
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line));
}

/** Return ownership only when this caller had to start the VM. */
export async function ensureDocker(
  context: Context,
  env: NodeJS.ProcessEnv,
  log: Log,
  signal?: AbortSignal,
): Promise<Command | undefined> {
  try {
    await run(
      {
        name: "docker",
        command: binary(context.root, "docker"),
        args: ["info"],
        env,
      },
      () => {},
      signal,
    );
    return undefined;
  } catch (error) {
    signal?.throwIfAborted();
    if (!context.config.docker.manageColima) throw error;
  }
  const colima = {
    name: "colima",
    command: binary(context.root, "colima"),
    args: [],
    env,
  };
  try {
    await run(
      {
        ...colima,
        args: ["start", "--memory", String(context.config.docker.memory)],
      },
      log,
      signal,
    );
  } catch (error) {
    await run({ ...colima, args: ["stop"] }, log).catch(() => {});
    throw error;
  }
  return colima;
}
