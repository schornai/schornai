import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as endpoint from "../apps/web/app/api/v1/[...path]/route";
import { GET as apiRoot } from "../apps/web/app/api/v1/route";
import { matchRestRoute, restRoutes } from "../apps/web/lib/rest/routes";
import { platformAccessLevels } from "../packages/database/src/mcp/platformAccess";
import type { PlatformContext } from "../packages/realtime/src/platform/registry";
import { createPlatformTools } from "../packages/realtime/src/platform/tools";
import { openApiDocument } from "../scripts/openapi/generate.mjs";

const origin = "https://box.test";
const specification = JSON.parse(
  readFileSync(
    new URL("../apps/web/public/api/v1/openapi.json", import.meta.url),
    "utf8",
  ),
);
const tools = createPlatformTools({
  claims: "admin",
  level: "admin",
} as PlatformContext);
describe("versioned public API contract", () => {
  it("publishes the generated document and registers every platform tool", () => {
    expect(apiRoot().headers.get("location")).toBe("/api/v1/openapi.json");
    expect(specification).toEqual(openApiDocument());
    expect(
      new Set(
        restRoutes
          .map((r) => r.operation)
          .filter((name) => name !== "chatEvents"),
      ),
    ).toEqual(new Set(tools.map((t) => t.name)));
    const ids = new Set<string>();
    for (const route of restRoutes) {
      const path = "/" + route.path.replace(/:(\w+)/g, "{$1}");
      const op = specification.paths[path][route.method.toLowerCase()];
      const name =
        route.operation === "chatEvents"
          ? "platform_chat_read"
          : route.operation;
      const tool = tools.find((tool) => tool.name === name)!;
      expect(op["x-platform-tool"]).toBe(name);
      expect(op["x-minimum-access"]).toBe(tool.level);
      expect(op.security).toEqual(
        platformAccessLevels
          .slice(platformAccessLevels.indexOf(tool.level))
          .map((level) => ({ platformOAuth: [level] })),
      );
      expect(op.responses[route.status ?? 200].content).toBeDefined();
      expect(ids.has(op.operationId)).toBe(false);
      ids.add(op.operationId);
    }
    expect(
      Object.values(specification.paths).flatMap((methods) =>
        Object.keys(methods as object),
      ),
    ).toHaveLength(restRoutes.length);
    for (const match of JSON.stringify(specification).matchAll(
      /"\$ref":"#\/components\/(schemas|responses)\/([^"]+)"/g,
    ))
      expect(specification.components[match[1]!][match[2]!]).toBeDefined();
  });
  it("challenges every operation at its normal Next.js entry point before accepting web cookies or opening streams", async () => {
    for (const route of restRoutes) {
      const path = route.path
        .split("/")
        .map((part) => (part.startsWith(":") ? "example-id" : part));
      const matches = matchRestRoute(path).filter(
        (x) => x.route.method === route.method,
      );
      expect(matches.map((x) => x.route)).toEqual([route]);
      const request = new Request(origin + "/api/v1/" + path.join("/"), {
        method: route.method,
        headers: { Cookie: "session=web-only" },
      });
      const response = await endpoint[route.method](request, {
        params: Promise.resolve({ path }),
      });
      expect(response.status, route.method + " " + route.path).toBe(401);
      expect(response.headers.get("WWW-Authenticate")).toContain(
        origin + "/.well-known/oauth-protected-resource/api/v1",
      );
    }
  });
  it("documents resource-bound identifiers, typed filters, required request fields and stream formats", () => {
    expect(
      specification.paths["/agents/{id}"].put.requestBody.content[
        "application/json"
      ].schema.properties,
    ).not.toHaveProperty("id");
    expect(specification.paths["/models"].get.parameters).toContainEqual(
      expect.objectContaining({
        name: "includeConnectionDetails",
        in: "query",
        schema: expect.objectContaining({ type: "boolean" }),
      }),
    );
    const path = "/agents/{agentId}/chats/{activityId}";
    expect(
      specification.paths[path + "/uploads"].post.requestBody.content[
        "application/json"
      ].schema,
    ).toMatchObject({ required: ["path"], additionalProperties: false });
    expect(
      specification.paths[path + "/events"].get.responses["200"].content[
        "text/event-stream"
      ],
    ).toBeDefined();
    expect(
      specification.paths[path + "/voice-messages"].post.responses["422"],
    ).toBeDefined();
  });
});
