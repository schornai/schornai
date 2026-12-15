import { CircleCheck, LoaderCircle, XCircle } from "lucide-react";
import { Button } from "./button.tsx";
import type { ComponentProps } from "react";
import { cn } from "@schornio/aibox-package-ui/lib/utils";

export function ButtonAction({
  children,
  className,
  disabled = false,
  hasErrored = false,
  hasSucceeded = false,
  indicator = "after",
  isPending = false,
  variant,
  ...buttonProps
}: {
  hasErrored?: boolean;
  hasSucceeded?: boolean;
  indicator?: "after" | "replace";
  isPending?: boolean;
} & ComponentProps<typeof Button>) {
  return (
    <Button
      className={cn(
        {
          "bg-success-bg text-success hover:bg-success-bg focus-visible:border-success":
            hasSucceeded,
        },
        className,
      )}
      aria-busy={isPending}
      disabled={disabled || isPending}
      variant={hasErrored ? "destructive" : hasSucceeded ? "default" : variant}
      {...buttonProps}
    >
      {indicator === "replace" && (hasErrored || hasSucceeded || isPending)
        ? undefined
        : children}
      {isPending && !(hasErrored || hasSucceeded) ? (
        <LoaderCircle className="animate-spin" />
      ) : undefined}
      {hasErrored ? <XCircle /> : undefined}
      {hasSucceeded ? <CircleCheck /> : undefined}
    </Button>
  );
}
