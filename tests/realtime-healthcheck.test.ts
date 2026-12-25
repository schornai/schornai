import { Server } from "@hocuspocus/server";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { promisify } from "node:util";
import { expect, it, vi } from "vitest";
import { parse } from "yaml";

const { services } = parse(
  await readFile(
    new URL(
      "../packages/xrag/update/container/docker-compose.yml",
      import.meta.url,
    ),
    "utf8",
  ),
);
const healthcheck = services.realtimeyjs.healthcheck;
const probe = (port: number) =>
  promisify(execFile)(process.execPath, healthcheck.test.slice(2), {
    env: { PORT: String(port) },
    timeout: 5000,
  });

it("restarts installed Core containers on exit and tolerates transient startup and probe failures", () => {
  for (const service of ["web", "realtimeyjs", "proxy"])
    expect(services[service].restart).toBe("unless-stopped");
  expect(healthcheck.test.slice(0, 2)).toEqual(["CMD", "node"]);
  expect(healthcheck).toMatchObject({
    start_period: "30s",
    interval: "15s",
    timeout: "5s",
    retries: 3,
  });
});

it("opens the Realtime WebSocket without authenticating or loading a document", async () => {
  const upgrade = vi.fn();
  const authenticate = vi.fn();
  const server = new Server({
    port: 0,
    address: "127.0.0.1",
    quiet: true,
    stopOnSignals: false,
    async onUpgrade({ request }) {
      upgrade(request.url);
    },
    async onAuthenticate() {
      authenticate();
    },
  });
  try {
    await server.listen();
    await probe(server.address.port);
    expect(upgrade).toHaveBeenCalledWith("/v2/realtime");
    expect(authenticate).not.toHaveBeenCalled();
    expect(server.hocuspocus.getDocumentsCount()).toBe(0);
  } finally {
    await server.destroy();
  }
});

it.each([
  [false, "WebSocket upgrade failed"],
  [true, "WebSocket timeout"],
] as const)(
  "fails on an HTTP-only or stalled endpoint (stalled: %s)",
  async (stalled, reason) => {
    const server = createServer((_request, response) => {
      if (!stalled) response.writeHead(200).end("ok");
    });
    try {
      await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
      await expect(
        probe((server.address() as AddressInfo).port),
      ).rejects.toMatchObject({
        code: 1,
        stderr: expect.stringContaining(reason),
      });
    } finally {
      server.close();
      server.closeAllConnections();
    }
  },
);
