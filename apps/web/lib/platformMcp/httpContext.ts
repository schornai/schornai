import { getRealtimeServerToken } from "@schornio/aibox-realtime/server/getRealtimeServerToken";
import { ServerRealtimeWebsocketProvider } from "@schornio/aibox-realtime/server/ServerRealtimeWebsocketProvider";
import { xragFileDownloadUrl } from "@/lib/xrag/downloadUrl";
import type { PlatformContext } from "@schornio/aibox-realtime/platform/registry";
import type { authenticatePlatformMcp } from "./authenticate";

export function httpPlatformContext(
  auth: NonNullable<Awaited<ReturnType<typeof authenticatePlatformMcp>>>,
  origin: string,
): PlatformContext {
  return {
    ...auth,
    xragUploadUrls: (path, token) => {
      const url = new URL(
        "/api/xrag/upload/" + path.split("/").map(encodeURIComponent).join("/"),
        origin,
      );
      url.searchParams.set("token", token);
      return {
        url: url.href,
        resumableEndpoint: new URL("/api/storage/upload/resumable/sign", origin)
          .href,
      };
    },
    xragDownloadUrl: (signedUrl) =>
      new URL(xragFileDownloadUrl(signedUrl), origin).href,
    getSsoConfig: () => {
      const supabaseUrl = process.env.SUPABASE_URL;
      const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (!supabaseUrl || !supabaseServiceRoleKey)
        throw new Error("SSO_NOT_CONFIGURED");
      return { supabaseUrl, supabaseServiceRoleKey };
    },
    serverToken: getRealtimeServerToken(),
    websocketProvider: new ServerRealtimeWebsocketProvider(),
  };
}

/** Signed Storage URLs can point at an internal Docker hostname. Keep MCP result fields intact. */
export function publicStorageResult(
  name: string,
  value: unknown,
  origin: string,
) {
  const upload =
    name === "platform_file_upload_url" ||
    name === "platform_activity_file_upload_url" ||
    name === "platform_asset_upload_url";
  const avatar =
    (name === "platform_profile_avatar_download" ||
      name === "platform_user_avatar_download") &&
    value &&
    typeof value === "object" &&
    "expiresIn" in value;
  if (!upload && !avatar && name !== "platform_file_download") return value;
  const key = upload ? "signedUrl" : "url";
  const result = value as Record<string, unknown> | null;
  if (!result || typeof result[key] !== "string")
    throw new Error("INVALID_CAPABILITY");
  const url = new URL(result[key]);
  const prefix = upload
    ? "/storage/v1/object/upload/sign/"
    : "/storage/v1/object/sign/";
  if (
    !url.pathname.startsWith(prefix) ||
    !url.searchParams.get("token") ||
    url.searchParams.getAll("token").length !== 1
  )
    throw new Error("INVALID_CAPABILITY");
  return { ...result, [key]: origin + url.pathname + url.search };
}
