import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { Skeleton } from "@schornio/aibox-package-ui/components/skeleton";

export default function Loading() {
  return (
    <ContainerMain
      aria-busy="true"
      className="flex flex-wrap justify-center gap-3"
    >
      <Skeleton className="aspect-video w-80 max-w-full" />
      <Skeleton className="aspect-video w-80 max-w-full" />
    </ContainerMain>
  );
}
