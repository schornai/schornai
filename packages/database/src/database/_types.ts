import type { AccessModes, RowAccess } from "./rowAccess.ts";
import type {
  attachmentSchema,
  cellValueSchema,
  databaseColumnSchema,
  saveDatabaseSchema,
} from "./_schema.ts";
import type { PlatformAccessLevel } from "../mcp/platformAccess.ts";
import type { SavedDatabaseView } from "./views.ts";
import type { SupabaseClient } from "../_shared/_types.ts";
import type { UserClaims } from "../auth/_types.ts";
import type { z } from "zod";
/** The caller must supply a user-scoped client with RLS enabled. */
export type DatabaseReader = { supabase: SupabaseClient };
/** Trusted server entry points supply the authenticated user and verified claims.
 * Each operation checks the target before accessing the service client. */
export type DatabaseOptions = DatabaseReader & {
  supabaseServiceRole: SupabaseClient;
  userId: string;
  /** Best-effort notification after a committed write. No ID rechecks all open views. */
  notifyDatabaseChange?: (databaseId?: string) => Promise<void>;
  /** Trusted chat and executing agent from the session, never tool input. */
  activityId?: string;
  agentId?: string;
  claims: UserClaims;
  level?: PlatformAccessLevel;
};
export type DatabaseSummary = z.infer<typeof saveDatabaseSchema> & {
  id: string;
};
export type DatabaseColumn = z.infer<typeof databaseColumnSchema>;
export type CellValue = z.infer<typeof cellValueSchema>;
/** Server-side snapshot used for a reviewed write, never part of tool input. */
export type RowReview = {
  columns: DatabaseColumn[];
  values: Record<string, CellValue>;
};
export type RowWriteOptions = DatabaseOptions & { review?: RowReview };
export type DatabaseAttachment = z.infer<typeof attachmentSchema>;
export type DatabaseChange = {
  id: string;
  createdAt: string;
  userId: string;
  userName: string;
  agentId?: string;
  agentName?: string;
  operation: "add" | "update" | "delete" | "columns";
  rowId?: string;
  rowLabel?: string;
  cells: {
    columnId: string;
    name: string;
    before: CellValue;
    after: CellValue;
  }[];
  columns: { before?: DatabaseColumn; after?: DatabaseColumn }[];
  undoOf?: string;
  undoneBy?: string;
};
export type DatabaseRow = {
  id: string;
  canWrite?: boolean;
  owner?: { userId: string; name: string };
  values: Record<string, CellValue>;
  lock?: {
    userId: string;
    name: string;
    avatarUrl?: string;
    expiresAt: string;
  };
};
export type DatabaseTable = {
  views?: SavedDatabaseView[];
  /** Visible row IDs in the active board's order. Source rows retain their table order. */
  kanbanOrder?: string[];
  /** Visible option texts or linked row IDs for the active board, including null for unassigned. */
  kanbanColumnOrder?: (string | null)[];
  id: string;
  name: string;
  accessModes?: AccessModes;
  rowAccess?: RowAccess;
  editorsReadOnly?: boolean;
  ownRowsOnly?: boolean;
  columns: DatabaseColumn[];
  rows: DatabaseRow[];
};
export type WorkspaceDatabase = DatabaseSummary & { tables: DatabaseTable[] };
export type DatabaseCatalog = (DatabaseSummary & {
  tables: Pick<DatabaseTable, "id" | "name" | "editorsReadOnly">[];
})[];
