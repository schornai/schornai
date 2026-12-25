"use client";

import type { ComponentProps, ReactNode } from "react";
import { SidebarTrigger } from "./sidebar.tsx";
import { cn } from "@schornio/aibox-package-ui/lib/utils";
import { ContainerStyled } from "./container-styled.tsx";

export function HeaderMain({
  children,
  className,
  fit,
  ...otherProps
}: { fit?: boolean } & ComponentProps<typeof ContainerStyled>) {
  return (
    <div
      className={cn("@container sticky top-0 right-0 left-0 z-40 p-3", {
        "p-0": fit,
      })}
    >
      <ContainerStyled
        className={cn(
          className,
          "grid h-16 grid-cols-[auto_minmax(0,1fr)_auto] grid-rows-1 items-center gap-3 overflow-hidden py-0 @min-[640px]:grid-cols-3",
        )}
        variant="navigation"
        {...otherProps}
      >
        <SidebarTrigger />
        {children}
      </ContainerStyled>
    </div>
  );
}

export function HeaderMainContent({ children }: { children?: ReactNode }) {
  return (
    <h1 className="sa-heading mx-auto max-w-full min-w-0 truncate [&>svg]:me-2 [&>svg]:inline-block [&>svg]:align-middle">
      {children}
    </h1>
  );
}

export function HeaderMainAsideContent({ children }: { children?: ReactNode }) {
  return (
    <div className="flex justify-end gap-2 @max-[640px]:items-center">
      {children}
    </div>
  );
}
