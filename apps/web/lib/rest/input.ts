import type { RestRoute } from "./routes.ts";

export type InputSchema = {
  [key: string]: unknown;
  type?: string;
  properties?: Record<string, InputSchema>;
  required?: string[];
  allOf?: InputSchema[];
};

/** Project the operation schema onto the fields a client supplies outside the URL. */
export function restInputSchema(
  route: RestRoute,
  schema: InputSchema,
): InputSchema {
  const source = route.entity ? schema.properties?.[route.entity] : schema;
  if (!source) throw new Error("MISSING_RESOURCE_SCHEMA");
  const parts = [source, ...(source.allOf ?? [])];
  const properties: Record<string, InputSchema> = Object.assign(
    Object.create(null),
    ...parts.map((part) => part.properties),
  );
  const required = new Set(parts.flatMap((part) => part.required ?? []));
  const bound = route.path
    .split("/")
    .filter((part) => part.startsWith(":"))
    .map((part) => part.slice(1));
  if (route.location) bound.push("storage", "repositoryId");
  if (route.operation === "platform_chat_send" && !bound.includes("activityId"))
    bound.push("activityId");
  for (const key of bound) {
    delete properties[key];
    required.delete(key);
  }
  if (
    route.operation === "platform_files_list" ||
    route.operation === "platform_file_inspect"
  ) {
    required.delete("path");
    properties.path = { ...properties.path, default: "" };
  }
  return {
    type: "object",
    properties,
    required: [...required],
    additionalProperties: false,
  };
}

export function readQuery(
  query: URLSearchParams,
  properties: Record<string, InputSchema>,
) {
  const fields: Record<string, unknown> = Object.create(null);
  for (const [key, value] of query) {
    if (!Object.hasOwn(properties, key) || Object.hasOwn(fields, key))
      throw new Error("INVALID_REQUEST");
    switch (properties[key]?.type) {
      case "boolean":
        if (value !== "true" && value !== "false")
          throw new Error("INVALID_REQUEST");
        fields[key] = value === "true";
        break;
      case "integer":
        if (!/^-?\d+$/.test(value) || !Number.isSafeInteger(Number(value)))
          throw new Error("INVALID_REQUEST");
        fields[key] = Number(value);
        break;
      default:
        fields[key] = value;
    }
  }
  return fields;
}

export function bodyLimit(operation: string) {
  if (operation === "platform_asset_upload") return 15 * 1024 * 1024;
  if (operation.endsWith("_file_write")) return 14 * 1024 * 1024;
  if (operation.endsWith("_file_upload")) return 2 * 1024 * 1024;
  return 512 * 1024;
}
