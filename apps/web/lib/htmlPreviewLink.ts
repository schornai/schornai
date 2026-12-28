import {
  databaseAppPath,
  documentAppPath,
} from "@schornio/aibox-package-utils/appPaths";
import { normalizePathCharacters } from "@schornio/aibox-package-utils/resolvePath";
import { z } from "zod/mini";

export const previewLinkMessage = "schornai:preview-link";

const linkRequest = z.object({
  href: z.string().check(z.maxLength(12_288)),
  type: z.literal(previewLinkMessage),
});
const id = z.uuid();
// Older document repositories used generate_custom_id() before UUIDs.
const repositoryId = z.union([id, z.string().check(z.regex(/^[a-z0-9]{25}$/))]);
const fileTab = z.enum(["preview", "source", "model", "history"]);
const documentQuery = z.strictObject({
  group: z.optional(
    z.enum(["no-group", "first-letter", "type", "created", "updated"]),
  ),
  preview: z.optional(z.literal("off")),
  sort: z.optional(
    z.string().check(z.regex(/^(name|created|updated|size):(asc|desc)$/)),
  ),
  tab: z.optional(fileTab),
  view: z.optional(
    z.union([
      fileTab,
      z.enum([
        "table",
        "columns",
        "tiles-small",
        "tiles-medium",
        "tiles-large",
      ]),
    ]),
  ),
});

// The frame can send arbitrary messages. Rebuild only supported read routes
// from their individual parts. Never navigate to an untrusted URL verbatim.
export function previewLinkPath(data: unknown, origin: string) {
  const request = linkRequest.safeParse(data);
  if (!request.success) return;
  const { href } = request.data;
  const path = href.startsWith(origin + "/") ? href.slice(origin.length) : href;

  // Older dashboards used a table's preferences key as the link.
  const table =
    /^\/app\/databases\/([^/?]+)(?:\?table=([^/?&]+)(?:&view=([^/?&]+))?|\/([^/?]+))?$/.exec(
      path,
    );
  if (table) {
    const [, databaseId, current, viewId, legacy] = table;
    const tableId = current ?? legacy;
    if (
      id.safeParse(databaseId).success &&
      (!tableId || id.safeParse(tableId).success) &&
      (!viewId || id.safeParse(viewId).success)
    )
      return databaseAppPath(databaseId!, tableId, viewId);
    return;
  }

  const file =
    /^\/app\/documents\/([^/?#]+)(?:\/files(?:\/([^?#]+))?)?(?:\?([^#]+))?$/.exec(
      path,
    );
  if (!file || !repositoryId.safeParse(file[1]).success) return;
  const segments = [];
  for (const encoded of file[2]?.split("/") ?? []) {
    let segment;
    try {
      segment = decodeURIComponent(encoded);
    } catch {
      return;
    }
    const normalized = normalizePathCharacters(segment);
    if (
      !normalized ||
      normalized === "." ||
      normalized === ".." ||
      normalized.includes("/") ||
      /[%\\\p{Cc}\p{Cf}\p{Cs}]/u.test(segment)
    )
      return;
    segments.push(segment);
  }
  const name = segments.join("/");
  if (name.length > 1024) return;
  const query = new URLSearchParams(file[3]);
  const params = Object.fromEntries(query);
  if (
    query.size !== Object.keys(params).length ||
    !documentQuery.safeParse(params).success
  )
    return;
  return (
    documentAppPath(file[1]!, name) + (query.size ? `?${query.toString()}` : "")
  );
}
