import {
  HeaderMain,
  HeaderMainContent,
} from "@schornio/aibox-package-ui/components/header-main";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { Database } from "lucide-react";
import { Skeleton } from "@schornio/aibox-package-ui/components/skeleton";

export default function Loading() {
  return (
    <>
      <HeaderMain>
        <HeaderMainContent>
          <Database className="text-muted-foreground animate-pulse" />
        </HeaderMainContent>
      </HeaderMain>
      <ContainerMain aria-busy="true" className="flex flex-col gap-3">
        <Skeleton className="mx-auto h-8 w-64 max-w-full" />
        <Skeleton className="h-8 w-48 max-w-full" />
        <Skeleton className="h-48 w-full" />
      </ContainerMain>
    </>
  );
}
