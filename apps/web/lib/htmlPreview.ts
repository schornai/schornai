import "server-only";
import { createClient } from "@supabase/supabase-js";
import type {
  SupabaseClient,
  SupabaseDatabase,
} from "@schornio/aibox-package-database/_shared/_types";
import type { Storage } from "@schornio/aibox-package-database/storage/_types";
import { requireStorageAccess } from "@schornio/aibox-package-database/storage/requireStorageAccess";
import { inspect } from "@schornio/aibox-package-database/storage/inspect";
import { StorageSession } from "@schornio/aibox-package-database/storage/_utils/StorageSession";
import { validateStoragePath } from "@schornio/aibox-package-database/storage/validatePath";
import { getEnvSafe } from "@schornio/aibox-package-utils/getEnvSafe";
import { mcpRequestOrigin } from "./mcp/requestOrigin";
import { previewLinkMessage } from "./htmlPreviewLink";
import { storageOriginalResponse } from "./storageOriginalResponse";

type Repository = Extract<Storage, { type: "documentRepository" }>;
type Preview = {
  storage: Repository;
  folder: string;
  accessToken: string;
  expires: number;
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
const prefix = (id: string) => `/api/storage-file/preview/${id}/`;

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
  previews.set(id, {
    storage,
    folder: path.slice(0, path.lastIndexOf("/") + 1),
    accessToken: data.session.access_token,
    expires,
  });
  setTimeout(() => previews.delete(id), expires - Date.now()).unref();
  return { url: prefix(id) + encodeURIComponent(file.name) };
}

const mimeTypes = new Map(
  Object.entries({
    html: "text/html; charset=utf-8",
    htm: "text/html; charset=utf-8",
    css: "text/css; charset=utf-8",
    js: "text/javascript; charset=utf-8",
    mjs: "text/javascript; charset=utf-8",
    json: "application/json",
    csv: "text/csv",
    txt: "text/plain",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    svg: "image/svg+xml",
    avif: "image/avif",
    ico: "image/x-icon",
    bmp: "image/bmp",
    woff: "font/woff",
    woff2: "font/woff2",
    ttf: "font/ttf",
    otf: "font/otf",
    mp3: "audio/mpeg",
    wav: "audio/wav",
    m4a: "audio/mp4",
    ogg: "audio/ogg",
    opus: "audio/ogg",
    mp4: "video/mp4",
    webm: "video/webm",
    ogv: "video/ogg",
    mov: "video/quicktime",
    vtt: "text/vtt",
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
  if (!grant || grant.expires <= Date.now()) throw new Error("PREVIEW_EXPIRED");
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
      accessToken: async () => grant.accessToken,
    },
  );
  const { storage } = grant;
  await requireStorageAccess(storage, "read", { supabase });
  const session = new StorageSession({
    storage,
    supabaseStorage: supabase.storage,
    abortSignal: request.signal,
  });
  const file = await inspect(path, session);
  if (!file?.file) throw new Error("FILE_NOT_FOUND");
  const response = await storageOriginalResponse(request, path, session);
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
