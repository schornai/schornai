"use client";

import {
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@schornio/aibox-package-ui/components/card";
import {
  IconGroup,
  IconGroupButton,
} from "@schornio/aibox-package-ui/components/icon-group";
import type { ReactNode } from "react";
import { Star } from "lucide-react";
import { useT } from "next-i18next/client";

export function ThemeLanguageHeader({
  language,
  isDefault,
  defaultDescription,
  disabled,
  onSetDefault,
  children,
}: {
  language: string;
  isDefault: boolean;
  defaultDescription: string;
  disabled: boolean;
  onSetDefault: () => void;
  children?: ReactNode;
}) {
  const { t } = useT("settings", {
    keyPrefix: "_components.ThemeLanguageHeader",
  });
  const label = t(isDefault ? "labelDefault" : "labelSetDefault", { language });
  return (
    <CardHeader>
      <CardTitle>{language}</CardTitle>
      {isDefault && <CardDescription>{defaultDescription}</CardDescription>}
      <CardAction>
        <IconGroup className="gap-1">
          <IconGroupButton
            type="button"
            aria-label={label}
            aria-pressed={isDefault}
            tooltip={label}
            disabled={disabled || isDefault}
            className="aria-pressed:bg-accent aria-pressed:text-accent-foreground aria-pressed:disabled:opacity-100"
            onClick={onSetDefault}
          >
            <Star className={isDefault ? "fill-current" : undefined} />
          </IconGroupButton>
          {children}
        </IconGroup>
      </CardAction>
    </CardHeader>
  );
}
