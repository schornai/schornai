import { EventEmitter } from "node:events";
import { beforeEach, expect, it, vi } from "vitest";
import type { ChildProcess } from "node:child_process";
import type { Context } from "../packages/service/src/config.ts";
import { configSchema, loadConfig } from "../packages/service/src/config.ts";
import { Services } from "../packages/service/src/services.ts";
import { ensureDocker } from "../packages/service/src/docker.ts";
import {
  run,
  launch,
  completion,
  terminate,
} from "../packages/service/src/process.ts";
import { mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
const processCommands = vi.hoisted(() => ({ execute: vi.fn() }));
vi.mock("node:child_process", async (original) => {
  const { promisify } = await import("node:util");
  return {
    ...(await original<typeof import("node:child_process")>()),
    execFile: Object.assign(() => {}, {
      [promisify.custom]: processCommands.execute,
    }),
  };
});
vi.mock("../packages/service/src/process.ts", () => ({
  run: vi.fn(),
  launch: vi.fn(() => new EventEmitter()),
  completion: vi.fn(
    (child: ChildProcess, event: string = "close") =>
      new Promise<void>((resolve) => child.once(event, () => resolve())),
  ),
  terminate: vi.fn(async (child: ChildProcess) => {
    child.emit("exit", 0);
    child.emit("close", 0);
  }),
}));
const context: Context = {
  root: "/test-service-docker",
  configPath: "/test-service-docker/config.json",
  environment: {},
  config: configSchema.parse({
    version: 1,
    id: "00000000-0000-4000-8000-000000000001",
    services: ["supabase"],
    docker: { manageColima: true },
  }),
};
beforeEach(() => {
  processCommands.execute.mockReset();
  vi.mocked(run).mockReset();
  vi.mocked(launch).mockClear();
  vi.mocked(terminate).mockClear();
});

it.each(["array", "lines"])(
  "reports Compose container states and health from %s output",
  async (format) => {
    const rows = [
      { Service: "db", State: "running", Health: "healthy" },
      { Service: "retrying", State: "restarting", Health: "unhealthy" },
      { Service: "new", State: "created", Health: "starting" },
      { Service: "finished", State: "exited" },
      { Service: "failed", State: "dead", Health: "" },
      { Service: "other", State: "paused", Health: "unsupported" },
    ];
    processCommands.execute.mockResolvedValue({
      stdout:
        format === "array"
          ? JSON.stringify(rows)
          : rows.map((row) => JSON.stringify(row)).join("\n") + "\n",
      stderr: "",
    });
    const services = new Services(context, vi.fn());
    try {
      await services.start();
      expect(await services.status()).toEqual([
        { name: "supabase:db", state: "running", health: "healthy" },
        { name: "supabase:retrying", state: "restarting", health: "unhealthy" },
        { name: "supabase:new", state: "starting", health: "starting" },
        { name: "supabase:finished", state: "stopped" },
        { name: "supabase:failed", state: "stopped" },
        { name: "supabase:other", state: "unknown" },
      ]);
      expect(processCommands.execute).toHaveBeenCalledWith(
        expect.any(String),
        expect.arrayContaining(["ps", "--all", "--format", "json"]),
        expect.objectContaining({ timeout: 3000 }),
      );
    } finally {
      await services.stop();
    }
  },
);

it.each(["invalid json", undefined])(
  "reports unknown state when Compose status is unreadable",
  async (stdout) => {
    if (stdout)
      processCommands.execute.mockResolvedValue({ stdout, stderr: "" });
    else
      processCommands.execute.mockRejectedValue(
        new Error("Docker unavailable"),
      );
    const services = new Services(context, vi.fn());
    try {
      await services.start();
      expect(await services.status()).toEqual([
        { name: "supabase", state: "unknown" },
      ]);
    } finally {
      await services.stop();
    }
  },
);

async function coreFixture(development = false) {
  vi.useFakeTimers({ fakeNodeBuiltins: true });
  const root = await mkdtemp(join(tmpdir(), "service-core-"));
  const log = vi.fn();
  const services = new Services(
    {
      ...context,
      root,
      config: {
        ...context.config,
        services: ["core"],
        ...(development ? { development: { workspace: root } } : {}),
      },
    },
    log,
  );
  const realtime = {
    Service: "realtimeyjs",
    State: "running",
    Health: "unhealthy",
    ID: "a".repeat(64),
  };
  const rows = [
    { Service: "web", State: "running", Health: "" },
    realtime,
    { Service: "proxy", State: "running", Health: "" },
  ];
  const state = {
    Status: "running",
    Health: { Status: "unhealthy", Log: [{ Output: "WebSocket timeout\n" }] },
  };
  const restart = vi.fn(async () => ({ stdout: realtime.ID }));
  processCommands.execute.mockImplementation((_command, args) => {
    if (args[0] === "restart") return restart();
    return Promise.resolve({
      stdout: JSON.stringify(args[0] === "inspect" ? state : rows),
    });
  });
  return {
    services,
    log,
    realtime,
    rows,
    state,
    restart,
    async [Symbol.asyncDispose]() {
      await services.stop();
      await rm(root, { recursive: true, force: true });
    },
  };
}

const pollWatchdog = (times = 1) => vi.advanceTimersByTimeAsync(times * 15_000);

function authHookFixture() {
  vi.useFakeTimers({ fakeNodeBuiltins: true });
  const log = vi.fn();
  const services = new Services(context, log);
  const auth = {
    Service: "auth",
    ID: "a".repeat(12),
    State: "running",
    Health: "healthy",
  };
  const hook = {
    Service: "auth-hook",
    ID: "b".repeat(12),
    State: "running",
    Health: "unhealthy",
  };
  const inspect = vi.fn(async () => ({
    stdout: `running unhealthy container:${"a".repeat(64)}\nrunning healthy schornai\n`,
  }));
  const restart = vi.fn(async () => ({ stdout: hook.ID }));
  processCommands.execute.mockImplementation((_command, args) => {
    if (args[0] === "inspect") return inspect();
    if (args[0] === "restart") return restart();
    return Promise.resolve({ stdout: JSON.stringify([auth, hook]) });
  });
  return {
    auth,
    hook,
    inspect,
    restart,
    log,
    services,
    async [Symbol.asyncDispose]() {
      await services.stop();
    },
  };
}

it("rejoins the running hook to healthy Auth after each restart without replacing its configured target", async () => {
  await using fixture = authHookFixture();
  const { auth, hook, log, restart } = fixture;
  await fixture.services.start();
  await pollWatchdog();
  expect(processCommands.execute).toHaveBeenCalledWith(
    "docker",
    ["inspect", "--format", expect.any(String), hook.ID, auth.ID],
    expect.objectContaining({ timeout: 3000 }),
  );
  expect(processCommands.execute).toHaveBeenLastCalledWith(
    "docker",
    ["restart", "--timeout", "15", hook.ID],
    expect.objectContaining({ timeout: 30_000 }),
  );
  await pollWatchdog(2);
  expect(restart).toHaveBeenCalledOnce();
  hook.Health = "healthy";
  await pollWatchdog(2);
  expect(
    log.mock.calls.filter(
      ([sender, message]) =>
        sender === "auth-hook:watchdog" && message.includes("again"),
    ),
  ).toHaveLength(1);
  hook.Health = "unhealthy";
  await pollWatchdog();
  expect(restart).toHaveBeenCalledTimes(2);
  expect(
    vi
      .mocked(run)
      .mock.calls.filter(([spec]) => spec.args.includes("auth-hook")),
  ).toHaveLength(1);
});

it("leaves stopped, starting, replaced or already recovered Auth pairs alone", async () => {
  await using fixture = authHookFixture();
  const { auth, hook, inspect, restart } = fixture;
  await fixture.services.start();
  for (const row of [auth, hook]) {
    for (const state of ["exited", "restarting", "paused"]) {
      row.State = state;
      await pollWatchdog();
    }
    row.State = "running";
    const id = row.ID;
    row.ID = "";
    await pollWatchdog();
    row.ID = id;
  }
  for (const health of ["starting", "unhealthy", ""]) {
    auth.Health = health;
    await pollWatchdog();
  }
  auth.Health = "healthy";
  hook.Health = "healthy";
  await pollWatchdog();
  expect(inspect).not.toHaveBeenCalled();
  hook.Health = "unhealthy";
  for (const stdout of [
    "unreadable",
    `running unhealthy container:${auth.ID}\nrunning starting schornai`,
    `running healthy container:${auth.ID}\nrunning healthy schornai`,
    `exited unhealthy container:${auth.ID}\nrunning healthy schornai`,
    "running unhealthy container:other\nrunning healthy schornai",
  ]) {
    inspect.mockResolvedValueOnce({ stdout });
    await pollWatchdog();
  }
  expect(restart).not.toHaveBeenCalled();
});

it("bounds Auth hook retries and never logs Docker error details", async () => {
  await using fixture = authHookFixture();
  const { log, inspect, restart } = fixture;
  await fixture.services.start();
  inspect.mockRejectedValueOnce(new Error("private-inspect"));
  restart.mockRejectedValueOnce(new Error("private-restart"));
  await pollWatchdog(21);
  expect(restart).toHaveBeenCalledOnce();
  await pollWatchdog();
  expect(restart).toHaveBeenCalledTimes(2);
  expect(JSON.stringify(log.mock.calls)).not.toContain("private-");
});

it("discards a pending Auth hook inspection when the service shuts down", async () => {
  await using fixture = authHookFixture();
  const { inspect, restart, auth } = fixture;
  const controller = new AbortController();
  await fixture.services.start(controller.signal);
  const pending = Promise.withResolvers<{ stdout: string }>();
  inspect.mockReturnValueOnce(pending.promise);
  await pollWatchdog();
  expect(inspect).toHaveBeenCalledOnce();
  controller.abort();
  pending.resolve({
    stdout: `running unhealthy container:${auth.ID}\nrunning healthy schornai`,
  });
  await pollWatchdog(2);
  expect(restart).not.toHaveBeenCalled();
});

it("recovers only the unhealthy installed Realtime container without depending on sharing", async () => {
  await using fixture = await coreFixture();
  const { services, log, realtime, restart } = fixture;
  await services.start();
  await pollWatchdog();
  expect(processCommands.execute).toHaveBeenLastCalledWith(
    "docker",
    ["restart", "--timeout", "15", realtime.ID],
    expect.objectContaining({ timeout: 30_000 }),
  );
  expect(log).toHaveBeenCalledWith(
    "realtime:watchdog",
    expect.stringContaining("WebSocket timeout"),
    "stderr",
  );
  realtime.Health = "healthy";
  await pollWatchdog(2);
  expect(
    log.mock.calls.filter(([, message]) => message.includes("healthy again")),
  ).toHaveLength(1);
  realtime.Health = "unhealthy";
  await pollWatchdog(17);
  expect(restart).toHaveBeenCalledTimes(1);
  await pollWatchdog();
  expect(restart).toHaveBeenCalledTimes(2);
});

it("does not restart on transient, stopped, stale or unreadable Docker states", async () => {
  await using fixture = await coreFixture();
  const { services, rows, realtime, state, restart, log } = fixture;
  await services.start();
  processCommands.execute
    .mockRejectedValueOnce(new Error("private-cli-output"))
    .mockResolvedValueOnce({ stdout: "invalid" });
  await pollWatchdog(2);
  expect(
    log.mock.calls.filter(([, message]) =>
      message.includes("Cannot read Realtime"),
    ),
  ).toHaveLength(1);
  expect(JSON.stringify(log.mock.calls)).not.toContain("private-cli-output");
  rows[0]!.Health = "unhealthy";
  for (const State of ["exited", "restarting", "paused", "dead"]) {
    realtime.State = State;
    await pollWatchdog();
  }
  realtime.State = "running";
  for (const Health of ["", "starting", "healthy"]) {
    realtime.Health = Health;
    await pollWatchdog();
  }
  realtime.Health = "unhealthy";
  realtime.ID = "";
  await pollWatchdog();
  realtime.ID = "a".repeat(12);
  state.Status = "exited";
  await pollWatchdog();
  state.Status = "running";
  state.Health.Status = "healthy";
  await pollWatchdog();
  expect(restart).not.toHaveBeenCalled();
});

it("limits failed restart attempts and keeps raw Docker and probe output out of logs", async () => {
  await using fixture = await coreFixture();
  const { services, state, restart, log } = fixture;
  await services.start();
  state.Health.Log = [{ Output: "private-probe-output" }];
  restart.mockRejectedValueOnce(new Error("private-restart-error"));
  await pollWatchdog(20);
  expect(restart).toHaveBeenCalledTimes(1);
  expect(log).toHaveBeenCalledWith(
    "realtime:watchdog",
    expect.stringContaining("restart failed"),
    "stderr",
  );
  expect(JSON.stringify(log.mock.calls)).not.toContain("private-");
  await pollWatchdog();
  expect(restart).toHaveBeenCalledTimes(2);
});

it("leaves development Core alone", async () => {
  await using fixture = await coreFixture(true);
  const { services } = fixture;
  await services.start();
  await pollWatchdog(10);
  expect(processCommands.execute).not.toHaveBeenCalled();
});

it("keeps an otherwise running Core available if --wait finds Realtime unhealthy on startup", async () => {
  await using fixture = await coreFixture();
  const { services, rows, restart } = fixture;
  vi.mocked(run).mockImplementation(async ({ args }) => {
    if (args.includes("--wait")) throw new Error("up failed");
  });
  await services.start();
  await pollWatchdog();
  expect(restart).toHaveBeenCalledOnce();
  await services.stop({ keepDocker: true });
  rows[0]!.State = "exited";
  await expect(services.start()).rejects.toThrow("up failed");
  processCommands.execute.mockClear();
  await pollWatchdog(2);
  expect(processCommands.execute).not.toHaveBeenCalled();
});

it("discards pending inspections when the daemon shuts down", async () => {
  await using fixture = await coreFixture();
  const { services, restart } = fixture;
  const controller = new AbortController();
  const pending = Promise.withResolvers<{ stdout: string }>();
  processCommands.execute.mockReturnValueOnce(pending.promise);
  await services.start(controller.signal);
  await pollWatchdog(3);
  expect(processCommands.execute).toHaveBeenCalledOnce();
  controller.abort();
  pending.resolve({
    stdout: JSON.stringify({
      Service: "realtimeyjs",
      State: "running",
      Health: "unhealthy",
      ID: "b".repeat(64),
    }),
  });
  await pollWatchdog(2);
  expect(processCommands.execute).toHaveBeenCalledOnce();
  expect(restart).not.toHaveBeenCalled();
});

it.each(["Realtime", "Auth hook"])(
  "drains a single in-flight %s restart before stopping for an update",
  async (target) => {
    await using fixture =
      target === "Realtime" ? await coreFixture() : authHookFixture();
    const { services, restart } = fixture;
    const pending = Promise.withResolvers<{ stdout: string }>();
    restart.mockReturnValueOnce(pending.promise);
    await services.start();
    await pollWatchdog(24);
    expect(restart).toHaveBeenCalledOnce();
    const stopping = services.stop({ keepDocker: true });
    const stops = () =>
      vi.mocked(run).mock.calls.filter(([spec]) => spec.args.includes("stop"));
    await pollWatchdog();
    expect(stops()).toHaveLength(0);
    pending.resolve({ stdout: "" });
    await stopping;
    expect(stops()).toHaveLength(1);
    await pollWatchdog(24);
    expect(restart).toHaveBeenCalledOnce();
  },
);

it("reports local Supabase availability without logging its credentials", async () => {
  const logs = vi.fn();
  const services = new Services(
    {
      ...context,
      config: {
        ...context.config,
        development: { workspace: "/test-checkout" },
      },
    },
    logs,
  );
  processCommands.execute.mockResolvedValue({
    stdout: "secret cli output",
    stderr: "",
  });
  try {
    await services.start();
    expect(await services.status()).toEqual([
      { name: "supabase", state: "running" },
    ]);
    processCommands.execute.mockRejectedValue(new Error("offline"));
    expect(await services.status()).toEqual([
      { name: "supabase", state: "error" },
    ]);
    expect(JSON.stringify(logs.mock.calls)).not.toContain("secret cli output");
  } finally {
    await services.stop();
  }
});

it("switches just the shared Box hook for development and uses the installed settings on Box startup", async () => {
  vi.useFakeTimers({ fakeNodeBuiltins: true });
  const root = await mkdtemp(join(tmpdir(), "box-hook-"));
  const boxSupabaseConfig = join(root, "config.json");
  await writeFile(boxSupabaseConfig, JSON.stringify(context.config));
  await writeFile(
    join(root, "docker.env"),
    "AUTH_HOOK_URL=https://box.example\n",
  );
  const config = {
    ...context.config,
    services: ["core"],
    development: { workspace: "/test-checkout", boxSupabaseConfig },
  };
  const dev = new Services(
    {
      ...context,
      root: join(root, "development"),
      config: configSchema.parse(config),
    },
    vi.fn(),
  );
  const box = new Services(await loadConfig(boxSupabaseConfig), vi.fn());
  try {
    await dev.start();
    await pollWatchdog(2);
    expect(processCommands.execute).not.toHaveBeenCalled();
    await dev.stop();
    const shared = vi
      .mocked(run)
      .mock.calls.map(([spec]) => spec)
      .filter((spec) => spec.name === "supabase");
    expect(shared).toHaveLength(1);
    expect(shared[0]!.args).toContain(join(root, "docker.env"));
    expect(shared[0]!.args.slice(-7)).toEqual([
      "up",
      "-d",
      "--no-deps",
      "--force-recreate",
      "--pull",
      "never",
      "auth-hook",
    ]);
    expect(shared[0]!.env.AUTH_HOOK_URL).toBe(
      "http://host.docker.internal:3003",
    );
    vi.mocked(run).mockClear();
    await box.start();
    const installed = vi
      .mocked(run)
      .mock.calls.map(([spec]) => spec)
      .filter((spec) => spec.name === "supabase");
    expect(installed).toHaveLength(3);
    const [stack, hook, migration] = installed;
    expect(stack!.args).toEqual(expect.arrayContaining(["--wait", "auth"]));
    expect(stack!.args).not.toContain("auth-hook");
    expect(stack!.args).not.toContain("--force-recreate");
    expect(hook!.args).toEqual(shared[0]!.args);
    expect(hook!.env.AUTH_HOOK_URL).toBe("https://box.example");
    expect(migration!.args.at(-1)).toBe("migrate");
    await writeFile(boxSupabaseConfig, JSON.stringify(config));
    await expect(dev.start()).rejects.toThrow("must run installed Supabase");
  } finally {
    await dev.stop();
    await box.stop();
    await rm(root, { recursive: true, force: true });
  }
});

it("fails installed startup if the Auth hook cannot join the ready Auth container", async () => {
  const services = new Services(context, vi.fn());
  vi.mocked(run).mockImplementation(async ({ args }) => {
    if (args.at(-1) === "auth-hook") throw new Error("Hook startup failed");
  });
  await expect(services.start()).rejects.toThrow("Hook startup failed");
  const steps = vi.mocked(run).mock.calls.map(([spec]) => spec.args);
  expect(steps.flat()).not.toContain("migrate");
  expect(steps.at(-1)).toContain("stop");
});

it.each([
  { services: ["core", "supabase"] },
  { services: ["transcriber-mlx"] },
])(
  "rejects incompatible roles for Box Auth hook sharing ($services)",
  ({ services }) => {
    expect(
      configSchema.safeParse({
        ...context.config,
        services,
        development: {
          workspace: "/checkout",
          boxSupabaseConfig: "/box/config.json",
        },
      }).success,
    ).toBe(false);
  },
);

it("reports shutdown failures after attempting to stop all owned services", async () => {
  const services = new Services(context, vi.fn());
  await services.start();
  vi.mocked(run).mockImplementation(async (command) => {
    if (command.args.includes("stop")) throw new Error("stop failed");
  });
  await expect(services.stop()).rejects.toThrow(
    "Some services could not be stopped",
  );
  expect(await services.status()).toEqual([]);
  await services.stop();
});
it("preserves ownership of a started Colima VM across an update pause and stops it on shutdown", async () => {
  vi.mocked(run).mockRejectedValueOnce(new Error("Docker is offline"));
  const services = new Services(context, () => {});
  await services.start();
  await services.stop({ keepDocker: true });
  expect(
    vi
      .mocked(run)
      .mock.calls.filter(([command]) => command.name === "colima")
      .map(([command]) => command.args),
  ).toEqual([["start", "--memory", "8"]]);
  services.reconfigure(context);
  await services.start();
  await services.stop();
  expect(
    vi.mocked(completion).mock.calls.every(([, event]) => event === "exit"),
  ).toBe(true);
  expect(
    vi.mocked(terminate).mock.calls.every((args) => args.length === 1),
  ).toBe(true);
  expect(
    vi
      .mocked(run)
      .mock.calls.filter(([command]) => command.name === "colima")
      .map(([command]) => command.args),
  ).toEqual([["start", "--memory", "8"], ["stop"]]);
});
it("does not claim or stop an already available Docker VM", async () => {
  const services = new Services(context, () => {});
  await services.start();
  await services.stop();
  expect(
    vi.mocked(run).mock.calls.some(([command]) => command.name === "colima"),
  ).toBe(false);
});
it("allows the installed Supabase copy window while retaining shorter waits for other stacks", async () => {
  const root = await mkdtemp(join(tmpdir(), "service-start-budget-"));
  const services = new Services(
    {
      ...context,
      root,
      config: {
        ...context.config,
        services: ["supabase", "document-extractor", "core"],
      },
    },
    () => {},
  );
  try {
    await services.start();
    const starts = vi
      .mocked(run)
      .mock.calls.map(([command]) => command)
      .filter((command) => command.args.includes("--wait"));
    expect(
      starts.map((command) => [
        command.name,
        command.args[command.args.indexOf("--wait-timeout") + 1],
      ]),
    ).toEqual([
      ["supabase", "1800"],
      ["document-extractor", "180"],
      ["core", "180"],
    ]);
  } finally {
    await services.stop();
    await rm(root, { recursive: true, force: true });
  }
});
it("follows database logs while startup is pending and cleans the follower up on failure", async () => {
  const log = vi.fn();
  let failStartup!: (error: Error) => void;
  vi.mocked(run).mockImplementation(async (command) => {
    if (command.name === "supabase" && command.args.includes("up"))
      await new Promise<void>((_resolve, reject) => {
        failStartup = reject;
      });
  });
  const services = new Services(context, log);
  const startup = services.start();
  const failed = expect(startup).rejects.toThrow("Database copy failed");
  await expect.poll(() => failStartup).toBeTypeOf("function");
  expect(launch).toHaveBeenCalledWith(
    expect.objectContaining({
      name: "supabase:logs",
      args: expect.arrayContaining(["logs", "--follow", "--tail", "100"]),
    }),
    log,
  );
  const follower = vi.mocked(launch).mock.results[0]!.value;
  // The process transport can already deliver copy progress before `up --wait` returns.
  vi.mocked(launch).mock.calls[0]![1]("supabase:logs", "Copying database");
  expect(log).toHaveBeenCalledWith("supabase:logs", "Copying database");
  failStartup(new Error("Database copy failed"));
  await failed;
  expect(terminate).toHaveBeenCalledWith(follower);
  expect(run).toHaveBeenCalledWith(
    expect.objectContaining({
      name: "supabase",
      args: expect.arrayContaining(["stop", "--timeout", "30"]),
    }),
    log,
  );
  expect(await services.status()).toEqual([]);
});

it("reattaches an early log follower after Compose creates containers without failing startup", async () => {
  let finishStartup!: () => void;
  vi.mocked(run).mockImplementation(async (command) => {
    if (command.name === "supabase" && command.args.includes("--wait"))
      await new Promise<void>((resolve) => {
        finishStartup = resolve;
      });
  });
  const services = new Services(context, vi.fn());
  const startup = services.start();
  try {
    await expect.poll(() => finishStartup).toBeTypeOf("function");
    expect(
      vi
        .mocked(run)
        .mock.calls.some(([spec]) => spec.args.includes("auth-hook")),
    ).toBe(false);
    const initialFollower = vi.mocked(launch).mock.results[0]!.value;
    initialFollower.emit("exit", 0);
    await expect
      .poll(() => vi.mocked(launch).mock.calls.length, { timeout: 5000 })
      .toBe(2);
    expect(terminate).toHaveBeenCalledWith(initialFollower);
    finishStartup();
    await startup;
  } finally {
    finishStartup?.();
    await services.stop();
    await startup;
  }
});
it("keeps the web app reachable when database migrations fail", async () => {
  const root = await mkdtemp(join(tmpdir(), "service-web-start-"));
  vi.mocked(run).mockImplementation(async (command) => {
    if (command.args.includes("migrate")) throw new Error("Migration failed");
    if (command.name === "core" && command.args.includes("up"))
      expect((await stat(join(root, "ollama/unavailable"))).isDirectory()).toBe(
        true,
      );
  });
  const log = vi.fn();
  const services = new Services(
    {
      ...context,
      root,
      config: { ...context.config, services: ["supabase", "core"] },
    },
    log,
  );
  try {
    await services.start();
    expect(
      vi
        .mocked(run)
        .mock.calls.some(
          ([command]) => command.name === "core" && command.args.includes("up"),
        ),
    ).toBe(true);
    expect(
      vi
        .mocked(run)
        .mock.calls.some(([command]) => command.args.includes("stop")),
    ).toBe(false);
    expect(log).toHaveBeenCalledWith(
      "migrate",
      expect.stringContaining("Database migration failed"),
      "stderr",
    );
  } finally {
    await services.stop();
    await rm(root, { recursive: true, force: true });
  }
});
it("does not start Colima after cancellation or when VM management is disabled", async () => {
  vi.mocked(run).mockRejectedValueOnce(new Error("Docker is offline"));
  await expect(
    ensureDocker(
      {
        ...context,
        config: {
          ...context.config,
          docker: { ...context.config.docker, manageColima: false },
        },
      },
      {},
      () => {},
    ),
  ).rejects.toThrow("Docker is offline");
  const controller = new AbortController();
  controller.abort();
  vi.mocked(run).mockRejectedValueOnce(new Error("Cancelled"));
  await expect(
    ensureDocker(context, {}, () => {}, controller.signal),
  ).rejects.toBeDefined();
  expect(
    vi.mocked(run).mock.calls.some(([command]) => command.name === "colima"),
  ).toBe(false);
});

it.each([true, false])(
  "owns local Supabase only when it started it (already running: %s)",
  async (alreadyRunning) => {
    const logs = vi.fn();
    vi.mocked(run).mockImplementation(async (command, log) => {
      if (command.name !== "supabase") return;
      if (command.args.includes("status") || command.args.includes("start"))
        log("supabase", "private-cli-output-for-test-only");
      if (command.args.includes("status") && !alreadyRunning)
        throw new Error("not running");
    });
    const services = new Services(
      {
        ...context,
        config: {
          ...context.config,
          development: { workspace: "/test-checkout" },
        },
      },
      logs,
    );
    await services.start();
    await services.stop();
    const commands = vi
      .mocked(run)
      .mock.calls.filter(([command]) => command.name === "supabase")
      .map(([command]) => command.args);
    expect(commands.map((args) => args.at(-1))).toEqual(
      alreadyRunning ? ["status"] : ["status", "start", "stop"],
    );
    expect(commands.flat()).not.toContain("--no-backup");
    expect(commands.flat()).not.toContain("--all");
    expect(commands.flat()).not.toContain("reset");
    expect(JSON.stringify(logs.mock.calls)).not.toContain(
      "private-cli-output-for-test-only",
    );
  },
);

it.each(["running", "stopped", "timeout"])(
  "only starts and stops an owned Ollama child and resolves readiness before starting Core (%s)",
  async (status) => {
    const root = await mkdtemp(join(tmpdir(), "service-ollama-process-"));
    vi.useFakeTimers({ fakeNodeBuiltins: true });
    const models = join(root, "models");
    const fixture = {
      ...context,
      root,
      environment: { OLLAMA_MODELS: models },
      config: configSchema.parse({
        ...context.config,
        services: ["core", "ollama"],
      }),
    };
    const log = vi.fn();
    const services = new Services(fixture, log);
    const external = status === "running";
    const refused = new TypeError("fetch failed", {
      cause: { code: "ECONNREFUSED" },
    });
    if (external)
      vi.mocked(fetch)
        .mockResolvedValueOnce(Response.json({ version: "0.1.0" }))
        .mockResolvedValueOnce(Response.json({ models: [] }));
    else {
      vi.mocked(fetch).mockRejectedValueOnce(refused);
      if (status === "timeout") vi.mocked(fetch).mockRejectedValue(refused);
      else
        vi.mocked(fetch).mockResolvedValueOnce(
          Response.json({ version: "0.40.25" }),
        );
    }
    try {
      const starting = services.start();
      if (status === "timeout") {
        await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
        await vi.advanceTimersByTimeAsync(16_000);
      }
      await starting;
      const commands = vi.mocked(launch).mock.calls.map(([spec]) => spec.name);
      expect(commands).toEqual(
        external ? ["core:logs"] : ["ollama", "core:logs"],
      );
      const core = vi
        .mocked(run)
        .mock.calls.find(([spec]) => spec.args.includes("up"))?.[0];
      expect(core?.env).toMatchObject({
        OLLAMA_EXTERNAL: String(external),
        OLLAMA_ENABLED: "true",
        OLLAMA_MODEL_DIRECTORY: external
          ? join(root, "ollama/unavailable")
          : models,
      });
      if (external) {
        expect(services.ollamaWarnings.ollamaVersionWarning?.kind).toBe(
          "older",
        );
        expect(services.ollamaModels).toBeUndefined();
      } else {
        expect(services.ollamaModels).toBe(models);
        expect(vi.mocked(fetch).mock.invocationCallOrder[1]).toBeLessThan(
          vi.mocked(run).mock.invocationCallOrder[0]!,
        );
      }
      if (status === "timeout")
        expect(log).toHaveBeenCalledWith(
          "ollama",
          expect.stringContaining("not ready"),
          "stderr",
        );
      await services.stop();
      expect(terminate).toHaveBeenCalledTimes(commands.length * 2);
    } finally {
      await services.stop();
      await rm(root, { recursive: true, force: true });
    }
  },
);

it("does not restart a crashed Ollama over a new listener on its port", async () => {
  const root = await mkdtemp(join(tmpdir(), "service-ollama-race-"));
  vi.useFakeTimers({ fakeNodeBuiltins: true });
  const services = new Services(
    {
      ...context,
      root,
      environment: { OLLAMA_MODELS: join(root, "models") },
      config: configSchema.parse({ ...context.config, services: ["ollama"] }),
    },
    vi.fn(),
  );
  vi.mocked(fetch)
    .mockRejectedValueOnce(
      new TypeError("fetch failed", { cause: { code: "ECONNREFUSED" } }),
    )
    .mockResolvedValueOnce(Response.json({ version: "0.40.25" }))
    .mockResolvedValueOnce(Response.json({ version: "0.4.0" }));
  try {
    await services.start();
    vi.mocked(launch).mock.results[0]!.value.emit("exit", 1);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(launch).toHaveBeenCalledOnce();
    expect(services.ollamaModels).toBeUndefined();
    expect(services.ollamaWarnings.ollamaStorageWarning).toBe("unverified");
  } finally {
    await services.stop();
    await rm(root, { recursive: true, force: true });
  }
});
