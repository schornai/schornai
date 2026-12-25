import { z } from "zod";

// The subscription nonce isolates concurrent rooms, including the same view
// in two tabs. It is not a credential. The server always uses the socket JWT.
const subscription = z.strictObject({
  databaseId: z.uuid().toLowerCase(),
  subscriptionId: z.uuid(),
  tableId: z.uuid().toLowerCase().optional(),
});
const prefix = "database_view___";

export function getDatabaseDocumentName(input: z.infer<typeof subscription>) {
  const { databaseId, subscriptionId, tableId } = subscription.parse(input);
  return prefix + [databaseId, tableId ?? "", subscriptionId].join("_");
}

export function parseDatabaseDocumentName(name: string) {
  if (!name.startsWith(prefix)) return;
  const parts = name.slice(prefix.length).split("_");
  if (parts.length !== 3) return;
  const [databaseId, tableId, subscriptionId] = parts;
  const result = subscription.safeParse({
    databaseId,
    subscriptionId,
    tableId: tableId || undefined,
  });
  return result.success ? result.data : undefined;
}
