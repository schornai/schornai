import "server-only";
import type {
  SupabaseClient,
  SupabaseDatabase,
} from "@schornio/aibox-package-database/_shared/_types";
import type { Storage } from "@schornio/aibox-package-database/storage/_types";
import { StorageSession } from "@schornio/aibox-package-database/storage/_utils/StorageSession";
import { createClient } from "@supabase/supabase-js";
import { getEnvSafe } from "@schornio/aibox-package-utils/getEnvSafe";
import { inspect } from "@schornio/aibox-package-database/storage/inspect";
import { mcpRequestOrigin } from "./mcp/requestOrigin";
import { previewLinkMessage } from "./htmlPreviewLink";
import { readManifest } from "./htmlSdk/manifest";
import { requireStorageAccess } from "@schornio/aibox-package-database/storage/requireStorageAccess";
import { sdkSource } from "./htmlSdk/client";
import { storageOriginalResponse } from "./storageOriginalResponse";
import { validateStoragePath } from "@schornio/aibox-package-database/storage/validatePath";

type Repository = Extract<Storage, { type: "documentRepository" }>;
type Preview = {
  storage: Repository;
  folder: string;
  path: string;
  accessToken?: string;
  expires: number;
  sdk?: {
    key: string;
    userId: string;
    sessionId: string;
    expires: number;
    opened?: boolean;
    updatedAt: string;
    manifest: string;
    enabled: Set<string>;
    pending?: { id: string; digest: string; expires: number };
  };
};

// A sandboxed document has an opaque origin. Its module imports and fetch()
// have no app session. Give it only a short-lived, read-only folder URL.
// Keep the caller's access token server-side, never the refresh token or cookies.
// Next compiles actions and route handlers into separate bundles in one web process.
const registry = globalThis as typeof globalThis & {
  htmlPreviews?: Map<string, Preview>;
};
const previews = (registry.htmlPreviews ??= new Map());
const lifetime = 15 * 60 * 1000;
const resumeWindow = 60 * 60 * 1000;
const prefix = (id: string) => `/api/storage-file/preview/${id}/`;

// Keep only the parent-bound SDK state for sleeping tabs. A renewal must
// never extend the lifetime of a credentialless asset URL or its token.
function scheduleCleanup(id: string, preview: Preview) {
  function cleanup() {
    if (preview.expires <= Date.now()) delete preview.accessToken;
    const until = preview.accessToken
      ? preview.expires
      : (preview.sdk?.expires ?? 0) + resumeWindow;
    if (until <= Date.now()) previews.delete(id);
    else setTimeout(cleanup, until - Date.now()).unref();
  }
  cleanup();
}

// Supabase rotates access tokens during one login. A new login (even as
// the same user) cannot inherit this preview's outstanding confirmations.
async function sdkLogin(supabase: SupabaseClient, token: string) {
  const { data, error } = await supabase.auth.getClaims(token);
  if (error && (error.status === 0 || (error.status ?? 0) >= 500)) throw error;
  const claims = data?.claims;
  if (
    error ||
    !claims?.sub ||
    !claims.session_id ||
    !Number.isFinite(claims.exp)
  )
    return;
  const expires = Math.min(Date.now() + lifetime, claims.exp * 1000);
  if (expires <= Date.now()) return;
  return { expires, sessionId: claims.session_id, userId: claims.sub };
}

export async function openHtmlPreview(
  storage: Repository,
  path: string,
  supabase: SupabaseClient,
) {
  path = validateStoragePath(path);
  if (!/\.html?$/i.test(path)) throw new Error("INVALID_PREVIEW");
  await requireStorageAccess(storage, "read", { supabase });
  const session = new StorageSession({
    storage,
    supabaseStorage: supabase.storage,
  });
  const file = await inspect(path, session);
  if (!file?.file) throw new Error("FILE_NOT_FOUND");
  // Only transport an access token. Authorization comes from RLS above and
  // on every resource read, not the contents of the browser session.
  const { data } = await supabase.auth.getSession();
  if (!data.session?.access_token) throw new Error("NOT_AUTHORIZED");
  const id = crypto.randomUUID();
  const expires = Math.min(
    Date.now() + lifetime,
    (data.session.expires_at ?? 0) * 1000,
  );
  if (expires <= Date.now()) throw new Error("NOT_AUTHORIZED");
  if (previews.size >= 4096) throw new Error("PREVIEW_CAPACITY");
  const folder = path.slice(0, path.lastIndexOf("/") + 1);
  // Keep static HTML usable even if an optional manifest is unreadable.
  const manifest = await readManifest(folder, session).catch(() => undefined);
  const key = crypto.randomUUID();
  const login =
    manifest && (await sdkLogin(supabase, data.session.access_token));
  const preview: Preview = {
    accessToken: data.session.access_token,
    expires,
    folder,
    path,
    sdk:
      manifest && login
        ? {
            ...login,
            enabled: new Set(),
            key,
            manifest: JSON.stringify(manifest),
            updatedAt: file.updatedAtISO,
          }
        : undefined,
    storage,
  };
  previews.set(id, preview);
  scheduleCleanup(id, preview);
  return {
    sdk: preview.sdk ? { expires: preview.sdk.expires, id, key } : undefined,
    url: prefix(id) + encodeURIComponent(file.name),
  };
}

/** The key stays in the parent app. The scoped URL by itself never enables SDK calls. */
export async function resolveHtmlSdk(
  id: string,
  key: string,
  supabase: SupabaseClient,
  mode: "request" | "renew" = "request",
) {
  const preview = previews.get(id);
  if (!preview?.sdk || preview.sdk.key !== key) return;
  const { storage, folder, sdk } = preview;
  const deadline = sdk.expires + (mode === "renew" ? resumeWindow : 0);
  if (deadline <= Date.now()) return;
  const { data, error } = await supabase.auth.getSession();
  if (error && (error.status === 0 || (error.status ?? 0) >= 500)) throw error;
  if (error || !data.session?.access_token) return;
  const login = await sdkLogin(supabase, data.session.access_token);
  if (
    !login ||
    login.userId !== sdk.userId ||
    login.sessionId !== sdk.sessionId
  )
    return;
  await requireStorageAccess(storage, "read", { supabase });
  const session = new StorageSession({
    abortSignal: AbortSignal.timeout(15000),
    storage,
    supabaseStorage: supabase.storage,
  });
  const [file, manifest] = await Promise.all([
    inspect(preview.path, session),
    readManifest(folder, session),
  ]);
  if (
    !file?.file ||
    file.updatedAtISO !== sdk.updatedAt ||
    !manifest ||
    JSON.stringify(manifest) !== sdk.manifest ||
    deadline <= Date.now() ||
    preview.sdk !== sdk
  )
    return;
  return {
    expires: sdk.expires,
    renew() {
      if (
        mode !== "renew" ||
        preview.sdk !== sdk ||
        deadline <= Date.now() ||
        login.expires <= Date.now()
      )
        return;
      sdk.expires = Math.max(sdk.expires, login.expires);
      return sdk.expires;
    },
    resources: manifest.resources,
    sdk,
    storage,
  };
}

const mimeTypes = new Map(
  Object.entries({
    avif: "image/avif",
    bmp: "image/bmp",
    css: "text/css; charset=utf-8",
    csv: "text/csv",
    gif: "image/gif",
    htm: "text/html; charset=utf-8",
    html: "text/html; charset=utf-8",
    ico: "image/x-icon",
    jpeg: "image/jpeg",
    jpg: "image/jpeg",
    js: "text/javascript; charset=utf-8",
    json: "application/json",
    m4a: "audio/mp4",
    mjs: "text/javascript; charset=utf-8",
    mov: "video/quicktime",
    mp3: "audio/mpeg",
    mp4: "video/mp4",
    ogg: "audio/ogg",
    ogv: "video/ogg",
    opus: "audio/ogg",
    otf: "font/otf",
    png: "image/png",
    svg: "image/svg+xml",
    ttf: "font/ttf",
    txt: "text/plain",
    vtt: "text/vtt",
    wav: "audio/wav",
    webm: "video/webm",
    webp: "image/webp",
    woff: "font/woff",
    woff2: "font/woff2",
  }),
);

function previewPolicy(source: string) {
  // Enforce sandboxing on the response as well, even for direct navigation.
  return [
    "sandbox allow-scripts",
    "frame-ancestors 'self'",
    "default-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "worker-src 'none'",
    "frame-src 'none'",
    `script-src 'unsafe-inline' ${source}`,
    `style-src 'unsafe-inline' ${source}`,
    `img-src data: blob: ${source}`,
    `font-src data: ${source}`,
    `media-src blob: ${source}`,
    `connect-src ${source}`,
  ].join("; ");
}

// Only the sandboxed HTML response gets this handler. Append it after the
// document so the doctype, stored original and streamed assets stay intact.
const linkHandler = new TextEncoder().encode(`
<script>
document.addEventListener("click", (event) => {
  if (!event.isTrusted || event.defaultPrevented) return;
  const link = event.target.closest?.("a[href]");
  if (!link || link.hasAttribute("download")) return;
  const href = link.getAttribute("href");
  const path = href.startsWith(location.origin + "/") ? href.slice(location.origin.length) : href;
  if (!path.startsWith("/app/databases/") && !path.startsWith("/app/documents/")) return;
  event.preventDefault();
  window.parent.postMessage({type: "${previewLinkMessage}", href}, location.origin);
});
</script>`);

export async function htmlPreviewResponse(
  request: Request,
  id: string,
  segments: string[],
) {
  const grant = previews.get(id);
  const accessToken = grant?.accessToken;
  if (!grant || !accessToken || grant.expires <= Date.now())
    throw new Error("PREVIEW_EXPIRED");
  const relative = segments.join("/");
  const path = validateStoragePath(grant.folder + relative);
  const type = mimeTypes.get(path.split(".").at(-1)!.toLowerCase());
  if (
    !type ||
    path !== grant.folder + relative ||
    segments.some((segment) => segment.includes("/"))
  )
    throw new Error("INVALID_PREVIEW_PATH");
  const destination = request.headers.get("sec-fetch-dest");
  if (
    destination === "document" ||
    destination === "serviceworker" ||
    (destination === "iframe") !== type.startsWith("text/html")
  )
    throw new Error("INVALID_DESTINATION");

  const supabase = createClient<SupabaseDatabase>(
    getEnvSafe("SUPABASE_URL"),
    getEnvSafe("SUPABASE_PUBLIC_ANON_KEY"),
    {
      accessToken: () => Promise.resolve(accessToken),
    },
  );
  const { storage } = grant;
  await requireStorageAccess(storage, "read", { supabase });
  const session = new StorageSession({
    abortSignal: request.signal,
    storage,
    supabaseStorage: supabase.storage,
  });
  // The WindowProxy survives navigation. Only the initial entry document
  // may use this SDK session, including after following a relative link.
  if (type.startsWith("text/html") && grant.sdk) {
    if (grant.sdk.opened || path !== grant.path) grant.sdk = undefined;
    else grant.sdk.opened = true;
  }
  let response: Response;
  if (relative === "schornai-sdk.js") {
    response = new Response(sdkSource);
  } else {
    const file = await inspect(path, session);
    if (!file?.file) throw new Error("FILE_NOT_FOUND");
    response = await storageOriginalResponse(request, path, session);
  }
  if (!response.ok) return response;

  const source = mcpRequestOrigin(request) + prefix(id);
  const headers = response.headers;
  headers.delete("Content-Disposition");
  headers.set("Content-Type", type);
  headers.set("Content-Security-Policy", previewPolicy(source));
  headers.set("Cache-Control", "private, no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=()",
  );
  // Only this random URL accepts credentialless CORS from an opaque frame.
  headers.set("Access-Control-Allow-Origin", "null");
  if (
    type.startsWith("text/html") &&
    response.status === 200 &&
    response.body
  ) {
    for (const header of [
      "Content-Length",
      "Accept-Ranges",
      "ETag",
      "Last-Modified",
    ])
      headers.delete(header);
    const body = response.body.pipeThrough(
      new TransformStream<Uint8Array, Uint8Array>({
        flush(controller) {
          controller.enqueue(linkHandler);
        },
      }),
    );
    return new Response(body, { headers });
  }
  return response;
}
