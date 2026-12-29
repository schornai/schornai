import { execFile } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";
import { composeContainers } from "./docker.ts";
import type { Log } from "./log.ts";
import type { Command } from "./process.ts";

const pollMs = 15_000;
const restartIntervalMs = 5 * 60_000;
const targets = {
  realtimeyjs: {
    name: "Realtime",
    sender: "realtime:watchdog",
    recovered: "Realtime WebSocket is healthy again",
  },
  "auth-hook": {
    name: "Auth hook",
    sender: "auth-hook:watchdog",
    recovered: "Auth hook can reach Auth again",
  },
};
type Target = keyof typeof targets;

// Compose --wait fails if Realtime is already unhealthy on first startup.
// Only defer that case to the watchdog when the whole stack did launch.
export async function canRecoverRealtime(
  spec: Command,
  services: string[],
  signal: AbortSignal,
) {
  const rows = await composeContainers(spec, signal).catch(() => []);
  return (
    !signal.aborted &&
    services.every((service) =>
      rows.some(
        (row) =>
          row.Service === service &&
          row.State === "running" &&
          (service === "realtimeyjs"
            ? row.Health === "unhealthy"
            : !row.Health || row.Health === "healthy"),
      ),
    )
  );
}

async function checkContainer(
  target: Target,
  spec: Command,
  docker: string,
  signal: AbortSignal,
  nextRestart: number,
) {
  const rows = await composeContainers(spec, signal);
  const container = rows.find((row) => row.Service === target);
  if (signal.aborted || container?.State !== "running") return;
  if (container.Health === "healthy") return "healthy" as const;
  if (container.Health !== "unhealthy" || Date.now() < nextRestart) return;

  // Recheck the same ID before acting. A replacement must earn its own
  // unhealthy state. Never log arbitrary inspect output or CLI errors.
  const id = container.ID;
  if (!/^[a-f0-9]{12,64}$/.test(id)) return;
  if (target === "auth-hook") {
    const auth = rows.find((row) => row.Service === "auth");
    if (
      auth?.State !== "running" ||
      auth.Health !== "healthy" ||
      !/^[a-f0-9]{12,64}$/.test(auth.ID)
    )
      return;
    // Restarting the existing hook rejoins Auth without replacing a development
    // target. Only do this while both IDs still match the running pair.
    const { stdout } = await promisify(execFile)(
      docker,
      [
        "inspect",
        "--format",
        "{{.State.Status}} {{.State.Health.Status}} {{.HostConfig.NetworkMode}}",
        id,
        auth.ID,
      ],
      { env: spec.env, signal, timeout: 3000 },
    );
    const [hookState, authState] = stdout.trim().split("\n");
    if (
      !authState?.startsWith("running healthy ") ||
      !hookState?.startsWith(`running unhealthy container:${auth.ID}`)
    )
      return;
    return { id, reason: "Auth hook cannot reach healthy Auth on loopback" };
  }
  const { stdout } = await promisify(execFile)(
    docker,
    ["inspect", "--format", "{{json .State}}", id],
    { env: spec.env, signal, timeout: 3000 },
  );
  const { Status, Health } = JSON.parse(stdout);
  if (Status !== "running" || Health?.Status !== "unhealthy") return;
  const lastProbe: unknown = Health.Log?.at(-1)?.Output?.trim();
  const reason =
    lastProbe === "WebSocket timeout" ||
    lastProbe === "WebSocket upgrade failed"
      ? lastProbe
      : "WebSocket health check failed";
  return { id, reason };
}

// Docker handles exits. Only intervene after consecutive local probe failures.
export async function watchContainer(
  target: Target,
  spec: Command,
  docker: string,
  log: Log,
  signal: AbortSignal,
) {
  const { sender, name, recovered } = targets[target];
  let nextRestart = 0;
  let recovering = false;
  let unavailable = false;
  while (!signal.aborted) {
    await delay(pollMs, undefined, { signal }).catch(() => {});
    if (signal.aborted) return;
    let result;
    try {
      result = await checkContainer(target, spec, docker, signal, nextRestart);
      unavailable = false;
    } catch {
      if (!signal.aborted && !unavailable)
        log(
          sender,
          `Cannot read ${name} container health. Skipping restart`,
          "stderr",
        );
      unavailable = true;
      continue;
    }
    if (signal.aborted || !result) continue;
    if (result === "healthy") {
      if (recovering) log(sender, recovered);
      // Another Auth restart can detach a previously recovered hook immediately.
      if (target === "auth-hook") nextRestart = 0;
      recovering = false;
      continue;
    }
    const { id, reason } = result;
    nextRestart = Date.now() + restartIntervalMs;
    recovering = true;
    log(sender, `${reason}. Restarting ${name} (${id.slice(0, 12)})`, "stderr");
    // Once submitted, drain this bounded restart before Compose stop. Killing
    // the CLI would leave an in-flight restart racing shutdown or an update.
    try {
      await promisify(execFile)(docker, ["restart", "--timeout", "15", id], {
        env: spec.env,
        timeout: 30_000,
      });
    } catch {
      log(
        sender,
        `${name} restart failed. Waiting five minutes before retrying`,
        "stderr",
      );
    }
  }
}
