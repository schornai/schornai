import { mkdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { createPlatformTools } from "../../packages/realtime/src/platform/tools.ts";
import { restRoutes } from "../../apps/web/lib/rest/routes.ts";
import { bodyLimit, restInputSchema } from "../../apps/web/lib/rest/input.ts";
import { responseContracts } from "./responses.mjs";

const json = (schema) => ({ "application/json": { schema } });
const scopes = {
  user: "User",
  editor: "Editor",
  workspace: "Workspace administrator",
  admin: "Global administrator",
};
const errors = {
  400: "Invalid input",
  401: "Missing, expired, revoked or wrong-audience access token",
  403: "Insufficient access level, workspace permission or origin",
  404: "Resource not found or inaccessible",
  405: "Method not allowed",
  409: "Conflicting resource state",
  413: "Request exceeds the byte limit",
  415: "Expected application/json",
  500: "Operation failed",
};
const responseRef = (status) => ({
  $ref: "#/components/responses/Error" + status,
});

/** Build time only. Enumerating declarations creates no clients or credentials and never calls a handler. */
export function openApiDocument() {
  const catalog = createPlatformTools({ claims: "admin", level: "admin" });
  const tools = new Map(catalog.map((tool) => [tool.name, tool]));
  const { schemas, contracts } = responseContracts(catalog);
  const paths = {};
  for (const route of restRoutes) {
    const events = route.operation === "chatEvents";
    const tool = tools.get(events ? "platform_chat_read" : route.operation);
    if (!tool)
      throw new Error("Unregistered REST operation: " + route.operation);
    const input = restInputSchema(route, tool.inputSchema);
    const path = "/" + route.path.replace(/:(\w+)/g, "{$1}");
    const method = route.method.toLowerCase();
    const parameters = [...route.path.matchAll(/:(\w+)/g)].map(([, name]) => ({
      name,
      in: "path",
      required: true,
      schema: tool.inputSchema.properties?.[name] ?? {
        type: "string",
        ...(name === "activityId" && { format: "uuid" }),
      },
    }));
    const response = contracts[tool.name.slice("platform_".length)];
    if (!response)
      throw new Error("Missing REST response contract: " + tool.name);
    const query = route.method === "GET" || route.method === "DELETE";
    if (query)
      for (const [name, schema] of Object.entries(input.properties))
        parameters.push({
          name,
          in: "query",
          required: input.required.includes(name),
          schema,
        });
    const responses = {
      [route.status ?? 200]: {
        description: events
          ? "A current snapshot followed by coalesced updates. Reconnect after the stream closes."
          : "Successful operation",
        content: events
          ? {
              "text/event-stream": {
                schema: { type: "string" },
                example: 'event: chat\ndata: {"messages":[],"state":{}}\n\n',
              },
            }
          : json(response),
      },
      ...Object.fromEntries(
        Object.keys(errors).map((status) => [status, responseRef(status)]),
      ),
      ...(tool.name === "platform_chat_voice_send" && {
        422: {
          description: "The agent cannot transcribe this recording",
          content: json({
            type: "object",
            required: ["status", "reason"],
            properties: {
              status: { const: "unavailable" },
              reason: { type: "string" },
            },
          }),
        },
      }),
    };
    (paths[path] ??= {})[method] = {
      operationId:
        method + "_" + route.path.replaceAll(":", "").replace(/[-/]/g, "_"),
      tags: [route.path.split("/")[0]],
      description: events
        ? "Subscribe to chat snapshots. The grant and chat membership are checked before each event."
        : tool.description,
      "x-platform-tool": tool.name,
      "x-minimum-access": tool.level,
      security: Object.keys(scopes)
        .slice(Object.keys(scopes).indexOf(tool.level))
        .map((level) => ({ platformOAuth: [level] })),
      parameters,
      ...(!query &&
        Object.keys(input.properties).length > 0 && {
          requestBody: {
            required: input.required.length > 0,
            description:
              "Maximum encoded JSON size: " + bodyLimit(tool.name) + " bytes.",
            content: json(input),
          },
        }),
      responses,
    };
  }
  return {
    openapi: "3.1.0",
    info: {
      title: "schorn.ai REST API",
      version: "1.0.0",
      description:
        "Use Authorization Code with PKCE S256 and resource=<public origin>/api/v1 for authorization, token exchange and refresh. Obtain the public client registration URL from /.well-known/oauth-authorization-server. Access levels are cumulative. Consent limits current account and resource permissions. Send the Bearer token only to this API.",
    },
    servers: [{ url: "/api/v1" }],
    paths,
    components: {
      schemas,
      responses: Object.fromEntries(
        Object.entries(errors).map(([code, description]) => [
          "Error" + code,
          {
            description,
            content: json({ $ref: "#/components/schemas/Error" }),
            ...(code === "401" && {
              headers: { "WWW-Authenticate": { schema: { type: "string" } } },
            }),
            ...(code === "405" && {
              headers: { Allow: { schema: { type: "string" } } },
            }),
          },
        ]),
      ),
      securitySchemes: {
        platformOAuth: {
          type: "oauth2",
          flows: {
            authorizationCode: {
              authorizationUrl: "/oauth/authorize",
              tokenUrl: "/api/platform-mcp/token",
              refreshUrl: "/api/platform-mcp/token",
              scopes,
            },
          },
        },
      },
    },
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const url = new URL("../../apps/web/public/api/v1/", import.meta.url);
  await mkdir(url, { recursive: true });
  const { format, resolveConfig } = await import("prettier");
  const file = new URL("openapi.json", url);
  const config = await resolveConfig(file);
  await writeFile(
    file,
    await format(JSON.stringify(openApiDocument()), {
      ...config,
      parser: "json",
    }),
  );
}
