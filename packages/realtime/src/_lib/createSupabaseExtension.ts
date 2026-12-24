import { Database } from "@hocuspocus/extension-database";
import type { SupabaseClient } from "@schornio/aibox-database/_shared/_types";
import { databaseChangesRoom } from "../documents/database/_protocol.ts";
import { parseAutomationRunsDocumentName } from "@schornio/aibox-database/automation/_realtime";
import { parseDatabaseDocumentName } from "@schornio/aibox-database/database/_realtime";
import { saveRealtimeDocument } from "@schornio/aibox-database/realtime/saveRealtimeDocument";

const postgresHexToUint8Array = (src: string) =>
  new Uint8Array(
    src
      .slice(2)
      .match(/.{1,2}/g)!
      .map((byte) => parseInt(byte, 16)),
  );

function isEphemeral(documentName: string) {
  return (
    parseAutomationRunsDocumentName(documentName) ||
    documentName === databaseChangesRoom ||
    parseDatabaseDocumentName(documentName) ||
    documentName.startsWith("storage___") ||
    documentName.startsWith("model_do_stream__") ||
    documentName.startsWith("embeddings__")
  );
}

export function createSupabaseExtension({
  supabase,
}: {
  supabase: SupabaseClient;
}) {
  return new Database({
    async fetch({ documentName }) {
      if (isEphemeral(documentName)) {
        return null;
      }

      const { data, error } = await supabase
        .from("realtime_documents")
        .select()
        .eq("document_name", documentName)
        .maybeSingle();

      if (error) {
        // eslint-disable-next-line no-console
        console.error("error", error);
        throw error;
      }

      const documentData = data?.document_data;

      if (!documentData) {
        return null;
      }

      return postgresHexToUint8Array(documentData);
    },
    async store({ documentName, state }) {
      //todo: is persistent document?
      // jetzt nur mal für storage hardcoded
      // (black,statt whitelist)
      if (
        parseAutomationRunsDocumentName(documentName) ||
        documentName === databaseChangesRoom ||
        parseDatabaseDocumentName(documentName) ||
        documentName.startsWith("storage___") ||
        documentName.startsWith("model_do_stream__") ||
        documentName.startsWith("embeddings__")
      ) {
        return;
      }

      await saveRealtimeDocument(documentName, state, { supabase });
    },
  });
}
