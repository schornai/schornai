import { Star } from "lucide-react";
import {
  HeaderMain,
  HeaderMainContent,
} from "@schornio/aibox-package-ui/components/header-main";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { MarkdownProse } from "@schornio/aibox-package-ui/components/markdown-prose";
import { getCurrentUserProfile } from "../../_models/getCurrentUserProfile";
import { getThemeLocalized } from "@/lib/themeLanguages";
import { getSystemConfigWelcomeMessage } from "../../_models/systemConfigWelcomeMessage";
import { getT } from "next-i18next/server";

export default async function Page() {
  const [userProfile, welcomeMessage, { t }, { lng, t: tGlobal }] =
    await Promise.all([
      getCurrentUserProfile(),
      getSystemConfigWelcomeMessage(),
      getT("common", { keyPrefix: "main.page" }),
      getT(),
    ]);

  const userName = userProfile?.firstName?.trim() ?? "";
  const currentHour = new Date().getHours();

  return (
    <>
      <HeaderMain>
        <HeaderMainContent>
          <Star />
          {t("greeting", {
            count: currentHour,
            postProcess: "interval",
          })}
          {userName.length > 0 ? <>, {userName}</> : undefined}
        </HeaderMainContent>
      </HeaderMain>

      <ContainerMain>
        <MarkdownProse className="mx-auto">
          {getThemeLocalized(welcomeMessage, lng) ?? tGlobal("_welcomeMessage")}
        </MarkdownProse>
      </ContainerMain>
    </>
  );
}
