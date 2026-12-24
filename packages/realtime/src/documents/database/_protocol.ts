import type { DocumentName } from "../../_lib/DocumentName.ts";

// Only server workers can enter this room. No updates are stored in Yjs.
export const databaseChangesRoom = "database_changes" as DocumentName;
export const accessChanged = "access";
