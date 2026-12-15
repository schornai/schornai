"use client";

import { useRender } from "@base-ui/react/use-render";
import { mergeProps } from "@base-ui/react/merge-props";
import { cn } from "../lib/utils.ts";
import type { CSSProperties } from "react";
import type { AppColor } from "@schornio/aibox-package-database/_shared/_types";
import {
  appColorForeground,
  fallbackAppColor,
  workspaceTint,
} from "../lib/app-colors.ts";

function colorVariables(color: AppColor) {
  if (color.type === "color-oklch-hue") {
    return {
      "--color-dark": `oklch(45% 0.15 ${color.oklchHue} / .6)`,
      "--color-default": `oklch(70% 0.15 ${color.oklchHue} / .6)`,
      "--color-light": `oklch(80% 0.15 ${color.oklchHue} / .6)`,
    };
  }
  const value = `rgb(${color.red} ${color.green} ${color.blue} / ${color.opacity ?? 1})`;
  return {
    "--color-dark": value,
    "--color-default": value,
    "--color-light": value,
  };
}

type ContainerStyledProps = useRender.ComponentProps<"div"> & {
  /** Omit for a neutral panel. Pass the resource's optional color for a colored surface, including the gray fallback. */
  appColor?: AppColor;
  interactive?: boolean;
  variant?: "card" | "navigation" | "accent";
};

export function ContainerStyled(options: ContainerStyledProps) {
  const {
    appColor = fallbackAppColor,
    className,
    interactive,
    render,
    variant,
    ...props
  } = options;
  const colored = "appColor" in options && variant !== "accent";
  const navigation = variant === "navigation";
  const tint = colored && navigation ? workspaceTint(appColor) : undefined;
  const glass = navigation && (!colored || !!tint);
  const foreground = colored ? appColorForeground(appColor) : undefined;
  return useRender({
    defaultTagName: "div",
    render,
    props: {
      "data-tint": tint,
      "data-app-foreground": foreground,
      ...mergeProps<"div">(
        {
          className: cn(
            glass
              ? "sa-glass"
              : colored
                ? "bg-(--color-default) dark:bg-(--color-dark)"
                : "bg-card",
            {
              "cursor-pointer transition-colors": interactive,
              "hover:bg-(--color-light) dark:hover:bg-(--color-default)":
                interactive && colored,
              "hover:bg-muted": interactive && !colored,
              "hover:brightness-90": interactive && foreground,
              "rounded-xl border p-3 shadow-xs":
                variant === "card" || navigation,
            },
            className,
          ),
          style: {
            ...colorVariables(appColor),
            "--app-foreground": foreground,
          } as CSSProperties,
        },
        props,
      ),
    },
  });
}
