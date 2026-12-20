import type { Doc } from "yjs";

export function getDatabaseUpdates(document: Doc) {
  return document.getMap<string>("databaseUpdates");
}
