import { Button } from "@schornio/aibox-package-ui/components/button";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { ContainerStyled } from "@schornio/aibox-package-ui/components/container-styled";
import { House } from "lucide-react";
import Link from "next/link";
import { getT } from "next-i18next/server";

export async function DashboardStartPage() {
  const { t } = await getT("common", {
    keyPrefix: "main._components.DashboardStartPage",
  });

  return (
    <ContainerMain size="narrow">
      <ContainerStyled
        variant="card"
        className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center"
      >
        <div className="flex flex-col gap-1">
          <h2 className="font-medium">{t("labelTitle")}</h2>
          <p className="text-muted-foreground text-sm">{t("description")}</p>
        </div>
        <Button
          nativeButton={false}
          render={<Link href="/me/start-page" />}
          variant="outline"
        >
          <House data-icon="inline-start" />
          {t("labelChooseAgent")}
        </Button>
      </ContainerStyled>
    </ContainerMain>
  );
}
