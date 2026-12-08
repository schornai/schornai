import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { Skeleton } from "@schornio/aibox-package-ui/components/skeleton";

export default function Loading() {
  return (
    <ContainerMain aria-busy="true" className="flex flex-col gap-6 py-6">
      <Skeleton className="h-8 w-1/3 max-w-64" />
      <Skeleton className="h-32 w-full" />
    </ContainerMain>
  );
}
