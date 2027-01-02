import {
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  rm,
  readdir,
  cp,
  rename,
} from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  installUpdate,
  hasLegacyLayout,
  type InstallationManifest,
} from "../packages/service/src/installer.ts";
import { control } from "../packages/service/src/control.ts";
import { initConfig, loadConfig } from "../packages/service/src/config.ts";
import { getDirectoryIntegrity } from "../packages/xrag/update/scripts/modules/integrity.ts";
import { run } from "../packages/service/src/process.ts";
import { execFile } from "node:child_process";
import { isDeepStrictEqual, promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
const installationMocks = vi.hoisted(() => ({ home: "" }));
vi.mock("node:os", async (original) => ({
  ...(await original<typeof import("node:os")>()),
  homedir: () => installationMocks.home,
}));
vi.mock("../packages/service/src/stopLegacyTranscriber.ts", () => ({
  stopLegacyTranscriber: vi.fn(),
}));
vi.mock("../packages/service/src/control.ts", () => ({
  control: vi.fn(async () => {
    throw Object.assign(new Error("Not running"), { code: "ENOENT" });
  }),
}));
vi.mock("../packages/service/src/process.ts", () => ({ run: vi.fn() }));
const dirs: string[] = [];
beforeEach(() => {
  vi.mocked(run).mockReset();
  vi.mocked(control)
    .mockReset()
    .mockRejectedValue(
      Object.assign(new Error("Not running"), { code: "ENOENT" }),
    );
});

it.each([
  {
    change: "version",
    services: [],
    expected: "Unsupported installation bundle",
  },
  {
    change: "native-platform",
    services: ["ollama"],
    expected: "native binaries do not match",
  },
  {
    change: "image-architecture",
    services: ["supabase"],
    expected: "Docker image architecture does not match",
  },
])(
  "rejects $change mismatches before stopping services or replacing installed files",
  async ({ change, services, expected }) => {
    const { bundle, machine, config } = await fixture();
    const configuration = JSON.parse(await readFile(config, "utf8"));
    configuration.services = services;
    await writeFile(config, JSON.stringify(configuration));
    const manifestPath = join(bundle, "installation.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    if (change === "version") manifest.version = 2;
    if (change === "image-architecture")
      manifest.arch = "unsupported-architecture";
    await writeFile(manifestPath, JSON.stringify(manifest));
    await expect(installUpdate(bundle)).rejects.toThrow(expected);
    expect(await readFile(join(machine, "apps/service/cli.mjs"), "utf8")).toBe(
      "old service",
    );
    expect(control).not.toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
  },
);

it("uses the default installation config and tolerates absent optional native runtimes", async () => {
  const { bundle, machine } = await fixture();
  const manifestPath = join(bundle, "installation.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  manifest.platform = process.platform;
  await writeFile(manifestPath, JSON.stringify(manifest));
  vi.stubEnv("SCHORNAI_CONFIG", undefined);
  vi.stubEnv("SCHORNAI_HOME", machine);
  await installUpdate(bundle);
  expect(await readFile(join(machine, "apps/service/cli.mjs"), "utf8")).toBe(
    "new service",
  );
  expect(run).not.toHaveBeenCalled();
});

it("waits for an unmanaged daemon to stop, then resumes it with the new runtime", async () => {
  const { bundle, machine } = await fixture();
  vi.stubEnv("SCHORNAI_SERVICE_UPDATE", "");
  const running = { pid: 123, state: "running" as const, services: [] };
  vi.mocked(control)
    .mockResolvedValueOnce(running)
    .mockResolvedValueOnce(running)
    .mockResolvedValueOnce(running);
  await installUpdate(bundle);
  expect(vi.mocked(control).mock.calls.map(([, action]) => action)).toEqual([
    "status",
    "stop",
    "status",
    "status",
  ]);
  expect(run).toHaveBeenCalledWith(
    expect.objectContaining({
      args: [
        join(machine, "apps/service/cli.mjs"),
        "service",
        "start",
        "--config",
        join(machine, "config.json"),
      ],
    }),
    expect.any(Function),
  );
});

it.each(["initial-probe", "shutdown-probe", "timeout"])(
  "leaves installed files intact when daemon shutdown fails at %s",
  async (failure) => {
    const { bundle, machine } = await fixture();
    vi.stubEnv("SCHORNAI_SERVICE_UPDATE", "");
    const denied = Object.assign(new Error("not permitted"), {
      code: "EACCES",
    });
    const running = { pid: 123, state: "running" as const, services: [] };
    if (failure === "initial-probe")
      vi.mocked(control).mockRejectedValue(denied);
    else if (failure === "shutdown-probe")
      vi.mocked(control)
        .mockResolvedValueOnce(running)
        .mockResolvedValueOnce(running)
        .mockRejectedValue(denied);
    else {
      let now = 0;
      vi.spyOn(Date, "now").mockImplementation(() => now);
      vi.mocked(control).mockImplementation(async (_, action) => {
        if (action === "status") now += 120_001;
        return running;
      });
    }
    await expect(installUpdate(bundle)).rejects.toThrow(
      failure === "timeout"
        ? "Service did not stop for update"
        : "not permitted",
    );
    expect(await readFile(join(machine, "apps/service/cli.mjs"), "utf8")).toBe(
      "old service",
    );
  },
);

it("does not treat unreadable legacy layout metadata as an absent installation", async () => {
  const { machine } = await fixture();
  await mkdir(join(machine, "docker/docker-compose.yml"));
  await expect(hasLegacyLayout(machine)).rejects.toThrow();
});
afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});
async function writeComposeBundle(bundle: string) {
  await mkdir(join(bundle, "container/volumes"));
  await mkdir(join(bundle, "container/supabase"));
  await mkdir(join(bundle, "container/document-extractor"));
  await writeFile(
    join(bundle, "container/docker-compose.yml"),
    "name: schornai-app\nservices: {}\n",
  );
}
async function fixture(images?: InstallationManifest["images"]) {
  const root = await mkdtemp(join(tmpdir(), "service-install-"));
  dirs.push(root);
  installationMocks.home = join(root, "home");
  const bundle = join(root, "bundle");
  const machine = join(root, "machine");
  await mkdir(join(bundle, "apps/service"), { recursive: true });
  await mkdir(join(bundle, "apps/transcriber-mac"));
  await mkdir(join(bundle, "bin"));
  await mkdir(join(bundle, "container"));
  await writeFile(join(bundle, "apps/service/cli.mjs"), "new service");
  await writeFile(
    join(bundle, "apps/transcriber-mac/worker"),
    "unselected worker",
  );
  if (images) await writeComposeBundle(bundle);
  const integrity = {
    apps: await getDirectoryIntegrity(join(bundle, "apps")),
    bin: await getDirectoryIntegrity(join(bundle, "bin")),
    container: await getDirectoryIntegrity(join(bundle, "container")),
  };
  await writeFile(
    join(bundle, "installation.json"),
    JSON.stringify({
      version: 1,
      platform: "different-platform",
      arch: process.arch,
      integrity,
      images: images ?? [],
    }),
  );
  const config = join(machine, "config.json");
  await initConfig(config, images ? ["core"] : []);
  if (images) await writeFile(join(machine, "docker.env"), "");
  vi.stubEnv("SCHORNAI_CONFIG", config);
  vi.stubEnv("SCHORNAI_SERVICE_UPDATE", "1");
  await mkdir(join(machine, "apps/service"), { recursive: true });
  await writeFile(join(machine, "apps/service/cli.mjs"), "old service");
  await mkdir(join(machine, "docker/volumes/db/data"), { recursive: true });
  await writeFile(
    join(machine, "docker/volumes/db/data/keep"),
    "operator data",
  );
  return { bundle, machine, config };
}
it.each(["available", "unavailable"])(
  "checks once for unused images before importing Core when inventory is %s",
  async (inventory) => {
    const files = ["aibox_web_latest.tar", "aibox_realtime_latest.tar"];
    const { bundle, machine } = await fixture(
      files.map((file) => ({ file, services: ["core"] })),
    );
    const docker = join(machine, "bin/docker/docker");
    await mkdir(join(machine, "bin/docker"), { recursive: true });
    await writeFile(docker, "bundled Docker");
    vi.mocked(run).mockImplementation(async ({ args }) => {
      if (inventory === "unavailable" && args[0] === "image")
        throw new Error("Cannot list Docker images");
    });
    await installUpdate(bundle);
    const commands = vi.mocked(run).mock.calls.map(([command]) => command);
    expect(commands.map(({ args }) => args)).toEqual([
      ["info"],
      ["image", "ls", "--filter", "dangling=true", "--quiet", "--no-trunc"],
      ...files.map((file) => [
        "load",
        "--input",
        join(bundle, "container/images", file),
      ]),
    ]);
    expect(commands.every(({ command }) => command === docker)).toBe(true);
    expect(isDeepStrictEqual(commands[1]!.env, commands[2]!.env)).toBe(true);
  },
);
it("skips image cleanup when only third-party archives match the installed roles", async () => {
  const { bundle } = await fixture([
    { file: "aibox_db_migrate_latest.tar", services: ["supabase"] },
    { file: "external_proxy_1.tar", services: ["core"] },
  ]);
  await installUpdate(bundle);
  expect(vi.mocked(run).mock.calls.map(([command]) => command.args)).toEqual([
    ["info"],
    ["load", "--input", join(bundle, "container/images/external_proxy_1.tar")],
  ]);
});
it("validates all selected archive names before cleanup or import", async () => {
  const { bundle } = await fixture([
    { file: "aibox_web_latest.tar", services: ["core"] },
    { file: "../invalid.tar", services: ["core"] },
  ]);
  await expect(installUpdate(bundle)).rejects.toThrow(
    "Invalid image archive name",
  );
  expect(run).not.toHaveBeenCalled();
});
it("updates the portable service without installing unselected services or changing configuration/data", async () => {
  const { bundle, machine, config } = await fixture();
  const before = await readFile(config, "utf8");
  await installUpdate(bundle);
  expect(await readFile(join(machine, "apps/service/cli.mjs"), "utf8")).toBe(
    "new service",
  );
  expect(await readdir(join(machine, "apps"))).toEqual(["service"]);
  expect(await readFile(config, "utf8")).toBe(before);
  expect(
    await readFile(join(machine, "docker/volumes/db/data/keep"), "utf8"),
  ).toBe("operator data");
  await expect(
    readFile(join(machine, "apps/transcriber-mac/worker")),
  ).rejects.toMatchObject({ code: "ENOENT" });
});
it("rejects setup updates before replacing or stopping a source development runtime", async () => {
  const { bundle, machine, config } = await fixture();
  const value = JSON.parse(await readFile(config, "utf8"));
  value.development = { workspace: join(machine, "checkout") };
  await writeFile(config, JSON.stringify(value));
  await expect(installUpdate(bundle)).rejects.toThrow(
    "Setup bundles install production runtimes",
  );
  expect(await readFile(join(machine, "apps/service/cli.mjs"), "utf8")).toBe(
    "old service",
  );
  expect(run).not.toHaveBeenCalled();
});
async function legacyFixture() {
  const current = await fixture();
  const { bundle, machine, config } = current;
  await rm(config);
  await rm(join(machine, "apps/service"), { recursive: true });
  await writeFile(
    join(machine, "docker/docker-compose.yml"),
    "name: supabase\nservices: {}\n",
  );
  await writeFile(
    join(machine, "docker.env"),
    "BOX_ID=00000000-0000-4000-8000-000000000009\nPOSTGRES_PASSWORD=keep-this-password\n",
  );
  for (const name of ["node", "docker", "colima", "lima", "ollama", "ffmpeg"]) {
    await mkdir(join(bundle, "bin", name));
    await writeFile(join(bundle, "bin", name, "payload"), name);
  }
  await writeFile(join(bundle, "bin/node/node"), "installed runtime");
  await mkdir(join(bundle, "apps/schorn.ai Admin.app"));
  await writeFile(
    join(bundle, "apps/schorn.ai Admin.app/launcher"),
    "new launcher",
  );
  await writeComposeBundle(bundle);
  await writeFile(join(bundle, "xrag.tar"), "legacy downloaded archive");
  const manifest = JSON.parse(
    await readFile(join(bundle, "installation.json"), "utf8"),
  );
  manifest.platform = process.platform;
  for (const part of ["apps", "bin", "container"])
    manifest.integrity[part] = await getDirectoryIntegrity(join(bundle, part));
  await writeFile(join(bundle, "installation.json"), JSON.stringify(manifest));
  vi.stubEnv("SCHORNAI_SERVICE_UPDATE", "");
  vi.mocked(run).mockResolvedValue(undefined);
  return current;
}
it("migrates an old box with no service or config directly from a current bundle, preserving credentials and starting the daemon", async () => {
  const { bundle, machine, config } = await legacyFixture();
  await writeFile(join(machine, "docker.env"), "SERVICE_API_TOKEN=\n", {
    flag: "a",
  });
  vi.stubEnv("SERVICE_API_TOKEN", undefined);
  vi.mocked(run).mockImplementation(async (command) => {
    if (!command.args.includes("service")) return;
    // A blank old value must not shadow the freshly generated file value in
    // the replacement daemon's process environment.
    expect(command.env.SERVICE_API_TOKEN).toBeUndefined();
    expect(
      (await loadConfig(config)).environment.SERVICE_API_TOKEN,
    ).toHaveLength(64);
    expect(command.env.POSTGRES_PASSWORD).toBeUndefined();
  });
  await installUpdate(bundle);
  expect(JSON.parse(await readFile(config, "utf8"))).toMatchObject({
    id: "00000000-0000-4000-8000-000000000009",
    services: [
      "supabase",
      "core",
      "ollama",
      "transcriber-mlx",
      "document-extractor",
    ],
    sharing: { url: "http://127.0.0.1:3001" },
  });
  expect(await readFile(join(machine, "docker.env"), "utf8")).toContain(
    "POSTGRES_PASSWORD=keep-this-password",
  );
  expect(await readFile(join(machine, "docker.env"), "utf8")).toContain(
    "SERVICE_API_TOKEN=",
  );
  expect(
    await readFile(join(machine, "docker/volumes/db/data/keep"), "utf8"),
  ).toBe("operator data");
  expect(
    vi
      .mocked(run)
      .mock.calls.some(
        ([command]) =>
          command.args.includes("start") && command.args.includes("service"),
      ),
  ).toBe(true);
  expect(
    vi
      .mocked(run)
      .mock.calls.find(([command]) => command.args.includes("service"))?.[0]
      .command,
  ).toBe(join(machine, "bin/node/node"));
  await expect(
    readFile(join(machine, "service-migration.json")),
  ).rejects.toMatchObject({ code: "ENOENT" });
  const id = createHash("sha256")
    .update("legacy downloaded archive")
    .digest("hex");
  expect(
    JSON.parse(await readFile(join(machine, "service-artifacts.json"), "utf8"))[
      id
    ],
  ).toBeTruthy();
  if (process.platform === "darwin")
    expect(
      await readFile(
        join(
          installationMocks.home,
          "Applications/schorn.ai Admin.app/launcher",
        ),
        "utf8",
      ),
    ).toBe("new launcher");
});
it("finishes automatic migration on retry after the old Compose layout was already replaced", async () => {
  const { bundle, machine, config } = await legacyFixture();
  const manifestPath = join(bundle, "installation.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  manifest.images = [{ file: "web.tar", services: ["core"] }];
  await writeFile(manifestPath, JSON.stringify(manifest));
  vi.mocked(run).mockImplementation(async (command) => {
    if (command.args[0] === "load") throw new Error("Image import failed");
  });
  await cp(bundle, `${bundle}-retry`, { recursive: true });
  await expect(installUpdate(bundle)).rejects.toThrow("Image import failed");
  expect(
    await readFile(join(machine, "docker/docker-compose.yml"), "utf8"),
  ).toContain("name: schornai-app");
  expect(
    await readFile(join(machine, "service-migration.json"), "utf8"),
  ).toContain("admin-app");
  const before = await readFile(config, "utf8");
  vi.mocked(run).mockReset().mockResolvedValue(undefined);
  await rm(bundle, { recursive: true, force: true });
  await rename(`${bundle}-retry`, bundle);
  await installUpdate(bundle);
  expect(await readFile(config, "utf8")).toBe(before);
  expect(
    vi
      .mocked(run)
      .mock.calls.some(
        ([command]) =>
          command.args.includes("service") && command.args.includes("start"),
      ),
  ).toBe(true);
  await expect(
    readFile(join(machine, "service-migration.json")),
  ).rejects.toMatchObject({ code: "ENOENT" });
});
it("does not create a migration config or stop the old system when bundle verification fails", async () => {
  const { bundle, config } = await legacyFixture();
  await writeFile(join(bundle, "apps/service/cli.mjs"), "corrupt");
  await expect(installUpdate(bundle)).rejects.toThrow(
    "Expected file integrity",
  );
  await expect(readFile(config)).rejects.toMatchObject({ code: "ENOENT" });
  expect(run).not.toHaveBeenCalled();
});
it("bootstraps with the matching bundled Node when launched exactly like an old Admin XRAG action", async () => {
  const { bundle, machine } = await fixture();
  await mkdir(join(bundle, "bin/node"));
  await writeFile(
    join(bundle, "bin/node/node"),
    "#!/bin/sh\necho current-bundled-runtime\n",
    { mode: 0o755 },
  );
  await writeFile(
    join(bundle, "runtime-platform"),
    `${process.platform}-${process.arch}\n`,
  );
  await writeFile(
    join(bundle, "setup.sh"),
    await readFile(
      new URL("../packages/xrag/update/setup.sh", import.meta.url),
    ),
  );
  await mkdir(join(machine, "bin/node"), { recursive: true });
  await writeFile(
    join(machine, "bin/node/node"),
    "#!/bin/sh\necho old-runtime\nexit 1\n",
    { mode: 0o755 },
  );
  const result = await promisify(execFile)("bash", [join(bundle, "setup.sh")], {
    cwd: tmpdir(),
    env: { ...process.env, SCHORNAI_HOME: machine, SCHORNAI_NODE: "" },
  });
  expect(result.stdout).toContain("current-bundled-runtime");
  expect(result.stdout).not.toContain("old-runtime");
});
it("rejects modified bundle contents before replacing installed files", async () => {
  const { bundle, machine } = await fixture();
  await writeFile(join(bundle, "apps/service/cli.mjs"), "corrupt");
  await expect(installUpdate(bundle)).rejects.toThrow(
    "Expected file integrity",
  );
  expect(await readFile(join(machine, "apps/service/cli.mjs"), "utf8")).toBe(
    "old service",
  );
});
it("restores Docker after the legacy launcher quits before removing its old containers", async () => {
  const { bundle, machine, config } = await fixture();
  const configuration = JSON.parse(await readFile(config, "utf8"));
  configuration.docker.manageColima = true;
  await writeFile(config, JSON.stringify(configuration));
  await writeFile(
    join(machine, "docker/docker-compose.yml"),
    "name: supabase\nservices: {}\n",
  );
  let online = false;
  const events: string[] = [];
  vi.mocked(run).mockImplementation(async (command) => {
    if (command.command === "osascript") {
      events.push("quit");
      online = false;
    } else if (command.name === "docker") {
      events.push("probe");
      if (!online) throw new Error("Docker unavailable");
    } else if (command.name === "colima") {
      events.push(command.args[0]!);
      online = command.args[0] === "start";
    } else if (command.args.includes("down")) {
      expect(online).toBe(true);
      expect(command.args).not.toContain("-v");
      events.push("down");
    }
  });
  await installUpdate(bundle);
  expect(events).toEqual([
    ...(process.platform === "darwin" ? ["quit"] : []),
    "probe",
    "start",
    "down",
    "stop",
  ]);
  expect(
    await readFile(join(machine, "docker/volumes/db/data/keep"), "utf8"),
  ).toBe("operator data");
});
it("honors the supplied bootstrap Node instead of an older installed runtime", async () => {
  const { machine } = await fixture();
  await mkdir(join(machine, "bin/node"), { recursive: true });
  await writeFile(
    join(machine, "bin/node/node"),
    "#!/bin/sh\necho old-runtime\nexit 1\n",
    { mode: 0o755 },
  );
  const bootstrap = join(machine, "bootstrap-node");
  await writeFile(bootstrap, "#!/bin/sh\necho bundle-runtime\n", {
    mode: 0o755,
  });
  const script = fileURLToPath(
    new URL("../packages/xrag/update/setup.sh", import.meta.url),
  );
  const result = await promisify(execFile)("bash", [script], {
    env: { ...process.env, SCHORNAI_HOME: machine, SCHORNAI_NODE: bootstrap },
  });
  expect(result.stdout).toContain("bundle-runtime");
  expect(result.stdout).not.toContain("old-runtime");
});

it("consumes runtime staging and removes the replaced version", async () => {
  const { stat } = await import("node:fs/promises");
  const { bundle, machine } = await fixture();
  const path = join(bundle, "installation.json");
  const manifest = JSON.parse(await readFile(path, "utf8"));
  await writeFile(
    path,
    JSON.stringify({
      ...manifest,
      version: 1,
      platform: process.platform,
    }),
  );
  const before = await stat(join(bundle, "apps/service/cli.mjs"));
  await installUpdate(bundle);
  expect((await stat(join(machine, "apps/service/cli.mjs"))).ino).toBe(
    before.ino,
  );
  expect(await readdir(join(machine, "apps"))).toEqual(["service"]);
  await expect(stat(join(bundle, "apps/service"))).rejects.toMatchObject({
    code: "ENOENT",
  });
});
