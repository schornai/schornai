import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import { getActivitiesDocumentName } from "@schornio/aibox-realtime/documents/activity/_utils";
import { getActivityTypeInfos } from "@schornio/aibox-package-database/activity/getActivityTypeInfos";
import { getCurrentUser } from "@schornio/aibox-package-database/user/getCurrentUser";

export const getActivityContext = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const [user, typeInfos] = await Promise.all([
    getCurrentUser({ supabaseAuth: supabase.auth }),
    getActivityTypeInfos({ supabase }),
  ]);
  return {
    documentName: getActivitiesDocumentName({ userId: user.id }),
    typeInfos,
  };
});
