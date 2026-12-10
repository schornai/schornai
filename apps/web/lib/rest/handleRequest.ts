import { requirePlatformAccess } from "@schornio/aibox-package-database/mcp/platformAccess";
import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { createPlatformTools } from "@schornio/aibox-realtime/platform/tools";
import { bodyLimit, readQuery, restInputSchema } from "./input";
import {
  httpPlatformContext,
  publicStorageResult,
} from "../platformMcp/httpContext";
import { authenticatePlatformMcp } from "../platformMcp/authenticate";
import { readLimitedText } from "../platformMcp/http";
import { mcpRequestOrigin } from "../mcp/requestOrigin";
import { chatEvents } from "./chatEvents";
import { matchRestRoute, operationInput } from "./routes";

const commonHeaders = {
  "Cache-Control": "private, no-store",
  Vary: "Origin",
  "Access-Control-Expose-Headers": "WWW-Authenticate, Allow",
};
function failure(status: number, code: string, headers: HeadersInit = {}) {
  return Response.json(
    { error: code },
    { status, headers: { ...commonHeaders, ...headers } },
  );
}

export async function restRequest(request: Request, path: string[]) {
  const matches = matchRestRoute(path);
  if (!matches.length) return failure(404, "not_found");
  const allow = [...matches.map(({ route }) => route.method), "OPTIONS"].join(
    ", ",
  );
  if (request.method === "OPTIONS")
    return new Response(null, {
      status: 204,
      headers: {
        ...commonHeaders,
        Allow: allow,
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": allow,
        "Access-Control-Allow-Headers":
          "Authorization, Content-Type, Last-Event-ID",
      },
    });
  const match = matches.find(({ route }) => request.method === route.method);
  if (!match) return failure(405, "method_not_allowed", { Allow: allow });
  let cors: Record<string, string> = {};
  try {
    const origin = mcpRequestOrigin(request);
    const resource = origin + "/api/v1";
    const auth = await authenticatePlatformMcp(request, resource);
    if (!auth)
      return failure(401, "invalid_token", {
        "WWW-Authenticate": `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource/api/v1"`,
        "Access-Control-Allow-Origin": "*",
      });
    const caller = request.headers.get("origin");
    if (
      caller &&
      (caller === "null" || (caller !== origin && caller !== auth.clientOrigin))
    )
      return failure(403, "forbidden");
    if (caller) cors = { "Access-Control-Allow-Origin": caller };
    const { route, ids } = match;
    const context = httpPlatformContext(auth, origin);
    const query = new URL(request.url).searchParams;
    if (route.operation === "chatEvents") {
      if (query.size) return failure(400, "invalid_request", cors);
      const response = await chatEvents(request, resource, context, ids);
      Object.entries({ ...commonHeaders, ...cors }).forEach(([key, value]) =>
        response.headers.set(key, value),
      );
      response.headers.set("Cache-Control", "private, no-store, no-transform");
      return response;
    }
    const operation = createPlatformTools(context).find(
      (tool) => tool.name === route.operation,
    );
    if (!operation) return failure(403, "insufficient_scope", cors);
    const { properties = {} } = restInputSchema(route, operation.inputSchema);
    let fields: Record<string, unknown> = {};
    if (route.method === "GET" || route.method === "DELETE") {
      if (request.body) return failure(400, "invalid_request", cors);
      fields = readQuery(query, properties);
      if (
        route.operation === "platform_files_list" ||
        route.operation === "platform_file_inspect"
      )
        fields.path ??= "";
    } else {
      if (query.size) return failure(400, "invalid_request", cors);
      if (request.body) {
        if (
          request.headers
            .get("content-type")
            ?.split(";")[0]
            ?.trim()
            .toLowerCase() !== "application/json"
        )
          return failure(415, "expected_json", cors);
        const body: unknown = JSON.parse(
          await readLimitedText(
            request,
            bodyLimit(route.operation),
            "BODY_TOO_LARGE",
          ),
        );
        if (
          !body ||
          Array.isArray(body) ||
          typeof body !== "object" ||
          Object.keys(body).some((key) => !Object.hasOwn(properties, key))
        )
          return failure(400, "invalid_request", cors);
        fields = body as Record<string, unknown>;
      }
    }
    let result = publicStorageResult(
      operation.name,
      await operation.execute(operationInput(route, ids, fields)),
      origin,
    );
    if (
      route.operation === "platform_repositories_list" &&
      Array.isArray(result)
    ) {
      result = result.map((repository) => {
        let canUpload = false;
        try {
          requirePlatformAccess(
            context.claims,
            context.level,
            "editor",
            repository.workspaceId,
          );
          canUpload = true;
        } catch {
          /* Read-only repository for this caller. */
        }
        return { ...repository, canUpload };
      });
    }
    if (
      route.location &&
      (route.operation.endsWith("_file_upload_url") ||
        route.operation === "platform_file_download")
    ) {
      const file = result as {
        url?: string;
        signedUrl?: string;
        expiresIn?: number;
      };
      result = {
        url: file.signedUrl ?? file.url,
        ...(file.expiresIn !== undefined && { expiresIn: file.expiresIn }),
      };
    }
    if (!operation.readOnly) revalidatePath("/", "layout");
    const unavailable =
      typeof result === "object" &&
      result !== null &&
      "status" in result &&
      result.status === "unavailable";
    return Response.json(result === undefined ? {} : result, {
      status: unavailable ? 422 : (route.status ?? 200),
      headers: { ...commonHeaders, ...cors },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (
      error instanceof ZodError ||
      error instanceof SyntaxError ||
      [
        "INVALID_REQUEST",
        "INVALID_FILE_PATH",
        "INVALID_FILE_NAME",
        "AUDIO_FILE_REQUIRED",
        "INVALID_AVATAR_PATH",
        "ACTIVITY_STORAGE_REQUIRED",
        "AMBIGUOUS_STORAGE",
        "STORAGE_REQUIRED",
        "MODEL_API_KEY_REQUIRED",
        "CONNECTION_CREDENTIALS_REQUIRED",
        "AUTOMATION_DATE_PAST",
        "AUTOMATION_FILE_REQUIRED",
        "XRAG_INVALID_SELECTION",
        "XRAG_WORKSPACE_REQUIRED",
      ].includes(message)
    )
      return failure(400, "invalid_request", cors);
    if (message === "BODY_TOO_LARGE" || message === "FILE_TOO_LARGE")
      return failure(413, "body_too_large", cors);
    if (
      [
        "NOT_AUTHORIZED",
        "PLATFORM_TOOL_DISABLED",
        "STORAGE_NOT_AUTHORIZED",
        "CHAT_ACCESS_DENIED",
        "AUTOMATION_FILE_OUTSIDE_SCOPE",
      ].includes(message)
    )
      return failure(403, "forbidden", cors);
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "42501"
    )
      return failure(403, "forbidden", cors);
    if (
      (error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "PGRST116") ||
      [
        "NOT_FOUND",
        "FILE_NOT_FOUND",
        "AUTOMATION_NOT_FOUND",
        "ARTIFACT_PUBLICATION_NOT_FOUND",
        "CONNECTION_NOT_FOUND",
      ].includes(message)
    )
      return failure(404, "not_found", cors);
    if (
      [
        "CHAT_BUSY",
        "FILE_ALREADY_EXISTS",
        "FILE_PROCESSING_IN_PROGRESS",
        "APPROVAL_NOT_PENDING",
        "XRAG_IDENTITY_CHANGED",
        "XRAG_IDENTITY_EXISTS",
        "XRAG_IMPORT_CONFLICT",
        "XRAG_SOURCE_CHANGED",
        "CHAT_NOT_FAILED",
        "TOOL_APPROVAL_REQUIRED",
        "FILE_NOT_PROCESSED",
        "DRAFT_NOT_EDITABLE",
        "MESSAGE_REQUIRED",
      ].includes(message)
    )
      return failure(409, message.toLowerCase(), cors);
    return failure(500, "operation_failed", cors);
  }
}
