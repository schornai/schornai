import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

// Integration test: isolated Docker services, no real instance or account required.
const root = resolve(import.meta.dirname, "..");
const temp = mkdtempSync(join(tmpdir(), "schorn-proxy-"));
const name = `schorn-proxy-test-${randomUUID().slice(0, 8)}`;
const image = readFileSync(join(root, "apps/proxy/Dockerfile"), "utf8").match(
  /^FROM (\S+)/m,
)[1];
const docker = (...args) =>
  execFileSync("docker", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
let network = false;
try {
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-days",
      "1",
      "-subj",
      "/CN=localhost",
      "-keyout",
      join(temp, "privkey.pem"),
      "-out",
      join(temp, "fullkey.pem"),
    ],
    { stdio: "ignore" },
  );
  const template = readFileSync(
    join(root, "apps/proxy/nginx.conf.template"),
    "utf8",
  )
    .replaceAll("/app/cert/", "/etc/nginx/certs/")
    .replaceAll("${WEB_ENV_URL}", "http://upstream:8081")
    .replaceAll("${REALTIME_ENV_URL}", "http://upstream:8081")
    .replaceAll("${SUPABASE_ENV_HOST}", "http://upstream:8080");
  writeFileSync(join(temp, "proxy.conf"), template);
  writeFileSync(
    join(temp, "upstream.conf"),
    `server { listen 8080; client_max_body_size 512m; location / { default_type application/json; return 200 '{"storage":true,"method":"$request_method","auth":"$http_authorization","cookie":"$http_cookie","path":"$uri","query":"$args"}'; } }\nserver { listen 8081; location / { return 404 'web'; } }\n`,
  );
  docker("network", "create", name);
  network = true;
  docker(
    "create",
    "--name",
    `${name}-upstream`,
    "--network",
    name,
    "--network-alias",
    "upstream",
    image,
  );
  docker(
    "cp",
    `${temp}/upstream.conf`,
    `${name}-upstream:/etc/nginx/conf.d/default.conf`,
  );
  docker("start", `${name}-upstream`);
  docker("create", "--name", name, "--network", name, image);
  docker("cp", `${temp}/proxy.conf`, `${name}:/etc/nginx/conf.d/default.conf`);
  docker("cp", temp, `${name}:/etc/nginx/certs`);
  docker("start", name);
  const request = async (path, method = "GET") => {
    const output = docker(
      "exec",
      name,
      "curl",
      "--max-time",
      "5",
      "-k",
      "-sS",
      "-i",
      "-X",
      method,
      "-H",
      "Authorization: Bearer test-secret",
      "-H",
      "Cookie: test=secret",
      ...(method === "PUT" ? ["--data-binary", "fixture"] : []),
      "https://127.0.0.1" + path,
    );
    const boundary = output.indexOf("\r\n\r\n");
    const head = output.slice(0, boundary).split("\r\n");
    return {
      status: Number(head[0].split(" ")[1]),
      headers: Object.fromEntries(
        head.slice(1).map((line) => {
          const colon = line.indexOf(":");
          return [
            line.slice(0, colon).toLowerCase(),
            line.slice(colon + 1).trim(),
          ];
        }),
      ),
      body: output.slice(boundary + 4),
    };
  };
  let response;
  for (let retry = 0; retry < 30; retry++) {
    try {
      response = await request(
        "/storage/v1/object/sign/files/a.txt?token=fixture",
      );
      break;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  assert.equal(response?.status, 200);
  assert.deepEqual(JSON.parse(response.body), {
    storage: true,
    method: "GET",
    auth: "",
    cookie: "",
    path: "/storage/v1/object/sign/files/a.txt",
    query: "token=fixture",
  });
  assert.match(response.headers["content-security-policy"], /sandbox/);
  assert.match(response.headers["cache-control"], /no-store/);
  assert.equal(response.headers["x-content-type-options"], "nosniff");
  assert.equal(
    (
      await request(
        "/storage/v1/object/upload/sign/files/a.txt?token=fixture",
        "PUT",
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await request(
        "/storage/v1/object/upload/sign/files/a.txt?token=fixture",
        "POST",
      )
    ).status,
    403,
  );
  assert.equal((await request("/storage/v1/bucket/files")).status, 404);
  assert.equal(
    (
      await request(
        "/storage/v1/object/sign/files/a.txt?token=fixture",
        "DELETE",
      )
    ).status,
    403,
  );
  const preflight = await request(
    "/storage/v1/object/upload/sign/files/a.txt?token=fixture",
    "OPTIONS",
  );
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers["access-control-allow-origin"], "*");
  assert(!docker("logs", name).includes("token=fixture"));
  console.log(
    "Signed Storage proxy: GET/PUT, header isolation, CSP, method restrictions and token-log suppression passed.",
  );
} catch (error) {
  for (const container of [name, `${name}-upstream`]) {
    try {
      console.error(docker("logs", container));
    } catch {}
  }
  throw error;
} finally {
  for (const container of [name, `${name}-upstream`]) {
    try {
      docker("rm", "-f", container);
    } catch {}
  }
  if (network) {
    try {
      docker("network", "rm", name);
    } catch {}
  }
  rmSync(temp, { recursive: true, force: true });
}
