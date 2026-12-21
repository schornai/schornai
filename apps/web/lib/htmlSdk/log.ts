import type {
  CellValue,
  DatabaseColumn,
} from "@schornio/aibox-package-database/database/_types";
import { z } from "zod/mini";

export type SdkRowPreview = {
  name: string;
  type: DatabaseColumn["type"];
  value: CellValue;
  next?: CellValue;
}[];

// Resolved by the server for the viewer. Keep this separate from the
// metadata used for the console audit and the result sent to the iframe.
export type SdkTableLog = {
  database: string;
  name: string;
  columns?: string[];
  row?: SdkRowPreview;
};

export type SdkDetails = Record<string, string | number | boolean | string[]>;
export type SdkLogEntry = {
  table?: SdkTableLog;
  requestId?: string;
  durationMs?: number;
  error?: string;
  details?: SdkDetails;
  id: string;
  time: string;
  operation: string;
  resource?: string;
  target?: string;
  status:
    | "pending"
    | "approved"
    | "success"
    | "denied"
    | "failed"
    | "subscribed"
    | "unsubscribed"
    | "changed"
    | "expired";
};

const summary = z.object({
  op: z.string().check(z.regex(/^(?:table|files|user)\.[a-z]{1,16}$/)),
  path: z.optional(
    z.string().check(z.maxLength(1024), z.regex(/^[^\p{Cc}\p{Cf}]*$/u)),
  ),
  resource: z.string().check(z.regex(/^[A-Za-z][A-Za-z0-9_-]{0,63}$/)),
});

// The untrusted message can only describe the operation and file path.
// Table names and row previews must come from the authorized response.
export function describeRequest(payload: unknown) {
  try {
    if (typeof payload === "string" && payload.length <= 524288) {
      const { op, path, resource } = summary.parse(JSON.parse(payload));
      const details: SdkDetails = {};
      const target = op.startsWith("files.") ? path : undefined;
      if (target !== undefined) details.path = target || "/";
      return { details, operation: op, resource, target };
    }
  } catch {
    // Invalid requests are still visible.
  }
  return { operation: "?" };
}
