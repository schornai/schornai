"use client";

import { Check, ChevronDown } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@schornio/aibox-package-ui/components/collapsible";
import {
  fallbackAppColor,
  sameAppColor,
} from "@schornio/aibox-package-ui/lib/app-colors";
import type { AppColor } from "@schornio/aibox-package-database/_shared/_types";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ContainerStyled } from "@schornio/aibox-package-ui/components/container-styled";
import type { Theme } from "@/lib/theme";
import { legacyColors } from "@/lib/defaultColors";
import { useDefaultColors } from "@/lib/useDefaultColors";
import { useState } from "react";
import { useT } from "next-i18next/client";

export function AppColorPicker({
  colors,
  value,
  onValueChange,
}: {
  colors?: Theme["colors"];
  value?: AppColor;
  onValueChange: (color: AppColor) => void;
}) {
  const { t } = useT("common", { keyPrefix: "_components.AppColorPicker" });
  const defaults = useDefaultColors();
  const [expanded, setExpanded] = useState(false);
  const selected = value ?? fallbackAppColor;
  const selectedLegacy = legacyColors.find(({ color }) =>
    sameAppColor(color, selected),
  );

  function swatches(entries: NonNullable<Theme["colors"]>) {
    return (
      <ul className="flex flex-wrap justify-center gap-2">
        {entries.map(({ color, id, name }) => {
          const checked = sameAppColor(color, selected);
          return (
            <li key={id ?? name}>
              <ContainerStyled
                appColor={color}
                className="focus-visible:outline-ring relative min-h-16 w-36 rounded-lg px-2 py-3 text-center text-sm font-medium wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-2"
                interactive
                render={
                  <button
                    type="button"
                    aria-pressed={checked}
                    onClick={() => onValueChange(color)}
                  />
                }
              >
                {name}
                {checked && (
                  <Check
                    className="absolute end-1 bottom-1 size-4"
                    aria-hidden="true"
                  />
                )}
              </ContainerStyled>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {swatches(colors ?? defaults)}
      {colors === undefined && (
        <Collapsible
          open={expanded}
          onOpenChange={setExpanded}
          className="flex flex-col items-center gap-3"
        >
          <CollapsibleTrigger
            render={<Button type="button" variant="outline" />}
          >
            {t(expanded ? "labelFewerColors" : "labelMoreColors")}
            {!expanded && selectedLegacy && (
              <span>· {selectedLegacy.name}</span>
            )}
            <ChevronDown
              data-icon="inline-end"
              className={expanded ? "rotate-180" : undefined}
            />
          </CollapsibleTrigger>
          <CollapsibleContent>{swatches(legacyColors)}</CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}
