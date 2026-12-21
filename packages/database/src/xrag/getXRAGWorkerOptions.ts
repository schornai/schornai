import type { SupabaseClient } from "../_shared/_types.ts";
import type { XRAGOptions } from "./authentication.ts";
import { createClientWithClaims } from "../auth/createClientWithClaims.ts";
import { getWorkerClaims } from "../auth/getWorkerClaims.ts";
import { requirePlatformAccess } from "../mcp/platformAccess.ts";

/** Worker-only. Reauthorize the creator before publishing an XRAG package. */
export async function getXRAGWorkerOptions(
  userId: string,
  savedClaims: unknown,
  supabase: SupabaseClient,
  signal?: AbortSignal,
): Promise<XRAGOptions> {
  const claims = await getWorkerClaims(userId, savedClaims, {
    supabaseServiceRole: supabase,
  });
  requirePlatformAccess(claims, "admin", "workspace");
  // Short-lived worker credentials are renewed per request, not stored in jobs.
  const userClient = await createClientWithClaims(
    userId,
    claims,
    undefined,
    true,
  );
  return {
    authenticated: { claims, userId },
    signal,
    supabase: userClient,
    supabaseServiceRole: supabase,
  };
}
