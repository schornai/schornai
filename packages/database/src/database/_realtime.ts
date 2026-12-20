import { z } from "zod";

const prefix = "workspace_database___";

export function getDatabaseDocumentName(databaseId: string) {
  return prefix + z.uuid().parse(databaseId);
}

export function parseDatabaseDocumentName(name: string) {
  if (!name.startsWith(prefix)) return undefined;
  const id = z.uuid().safeParse(name.slice(prefix.length));
  return id.success ? id.data : undefined;
}
