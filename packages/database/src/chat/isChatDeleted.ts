import type { SupabaseClient } from "../_shared/_types.ts";

function canBeDeleted(documentName: string) {
  return (
    documentName.startsWith("activity_") ||
    documentName.startsWith("storage___")
  );
}

/** Privileged realtime-server guard, also applied to workers and loaded docs. */
export async function isChatDeleted(
  documentName: string,
  { supabase }: { supabase: SupabaseClient },
) {
  if (!canBeDeleted(documentName)) return false;
  const { data, error } = await supabase.rpc("is_chat_deleted", {
    p_document_name: documentName,
  });
  if (error) throw new Error("CHAT_DELETION_CHECK_FAILED");
  return data === true;
}
