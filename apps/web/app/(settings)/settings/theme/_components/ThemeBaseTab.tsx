"use client";

import { useId } from "react";
import { useT } from "next-i18next/client";
import {
  Field,
  FieldLabel,
  FieldDescription,
  FieldError,
} from "@schornio/aibox-package-ui/components/field";
import { TabsContent } from "@schornio/aibox-package-ui/components/tabs";
import { Textarea } from "@schornio/aibox-package-ui/components/textarea";
import {
  maxBaseCssLength,
  themeFontFamilies,
} from "@schornio/aibox-package-database/config/baseThemeCss";

export function ThemeBaseTab({
  value,
  onChange,
  disabled,
  invalid,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  invalid: boolean;
}) {
  const id = useId();
  const { t } = useT("settings", { keyPrefix: "_components.ThemeBaseTab" });
  return (
    <TabsContent value="base">
      <Field data-invalid={invalid || undefined}>
        <FieldLabel htmlFor={id}>{t("labelCss")}</FieldLabel>
        <FieldDescription id={id + "-help"}>
          {t("descriptionCss")}{" "}
          <a
            href="https://ui.shadcn.com/create"
            target="_blank"
            rel="noreferrer"
          >
            {t("labelOpenCreate")}
          </a>
        </FieldDescription>
        <Textarea
          id={id}
          rows={12}
          className="min-h-64 font-mono"
          spellCheck={false}
          autoCapitalize="off"
          placeholder={':root {\n  --font-sans: "Inter", sans-serif;\n}'}
          maxLength={maxBaseCssLength}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          aria-describedby={[
            id + "-help",
            id + "-fonts",
            ...(invalid ? [id + "-error"] : []),
          ].join(" ")}
        />
        <FieldDescription id={id + "-fonts"}>
          {t("descriptionFonts", { fonts: themeFontFamilies.join(", ") })}
        </FieldDescription>
        {invalid && <FieldError id={id + "-error"}>{t("errorCss")}</FieldError>}
      </Field>
    </TabsContent>
  );
}
