"use client";

import { type Dispatch, type SetStateAction, useId } from "react";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@schornio/aibox-package-ui/components/field";
import { Moon, Plus, Radius, RotateCcw, Sun } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@schornio/aibox-package-ui/components/select";
import {
  type ThemeDesign,
  baseColors,
  bodyFonts,
  cornerRadii,
  defaultDesign,
  designPresetId,
  designPresets,
  headingFonts,
  primaryColorSchema,
} from "@schornio/aibox-package-database/config/themeDesign";
import { designVariables, fontNames } from "@/lib/themeDesign";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ChoiceCards } from "@schornio/aibox-package-ui/components/choice-cards";
import { Input } from "@schornio/aibox-package-ui/components/input";
import { TabsContent } from "@schornio/aibox-package-ui/components/tabs";
import type { Theme } from "@/lib/theme";
import { useT } from "next-i18next/client";

const presets = designPresets.map(({ id, design }) => ({
  design,
  icon: () => {
    return (
      <span
        aria-hidden
        className="h-5 w-9 border border-white/20"
        style={{
          backgroundColor: design.primary,
          borderRadius: design.radius / 2,
        }}
      />
    );
  },
  value: id,
}));

function DesignSelect<Value extends string>({
  label,
  value,
  options,
  optionLabel,
  onChange,
  disabled,
}: {
  label: string;
  value: Value;
  options: readonly Value[];
  optionLabel: (value: Value) => string;
  onChange: (value: Value) => void;
  disabled: boolean;
}) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        value={value}
        disabled={disabled}
        onValueChange={(next) => {
          if (next) onChange(next);
        }}
      >
        <SelectTrigger className="w-full" id={id}>
          <SelectValue>{optionLabel(value)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {options.map((option) => (
              <SelectItem key={option} value={option}>
                {optionLabel(option)}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  );
}

function DesignPreview({
  design,
  mode,
}: {
  design: ThemeDesign;
  mode: "light" | "dark";
}) {
  const { t } = useT("settings", { keyPrefix: "_components.ThemeDesignTab" });
  return (
    <div
      data-theme-preview={mode}
      className={mode === "dark" ? "dark" : "light"}
      style={{
        ...designVariables(design, mode),
        fontFamily: "var(--font-sans)",
      }}
    >
      <div className="bg-muted text-foreground flex flex-col gap-3 rounded-xl border p-4">
        <div className="text-muted-foreground flex items-center gap-2 text-xs font-medium">
          {mode === "dark" ? (
            <Moon className="size-4" />
          ) : (
            <Sun className="size-4" />
          )}
          {t(mode === "dark" ? "labelDark" : "labelLight")}
        </div>
        <div className="bg-card text-card-foreground rounded-lg border p-4">
          <h3
            className="text-xl font-semibold"
            style={{ fontFamily: "var(--font-heading)" }}
          >
            {t("labelWelcome")}
          </h3>
          <p className="text-muted-foreground mt-1 text-sm">
            {t("descriptionPreview")}
          </p>
          <div inert className="mt-4 flex flex-wrap gap-2">
            <Button type="button">
              <Plus data-icon="inline-start" />
              {t("labelNewChat")}
            </Button>
            <Button type="button" variant="secondary">
              {t("labelHistory")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ThemeDesignTab({
  theme,
  setTheme,
  isBusy,
}: {
  theme: Theme;
  setTheme: Dispatch<SetStateAction<Theme>>;
  isBusy: boolean;
}) {
  const { t } = useT("settings", { keyPrefix: "_components.ThemeDesignTab" });
  const colorId = useId();
  const design = theme.design ?? defaultDesign;
  const preset = designPresetId(design);
  const primary = primaryColorSchema.safeParse(design.primary).data;
  const preview = { ...design, primary: primary ?? defaultDesign.primary };
  const change = (next: ThemeDesign) =>
    setTheme((current) => ({
      ...current,
      design: designPresetId(next) === "schorn" ? undefined : next,
    }));
  const bodyLabel = (font: ThemeDesign["font"]) =>
    font === "system" ? t("labelSystem") : fontNames[font];

  return (
    <TabsContent value="design">
      <FieldSet disabled={isBusy} className="min-w-0">
        <FieldLegend>{t("labelPresets")}</FieldLegend>
        <FieldDescription>{t("descriptionPresets")}</FieldDescription>
        <ChoiceCards
          label={t("labelPresets")}
          value={preset ?? ""}
          disabled={isBusy}
          className="sm:grid-cols-3 lg:grid-cols-6"
          options={presets.map(({ design, icon, value }) => ({
            description: bodyLabel(design.font) + " · " + design.radius + " px",
            icon,
            label: t("presets." + value),
            value,
          }))}
          onValueChange={(id) => {
            const selected = presets.find((option) => option.value === id);
            if (selected) change(selected.design);
          }}
        />
        <div className="mt-2 grid items-start gap-6 lg:grid-cols-2">
          <div className="grid min-w-0 gap-5">
            <Field data-invalid={!primary}>
              <FieldLabel htmlFor={colorId}>{t("labelPrimary")}</FieldLabel>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  type="color"
                  className="size-9 cursor-pointer p-0.5"
                  aria-label={t("labelPicker")}
                  value={preview.primary}
                  onChange={(event) =>
                    change({ ...design, primary: event.target.value })
                  }
                />
                <Input
                  className="w-28 font-mono"
                  id={colorId}
                  dir="ltr"
                  spellCheck={false}
                  aria-describedby={primary ? undefined : colorId + "-error"}
                  aria-invalid={!primary}
                  value={design.primary}
                  onChange={(event) =>
                    change({ ...design, primary: event.target.value })
                  }
                />
                <div className="flex flex-wrap gap-1 pointer-coarse:gap-0">
                  {designPresets.map(({ design: { primary: color } }) => (
                    <Button
                      type="button"
                      key={color}
                      variant="ghost"
                      size="icon-sm"
                      className="aria-pressed:ring-ring rounded-full p-1 aria-pressed:ring-2 pointer-coarse:size-11"
                      aria-label={t("labelApplyColor", { color })}
                      aria-pressed={primary === color}
                      onClick={() => change({ ...design, primary: color })}
                    >
                      <span
                        className="size-4.5 rounded-full border border-white/20"
                        style={{ backgroundColor: color }}
                      />
                    </Button>
                  ))}
                </div>
              </div>
              {!primary && (
                <FieldError role="alert" id={colorId + "-error"}>
                  {t("errorPrimary")}
                </FieldError>
              )}
            </Field>
            <DesignSelect
              label={t("labelBase")}
              options={baseColors}
              value={design.base}
              disabled={isBusy}
              optionLabel={(base) => t("bases." + base)}
              onChange={(base) => change({ ...design, base })}
            />
            <FieldSet className="min-w-0">
              <FieldLegend variant="label">{t("labelRadius")}</FieldLegend>
              <ChoiceCards
                label={t("labelRadius")}
                variant="segments"
                className="max-sm:grid max-sm:w-full max-sm:grid-cols-5 max-sm:gap-0 max-sm:[&_button]:px-0 max-sm:[&_button]:text-xs"
                disabled={isBusy}
                options={cornerRadii.map((radius) => ({
                  icon: Radius,
                  label: radius + " px",
                  value: String(radius),
                }))}
                value={String(design.radius)}
                onValueChange={(value) => {
                  const radius = cornerRadii.find((n) => String(n) === value);
                  if (radius !== undefined) change({ ...design, radius });
                }}
              />
            </FieldSet>
            <DesignSelect
              label={t("labelFont")}
              options={bodyFonts}
              value={design.font}
              disabled={isBusy}
              optionLabel={bodyLabel}
              onChange={(font) => change({ ...design, font })}
            />
            <DesignSelect
              label={t("labelHeading")}
              options={headingFonts}
              value={design.heading}
              disabled={isBusy}
              optionLabel={(heading) =>
                heading === "body" ? t("labelBody") : fontNames[heading]
              }
              onChange={(heading) => change({ ...design, heading })}
            />
            <Button
              type="button"
              variant="outline"
              className="h-auto min-h-8 w-fit max-w-full whitespace-normal"
              disabled={isBusy || !theme.design}
              onClick={() => change(defaultDesign)}
            >
              <RotateCcw data-icon="inline-start" />
              {t("labelReset")}
            </Button>
          </div>
          <FieldSet className="min-w-0">
            <FieldLegend variant="label">{t("labelPreview")}</FieldLegend>
            <DesignPreview design={preview} mode="light" />
            <DesignPreview design={preview} mode="dark" />
          </FieldSet>
        </div>
      </FieldSet>
    </TabsContent>
  );
}
