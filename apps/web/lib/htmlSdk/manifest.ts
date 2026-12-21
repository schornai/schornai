import "server-only";
import type { StorageSession } from "@schornio/aibox-package-database/storage/_utils/StorageSession";
import { databaseTableSchema } from "@schornio/aibox-package-database/database/_schema";
import { getDocumentBlob } from "@schornio/aibox-package-database/storage/getDocumentBlob";
import { inspect } from "@schornio/aibox-package-database/storage/inspect";
import { profileResourceSchema } from "./profile";
import { sdkPath } from "./path";
import { z } from "zod";

const access = z.enum(["read", "ask", "auto"]);
const id = z
  .string()
  .regex(/^[A-Za-z0-9-]{1,128}$/)
  .transform((value) =>
    z.uuid().safeParse(value).success ? value.toLowerCase() : value,
  );
const folder = z
  .string()
  .transform((path) => path.replace(/^\//, ""))
  .pipe(sdkPath);
const resource = z.discriminatedUnion("type", [
  profileResourceSchema,
  z.strictObject({
    access,
    databaseId: databaseTableSchema.shape.databaseId.toLowerCase(),
    tableId: databaseTableSchema.shape.tableId.toLowerCase(),
    type: z.literal("table"),
  }),
  z.strictObject({
    access,
    documentRepositoryId: id,
    path: folder,
    type: z.literal("folder"),
    workspaceId: id,
  }),
]);
export type SdkResource = z.infer<typeof resource>;
export const manifestSchema = z.strictObject({
  resources: z
    .record(z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,63}$/), resource)
    .refine((entries) => {
      const list = Object.values(entries);
      // A second alias may not silently turn a read-only subtree into a writable one.
      return (
        list.length > 0 &&
        list.length <= 32 &&
        !list.some((item, index) =>
          list.slice(0, index).some((other) => {
            if (item.type === "user") return other.type === "user";
            if (item.type === "table")
              return other.type === "table" && item.tableId === other.tableId;
            return (
              other.type === "folder" &&
              item.documentRepositoryId === other.documentRepositoryId &&
              (contains(item.path, other.path) ||
                contains(other.path, item.path))
            );
          }),
        )
      );
    }),
  version: z.literal(1),
});
function contains(root: string, path: string) {
  return !root || path === root || path.startsWith(root + "/");
}

export async function readManifest(directory: string, session: StorageSession) {
  const path = directory + "schornai-manifest.json";
  const meta = await inspect(path, session);
  if (!meta?.file || meta.size > 65536) return;
  const blob = await getDocumentBlob(path, session);
  if (!blob || blob.size > 65536) return;
  const bytes = await blob.arrayBuffer();
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return manifestSchema.parse(JSON.parse(text));
  } catch {
    // Missing or malformed grants are terminal. Only storage failures retry.
    return;
  }
}
