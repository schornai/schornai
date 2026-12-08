import { CardAppGrid } from "@schornio/aibox-package-ui/components/card-app";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { Skeleton } from "@schornio/aibox-package-ui/components/skeleton";

export function CollectionSkeleton() {
  return (
    <ContainerMain aria-busy="true" className="flex flex-col gap-6 py-6">
      <Skeleton className="mx-auto h-8 w-40" />
      <CardAppGrid>
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="aspect-video w-full" />
        ))}
      </CardAppGrid>
    </ContainerMain>
  );
}

export function EditorSkeleton() {
  return (
    <ContainerMain
      aria-busy="true"
      size="narrow"
      className="flex flex-col gap-4 py-6"
    >
      <Skeleton className="h-8 w-1/3" />
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-24 w-full" />
    </ContainerMain>
  );
}
