import type { ComponentProps, ReactNode } from "react";
import { Badge } from "@schornio/aibox-package-ui/components/badge";

const variants = {
  idle: "secondary",
  running: "outline",
  success: "default",
  error: "destructive",
  cancelled: "secondary",
} satisfies Record<string, ComponentProps<typeof Badge>["variant"]>;

export function StatusBadge({
  state,
  children,
  role,
}: {
  state: keyof typeof variants;
  children: ReactNode;
  role?: ComponentProps<typeof Badge>["role"];
}) {
  return (
    <Badge variant={variants[state]} role={role}>
      {children}
    </Badge>
  );
}
