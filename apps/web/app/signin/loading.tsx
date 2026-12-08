import { Skeleton } from "@schornio/aibox-package-ui/components/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" className="grid flex-1 lg:grid-cols-2">
      <div className="bg-primary min-h-32" />
      <div className="mx-auto flex w-full max-w-sm flex-col justify-center gap-4 p-3">
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </div>
    </div>
  );
}
