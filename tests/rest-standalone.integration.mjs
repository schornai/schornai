import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { cp, readFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

// Exercise the production server with the monorepo asset layout used by the web image.
const web = resolve(import.meta.dirname, "../apps/web");
const runtime = join(web, ".next/standalone/apps/web");
await cp(join(web, "public"), join(runtime, "public"), { recursive: true });
await cp(join(web, ".next/static"), join(runtime, ".next/static"), {
  recursive: true,
});
const portProbe = createServer().listen(0, "127.0.0.1");
await once(portProbe, "listening");
const { port } = portProbe.address();
await new Promise((resolve) => portProbe.close(resolve));
const origin = "http://127.0.0.1:" + port;
const child = spawn(process.execPath, [join(runtime, "server.js")], {
  cwd: runtime,
  env: {
    ...process.env,
    NODE_ENV: "production",
    PORT: String(port),
    HOSTNAME: "127.0.0.1",
    NEXT_TELEMETRY_DISABLED: "1",
    SUPABASE_URL: "http://build.invalid",
    SUPABASE_PUBLIC_ANON_KEY: "build-only",
  },
  stdio: ["ignore", "inherit", "inherit"],
});
const exited = once(child, "exit");
try {
  const deadline = Date.now() + 30_000;
  let root;
  do {
    root = await fetch(origin + "/api/v1", { redirect: "manual" }).catch(
      () => undefined,
    );
    if (!root && child.exitCode === null) await delay(150);
  } while (!root && child.exitCode === null && Date.now() < deadline);
  assert.equal(
    root?.status,
    307,
    "The standalone API root must redirect to OpenAPI",
  );
  const spec = await fetch(new URL(root.headers.get("location"), origin));
  assert.equal(spec.status, 200);
  assert.equal(spec.headers.get("access-control-allow-origin"), "*");
  const published = await readFile(
    join(web, "public/api/v1/openapi.json"),
    "utf8",
  );
  assert.deepEqual(await spec.json(), JSON.parse(published));
  for (const resource of ["/mcp", "/api/v1"]) {
    const discovery = await fetch(
      origin + "/.well-known/oauth-protected-resource" + resource,
    );
    assert.equal((await discovery.json()).resource, origin + resource);
    const protectedUrl =
      origin + (resource === "/mcp" ? resource : resource + "/workspaces");
    const denied = await fetch(protectedUrl);
    assert.equal(denied.status, 401);
    assert.match(
      denied.headers.get("www-authenticate"),
      new RegExp("oauth-protected-resource" + resource + '"'),
    );
  }
  console.log(
    "The production server serves the checked-in OpenAPI document and challenges both OAuth resources.",
  );
} finally {
  child.kill("SIGTERM");
  await exited;
}
