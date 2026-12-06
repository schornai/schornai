import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { Skeleton } from "@schornio/aibox-package-ui/components/skeleton";

export default function Loading() {
  return (
    <ContainerMain aria-busy="true" className="flex flex-1 flex-col gap-4 py-6">
      <Skeleton className="h-8 w-1/3" />
      <Skeleton className="h-14 w-2/3" />
      <Skeleton className="mt-auto h-16 w-full" />
    </ContainerMain>
  );
}
