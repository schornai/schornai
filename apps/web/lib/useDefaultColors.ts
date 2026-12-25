"use client";

import { defaultColors } from "./defaultColors";
import { useT } from "next-i18next/client";

export function useDefaultColors() {
  const { t } = useT("common", { keyPrefix: "_components.AppColorPicker" });
  return defaultColors.map((entry) => ({ ...entry, name: t(entry.name) }));
}
