import { expect, it, vi } from "vitest";
import { removeUnusedImages } from "../packages/service/src/removeUnusedImages.ts";
import { run } from "../packages/service/src/process.ts";

vi.mock("../packages/service/src/process.ts", () => ({ run: vi.fn() }));

const docker = { name: "setup", command: "docker", env: {} };
const core = [
  "aibox_web_latest.tar",
  "aibox_realtime_latest.tar",
  "aibox_proxy_latest.tar",
];
const sha = (n: number) => `sha256:${n.toString(16).padStart(64, "0")}`;
const webCmd = JSON.stringify('CMD ["node" "apps/web/server.js"]');
const realtimeCmd = JSON.stringify(
  'CMD ["node" "./apps/realtime/appRealtime.js"]',
);
const proxyCopy = JSON.stringify(
  "COPY nginx.conf.template /etc/nginx/templates/default.conf.template # buildkit",
);
const migrationEntry = JSON.stringify(
  'ENTRYPOINT ["/bin/sh" "/app/migrate-entrypoint.sh"]',
);
const image = (n: number, reference = "aibox-web:latest") => ({
  id: sha(n),
  tags: [],
  digests: [],
  labels: { "ai.schorn.xrag.image": reference },
});
const legacyWeb = {
  ...image(1),
  labels: null,
  user: "node",
  workdir: "/app",
  entrypoint: ["docker-entrypoint.sh"],
  cmd: ["node", "apps/web/server.js"],
};

async function cleanup(responses: (string[] | Error)[], files = core) {
  const log = vi.fn();
  vi.mocked(run)
    .mockReset()
    .mockImplementation(async (spec, write) => {
      const response = responses.shift();
      if (!response || response instanceof Error) throw response;
      write(spec.name, "private stderr", "stderr");
      for (const line of response) write(spec.name, line, "stdout");
    });
  await removeUnusedImages(
    docker,
    files.map((file) => ({ file })),
    log,
  );
  const commands = vi.mocked(run).mock.calls.map(([spec]) => spec.args);
  expect(JSON.stringify(log.mock.calls)).not.toContain("private");
  expect(responses).toEqual([]);
  return { commands, log };
}

it("removes only untagged XRAG images for selected roles, protecting all containers and newly tagged images", async () => {
  const running = "a".repeat(64);
  const stopped = "b".repeat(64);
  const rows = [
    image(1),
    image(2, "aibox-realtime:latest"),
    { ...image(3, "aibox-proxy:latest"), tags: null, digests: null },
    image(4, "aibox-db-migrate:latest"),
    image(5, "aibox-foreign:latest"),
    { ...image(6), tags: ["keep:backup"] },
    { ...image(7), digests: [`private@${sha(7)}`] },
    { ...image(8), labels: null },
    { ...image(9), tags: undefined },
  ];
  const ids = rows.map(({ id }) => id);
  const { commands, log } = await cleanup([
    [...ids, sha(1), sha(10), sha(11)],
    [running, stopped],
    [sha(10), sha(11)],
    rows.map((row) => JSON.stringify(row)),
    [webCmd],
    [realtimeCmd],
    [proxyCopy],
    [sha(1), sha(3), sha(11)], // Image 2 acquired a tag during inspection.
    [],
  ]);
  expect(commands).toEqual([
    ["image", "ls", "--filter", "dangling=true", "--quiet", "--no-trunc"],
    ["container", "ls", "--all", "--quiet", "--no-trunc"],
    ["container", "inspect", "--format", "{{.Image}}", running, stopped],
    [
      "image",
      "inspect",
      "--format",
      expect.not.stringContaining("Env"),
      ...ids,
    ],
    ...[1, 2, 3].map((id) => [
      "image",
      "history",
      "--no-trunc",
      "--format",
      "{{json .CreatedBy}}",
      sha(id),
    ]),
    commands[0],
    ["image", "rm", "--no-prune", sha(1), sha(3)],
  ]);
  expect(log).toHaveBeenCalledWith(
    "setup",
    expect.stringContaining("Removed 2"),
  );
});

it("recognizes pre-label Web, Realtime and migration builds only with matching BuildKit history", async () => {
  const rows = [
    legacyWeb,
    {
      ...legacyWeb,
      id: sha(2),
      cmd: ["node", "./apps/realtime/appRealtime.js"],
    },
    {
      ...legacyWeb,
      id: sha(3),
      labels: {},
      user: null,
      entrypoint: ["/bin/sh", "/app/migrate-entrypoint.sh"],
      cmd: null,
    },
    { ...legacyWeb, id: sha(4) }, // Another Next.js monorepo with the same CMD.
    { ...legacyWeb, id: sha(5), user: "root" },
    { ...legacyWeb, id: sha(6), labels: { owner: "private" } },
    { ...legacyWeb, id: sha(7), cmd: ["node", "other.js"] },
    {
      ...legacyWeb,
      id: sha(8),
      workdir: "/",
      entrypoint: ["/docker-entrypoint.sh"],
      cmd: ["nginx", "-g", "daemon off;"],
    },
  ];
  const ids = rows.map(({ id }) => id);
  const { commands } = await cleanup(
    [
      ids,
      [],
      rows.map((row) => JSON.stringify(row)),
      [
        webCmd,
        JSON.stringify(
          `RUN /bin/sh -c node -e "require('node:module').createRequire('/app/apps/web/server.js')('undici')" # buildkit`,
        ),
      ],
      [
        realtimeCmd,
        JSON.stringify(
          "COPY ./apps/realtime/dist/rollup/appRealtime.js ./apps/realtime/appRealtime.js # buildkit",
        ),
      ],
      [
        migrationEntry,
        JSON.stringify(
          "COPY packages/xrag/update/database/migration/migrate-entrypoint.sh /app # buildkit",
        ),
      ],
      [webCmd, JSON.stringify("COPY private /app # buildkit")],
      ids,
      [],
    ],
    [...core, "aibox_db_migrate_latest.tar"],
  );
  expect(commands.slice(3, 7)).toEqual(
    [1, 2, 3, 4].map((id) => [
      "image",
      "history",
      "--no-trunc",
      "--format",
      "{{json .CreatedBy}}",
      sha(id),
    ]),
  );
  expect(commands.at(-1)).toEqual([
    "image",
    "rm",
    "--no-prune",
    sha(1),
    sha(2),
    sha(3),
  ]);
});

it.each([
  { reason: "invalid image ID", responses: [["--force"]] },
  { reason: "invalid container ID", responses: [[sha(1)], ["bad"]] },
  { reason: "missing container", responses: [[sha(1)], ["a".repeat(64)], []] },
  {
    reason: "unknown container image",
    responses: [[sha(1)], ["a".repeat(64)], ["bad"]],
  },
  { reason: "missing image", responses: [[sha(1)], [], []] },
  {
    reason: "wrong image",
    responses: [[sha(1)], [], [JSON.stringify(image(2))]],
  },
  { reason: "malformed output", responses: [[sha(1)], [], ["private data"]] },
  {
    reason: "failed recheck",
    responses: [
      [sha(1)],
      [],
      [JSON.stringify(image(1))],
      [webCmd],
      new Error("private data"),
    ],
  },
])(
  "skips cleanup on $reason without exposing Docker output",
  async ({ responses }) => {
    const { commands, log } = await cleanup(responses);
    expect(commands.some((args) => args.includes("rm"))).toBe(false);
    expect(log).toHaveBeenCalledWith(
      "setup",
      expect.stringContaining("Could not finish"),
      "stderr",
    );
  },
);

it("preserves downstream builds with an inherited label", async () => {
  const { commands } = await cleanup([
    [sha(1)],
    [],
    [JSON.stringify(image(1))],
    [JSON.stringify("COPY custom /app # buildkit"), webCmd],
  ]);
  expect(commands.some((args) => args.includes("rm"))).toBe(false);
});

it("leaves an image alone if it is no longer dangling", async () => {
  const { commands, log } = await cleanup([
    [sha(1)],
    [],
    [JSON.stringify(image(1))],
    [webCmd],
    [],
  ]);
  expect(commands.some((args) => args.includes("rm"))).toBe(false);
  expect(log).not.toHaveBeenCalled();
});

it("does not force or retry a Docker removal conflict", async () => {
  const { commands, log } = await cleanup([
    [sha(1)],
    [],
    [JSON.stringify(image(1))],
    [webCmd],
    [sha(1)],
    new Error("private conflict"),
  ]);
  expect(commands.at(-1)).toEqual(["image", "rm", "--no-prune", sha(1)]);
  expect(log).toHaveBeenCalledWith(
    "setup",
    expect.stringContaining("Could not finish"),
    "stderr",
  );
});
