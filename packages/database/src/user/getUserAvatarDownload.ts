import type { SupabaseClient } from "../_shared/_types.ts";
import { getUserById } from "./getUserById.ts";

/** Caller must authorize the target as the current user or a global admin.
 * Resolve only the saved profile reference. Storage RLS applies to the signed URL. */
export async function getUserAvatarDownload(
  userId: string,
  {
    supabase,
    supabaseServiceRole,
  }: { supabase: SupabaseClient; supabaseServiceRole: SupabaseClient },
) {
  const { avatarUrl } = await getUserById(userId, { supabaseServiceRole });
  if (!avatarUrl) return null;
  if (/^https?:\/\//i.test(avatarUrl)) return { url: avatarUrl };
  const bucket = "user_avatars";
  const [storage, ...parts] = avatarUrl.split("/");
  // Older profiles may store an avatar directly at the bucket root.
  if (
    storage !== bucket ||
    !parts.length ||
    parts.some(
      (part) =>
        !part || part === "." || part === ".." || /[\\\x00-\x1f]/.test(part),
    ) ||
    (parts.length > 1 && parts[0] !== userId)
  )
    throw new Error("INVALID_AVATAR_PATH");
  const expiresIn = 60;
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(parts.join("/"), expiresIn);
  if (error || !data) throw new Error("FILE_NOT_FOUND");
  return { url: data.signedUrl, expiresIn };
}
