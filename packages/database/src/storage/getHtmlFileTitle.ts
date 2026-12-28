import {
  type DefaultTreeAdapterTypes,
  defaultTreeAdapter,
  parse,
} from "parse5";
import type { StorageSession } from "./_utils/StorageSession.ts";
import { getDocumentBlob } from "./getDocumentBlob.ts";

const MAX_HEAD_BYTES = 128 * 1024;
const MAX_TITLE_LENGTH = 256;

function childElement(parent: DefaultTreeAdapterTypes.ParentNode, tag: string) {
  return parent.childNodes.find(
    (node): node is DefaultTreeAdapterTypes.Element =>
      defaultTreeAdapter.isElementNode(node) && node.tagName === tag,
  );
}

/** Read the original HTML through the caller's user-scoped storage session. */
export async function getHtmlFileTitle(
  path: string,
  storageSession: StorageSession,
): Promise<string | undefined> {
  const blob = await getDocumentBlob(path, storageSession);
  if (!blob) return undefined;

  const document = parse(await blob.slice(0, MAX_HEAD_BYTES).text());
  const html = childElement(document, "html");
  const head = html && childElement(html, "head");
  const title = head && childElement(head, "title");
  if (!title) return undefined;

  const text = title.childNodes
    .filter((node) => defaultTreeAdapter.isTextNode(node))
    .map((node) => node.value)
    .join("")
    .replace(/\s+/gu, " ")
    .trim();
  return Array.from(text).slice(0, MAX_TITLE_LENGTH).join("") || undefined;
}
