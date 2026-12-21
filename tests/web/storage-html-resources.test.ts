import { beforeEach, expect, it, vi } from "vitest";
import { GET } from "../../apps/web/app/api/storage-file/preview/[id]/[...path]/route";
import { storageHtmlPreview } from "../../apps/web/app/_actions/storageHtmlPreview";

const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  inspect: vi.fn(),
  sign: vi.fn(),
  backup: vi.fn(),
  userSession: vi.fn(),
  client: vi.fn(),
}));
vi.mock("@/lib/serverActionClient", () => ({
  serverActionClient: {
    inputSchema: (schema: any) => ({
      action: (handler: any) => (input: any) =>
        handler({ parsedInput: schema.parse(input) }),
    }),
  },
}));
vi.mock("@/lib/supabase/createSupabaseServerClient", () => ({
  createSupabaseServerClient: async () => ({
    storage: { from: vi.fn() },
    auth: { getSession: mocks.userSession },
  }),
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: mocks.client }));
vi.mock(
  "@schornio/aibox-package-database/storage/requireStorageAccess",
  () => ({ requireStorageAccess: mocks.access }),
);
vi.mock("@schornio/aibox-package-database/storage/inspect", () => ({
  inspect: mocks.inspect,
}));
vi.mock("@schornio/aibox-package-database/storage/getFileTextBackup", () => ({
  getFileTextBackup: mocks.backup,
}));

const storage = {
  type: "documentRepository",
  documentRepositoryId: "repo",
  workspaceId: "workspace",
} as const;
const start = (path = "site/start #1.html") =>
  storageHtmlPreview({ storage, path }) as unknown as Promise<{ url: string }>;
const load = (url: string, path: string, dest = "empty") => {
  const id = url.split("/").at(-2)!;
  return GET(
    new Request("http://internal/" + path, {
      headers: {
        "sec-fetch-dest": dest,
        "x-forwarded-host": "box.test:3000",
        "x-forwarded-proto": "https",
      },
    }),
    { params: Promise.resolve({ id, path: path.split("/") }) },
  );
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.userSession.mockResolvedValue({
    data: {
      session: {
        access_token: "private-user-token",
        expires_at: Math.floor(Date.now() / 1000) + 3600,
      },
    },
  });
  mocks.inspect.mockImplementation(async (path: string) => ({
    file: true,
    name: path.split("/").at(-1),
    path,
  }));
  mocks.client.mockReturnValue({
    storage: { from: () => ({ createSignedUrl: mocks.sign }) },
  });
  mocks.sign.mockResolvedValue({
    data: { signedUrl: "https://storage.test/signed" },
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response("stored bytes", {
          headers: {
            "Content-Type": "text/plain",
            "Content-Length": "12",
            ETag: '"original"',
          },
        }),
    ),
  );
});

it("opens only an authorized document repository HTML original in a credentialless sandbox", async () => {
  const { url } = await start();
  expect(url).toMatch(
    /^\/api\/storage-file\/preview\/[a-f0-9-]+\/start%20%231.html$/,
  );
  const response = await load(url, "start #1.html", "iframe");
  expect(response.status).toBe(200);
  const html = await response.text();
  expect(html).toMatch(/^stored bytes\s*<script>/);
  expect(html).toContain("schornai:preview-link");
  expect(html).not.toContain("private-user-token");
  expect(response.headers.has("content-length")).toBe(false);
  expect(response.headers.has("etag")).toBe(false);
  expect(response.headers.get("content-type")).toContain("text/html");
  expect(response.headers.has("content-disposition")).toBe(false);
  expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  const csp = response.headers.get("content-security-policy");
  expect(csp).toContain("sandbox allow-scripts;");
  expect(csp).not.toContain("allow-same-origin");
  expect(csp).not.toMatch(/allow-popups|allow-top-navigation/);
  expect(csp).toContain("default-src 'none'");
  expect(csp).toContain("base-uri 'none'");
  expect(csp).toContain(
    "connect-src https://box.test:3000" +
      url.slice(0, url.lastIndexOf("/") + 1),
  );
  expect(mocks.access).toHaveBeenCalledTimes(2);
  expect(mocks.access).toHaveBeenLastCalledWith(storage, "read", {
    supabase: mocks.client.mock.results[0]!.value,
  });
  expect(await mocks.client.mock.calls[0]![2].accessToken()).toBe(
    "private-user-token",
  );
  expect(mocks.sign).toHaveBeenCalledWith(
    "workspace/repo/site/start #1.html",
    60,
  );
  expect(JSON.stringify([...response.headers])).not.toContain(
    "private-user-token",
  );
});
it.each([
  ["js/chart.mjs", "script", "text/javascript"],
  ["dashboard.js", "script", "text/javascript"],
  ["css/layout.css", "style", "text/css"],
  ["img/poster.jpg", "image", "image/jpeg"],
  ["icon.svg", "image", "image/svg+xml"],
  ["fonts/ui.woff2", "font", "font/woff2"],
  ["data/statistics.json", "empty", "application/json"],
  ["pages/film.htm", "iframe", "text/html"],
  ["clip.mp4", "video", "video/mp4"],
])(
  "serves %s below the start directory with its own MIME type",
  async (path, dest, mime) => {
    const { url } = await start();
    const response = await load(url, path, dest);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain(mime);
    if (dest !== "iframe") {
      expect(await response.text()).toBe("stored bytes");
      expect(response.headers.get("content-length")).toBe("12");
    }
    expect(response.headers.get("access-control-allow-origin")).toBe("null");
    expect(response.headers.has("access-control-allow-credentials")).toBe(
      false,
    );
    expect(mocks.sign).toHaveBeenCalledWith("workspace/repo/site/" + path, 60);
  },
);
it("denies missing grants, expiry, revoked access, folders, internal files and direct navigation", async () => {
  vi.useFakeTimers();
  const { url } = await start();
  for (const path of [
    "../private.json",
    "..%2fother.json",
    "folder/../secret.json",
    "x.__xrag_text_write.json",
    "x.__xrag_transcript.json",
    "file.exe",
    "x\\y.js",
    "../../elsewhere.png",
  ]) {
    expect((await load(url, path)).status, path).toBe(404);
  }
  for (const [path, dest] of [
    ["index.html", "document"],
    ["icon.svg", "iframe"],
    ["worker.js", "serviceworker"],
    ["app.js", "document"],
  ] as const)
    expect((await load(url, path, dest)).status).toBe(404);
  expect((await load("/invalid/x", "app.js")).status).toBe(404);
  mocks.access.mockRejectedValueOnce(new Error("revoked"));
  expect((await load(url, "style.css")).status).toBe(404);
  mocks.inspect.mockResolvedValueOnce({ folder: true });
  expect((await load(url, "folder.json")).status).toBe(404);
  vi.advanceTimersByTime(15 * 60 * 1000);
  expect((await load(url, "style.css")).status).toBe(404);
  expect(mocks.sign).not.toHaveBeenCalled();
});
it("does not mint a grant for activity files, inaccessible files, invalid HTML paths or missing sessions", async () => {
  await expect(
    storageHtmlPreview({
      storage: { type: "activity", agentId: "a", activityId: "c" },
      path: "test.html",
    }),
  ).rejects.toThrow();
  for (const path of ["app.js", "../app.html"])
    await expect(start(path)).rejects.toThrow();
  mocks.access.mockRejectedValueOnce(new Error("denied"));
  await expect(start()).rejects.toThrow("denied");
  mocks.inspect.mockResolvedValueOnce(undefined);
  await expect(start()).rejects.toThrow("FILE_NOT_FOUND");
  mocks.userSession.mockResolvedValueOnce({ data: { session: null } });
  await expect(start()).rejects.toThrow("NOT_AUTHORIZED");
  mocks.userSession.mockResolvedValueOnce({
    data: { session: { access_token: "expired", expires_at: 1 } },
  });
  await expect(start()).rejects.toThrow("NOT_AUTHORIZED");
});
it("uses the last committed version during a write and fails closed on storage errors", async () => {
  const { url } = await start("index.html");
  mocks.backup.mockResolvedValueOnce({ blob: new Blob(["previous"]) });
  expect(await (await load(url, "data.json")).text()).toBe("previous");
  mocks.backup.mockResolvedValueOnce({});
  expect((await load(url, "data.json")).status).toBe(404);
  expect(mocks.sign).not.toHaveBeenCalled();
  mocks.sign.mockResolvedValueOnce({ error: new Error("private") });
  expect((await load(url, "data.json")).status).toBe(404);
  vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 404 }));
  expect((await load(url, "data.json")).status).toBe(404);
});
