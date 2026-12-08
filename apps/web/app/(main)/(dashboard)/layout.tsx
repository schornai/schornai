import { BotMessageSquare, ToolCase } from "lucide-react";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { Separator } from "@schornio/aibox-package-ui/components/separator";
import { Skeleton } from "@schornio/aibox-package-ui/components/skeleton";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { getT } from "next-i18next/server";

async function DashboardLinks() {
  const { t } = await getT("common", { keyPrefix: "main.page" });
  return (
    <>
      <Button
        nativeButton={false}
        render={<Link href="/agent" />}
        size="lg"
        variant="outline"
      >
        <BotMessageSquare data-icon="inline-start" />
        {t("labelAllAgents")}
      </Button>
      <Button
        nativeButton={false}
        render={<Link href="/app" />}
        size="lg"
        variant="outline"
      >
        <ToolCase data-icon="inline-start" />
        {t("labelToApps")}
      </Button>
    </>
  );
}

export default function Layout({
  children,
  favorites,
}: {
  children: ReactNode;
  favorites: ReactNode;
}) {
  return (
    <>
      {children}
      <Separator className="my-10" />
      {favorites}
      <Separator className="my-10" />
      <ContainerMain className="mb-10 flex justify-center gap-3">
        <Suspense fallback={<Skeleton className="h-10 w-48" />}>
          <DashboardLinks />
        </Suspense>
      </ContainerMain>
    </>
  );
}
