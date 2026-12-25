import "server-only";
import type { SupabaseClient } from "@schornio/aibox-package-database/_shared/_types";
import type { getAuthorizationUser } from "../platformMcp/getAuthorizationUser";
import { getCurrentUserProfile } from "@schornio/aibox-package-database/user/getCurrentUserProfile";
import { z } from "zod";

const field = z.enum(["id", "name", "firstName", "lastName", "email"]);
export const profileResourceSchema = z.strictObject({
  access: z.literal("read"),
  fields: z
    .array(field)
    .min(1)
    .max(field.options.length)
    .refine((fields) => new Set(fields).size === fields.length),
  type: z.literal("user"),
});

/** The caller has authorized these fields for the current authenticated user.
 * Use the app's display names without inferring an email from missing names. */
export async function readProfile(
  resource: z.infer<typeof profileResourceSchema>,
  user: Awaited<ReturnType<typeof getAuthorizationUser>>["user"],
  supabase: SupabaseClient,
) {
  const needsName = resource.fields.some(
    (key) => key !== "id" && key !== "email",
  );
  const profile = needsName
    ? await getCurrentUserProfile({ supabase })
    : undefined;
  if (profile && profile.id !== user.id) throw new Error("NOT_AUTHORIZED");
  const values = {
    email: user.email,
    firstName: profile?.firstName,
    id: user.id,
    lastName: profile?.lastName,
    name: profile?.name,
  };
  return Object.fromEntries(
    resource.fields.map((key) => [key, values[key] ?? null]),
  );
}
