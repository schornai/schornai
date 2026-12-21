import "server-only";
import type { SdkDetails } from "./log";
import type { SdkRequest } from "./dispatch";
import type { SdkResource } from "./manifest";

export function requestDetails(request: SdkRequest): SdkDetails {
  const details: SdkDetails = {};
  if (request.op === "table.list") {
    details.offset = request.offset ?? 0;
    details.limit = request.limit ?? 100;
  }
  if ("values" in request) details.columnIds = Object.keys(request.values);
  if ("rowId" in request) details.rowId = request.rowId;
  if (request.op === "files.read") details.format = request.format ?? "text";
  if ("text" in request) details.bytes = Buffer.byteLength(request.text);
  if ("base64" in request) {
    details.bytes = Buffer.byteLength(request.base64, "base64");
    details.mimeType = request.mimeType ?? "application/octet-stream";
  }
  return details;
}

export function targetDetails(resource: SdkResource): SdkDetails {
  const { access } = resource;
  switch (resource.type) {
    case "user":
      return { access, fields: resource.fields };
    case "table":
      return {
        access,
        databaseId: resource.databaseId,
        tableId: resource.tableId,
      };
    case "folder":
      return {
        access,
        documentRepositoryId: resource.documentRepositoryId,
        workspaceId: resource.workspaceId,
      };
  }
}

// Never serialize the raw result. A profile, a row and an uploaded document
// can all have an "id" or "text" property with very different meanings.
export function resultDetails(request: SdkRequest, value: unknown): SdkDetails {
  if (request.op === "files.read" && typeof value === "string") {
    return {
      resultBytes: Buffer.byteLength(
        value,
        request.format === "base64" ? "base64" : "utf8",
      ),
    };
  }
  if (request.op === "files.list" && Array.isArray(value))
    return { count: value.length };
  if (request.op === "table.get") return { count: value == null ? 0 : 1 };
  if (!value || typeof value !== "object") return {};
  if (
    request.op === "table.list" &&
    "rows" in value &&
    Array.isArray(value.rows)
  ) {
    return {
      count: value.rows.length,
      ...("nextOffset" in value && typeof value.nextOffset === "number"
        ? { nextOffset: value.nextOffset }
        : {}),
    };
  }
  if (
    request.op.startsWith("table.") &&
    "id" in value &&
    typeof value.id === "string"
  )
    return { resultId: value.id };
  if (
    request.op === "files.transcript" &&
    "segments" in value &&
    Array.isArray(value.segments)
  )
    return { segments: value.segments.length };
  if (
    request.op === "files.transcribe" &&
    "status" in value &&
    typeof value.status === "string"
  )
    return { status: value.status };
  if ("indexQueued" in value && typeof value.indexQueued === "boolean")
    return { indexQueued: value.indexQueued };
  return {};
}
