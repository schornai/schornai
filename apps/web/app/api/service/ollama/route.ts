import { getT, initServerI18next } from "next-i18next/server";
import { authorizeService } from "@/lib/service/authorizeService";
import i18nConfig from "../../../../i18n.config";
import { manageLocalModels } from "@schornio/aibox-realtime/server/manageLocalModels";
import { z } from "zod";

// Machine callback after the verified manifest is in place. Never accept a
// provider URL, inventory, delete command or model credentials from machines.
export async function POST(request: Request) {
  initServerI18next(i18nConfig);
  const { t } = await getT("settings", { keyPrefix: "service" });
  if (!authorizeService(request))
    return Response.json({ error: t("errorUnauthorized") }, { status: 401 });
  const body = z
    .strictObject({ action: z.literal("refresh") })
    .safeParse(await request.json().catch(() => null));
  if (!body.success)
    return Response.json({ error: t("errorRequest") }, { status: 400 });
  try {
    await manageLocalModels({ action: "refresh-local-models" });
    return new Response(null, { status: 204 });
  } catch {
    return Response.json({ error: t("errorModelSync") }, { status: 503 });
  }
}
