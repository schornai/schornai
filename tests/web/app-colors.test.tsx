// @vitest-environment jsdom
import "./client-setup";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { useState } from "react";
import type { AppColor } from "@schornio/aibox-package-database/_shared/_types";
import { ContainerStyled } from "@schornio/aibox-package-ui/components/container-styled";
import {
  appColorForeground,
  fallbackAppColor,
  workspaceColors,
  workspaceTint,
} from "@schornio/aibox-package-ui/lib/app-colors";
import { AppColorPicker } from "../../apps/web/app/_components/AppColorPicker";
import { initialAppColor } from "../../apps/web/lib/defaultColors";

afterEach(cleanup);

it("offers the new palette and keeps a legacy selection visible when collapsed", async () => {
  function Picker() {
    const [value, setValue] = useState<AppColor>();
    return <AppColorPicker value={value} onValueChange={setValue} />;
  }
  render(<Picker />);
  expect(screen.getAllByRole("button", { pressed: false })).toHaveLength(10);
  expect(screen.getByRole("button", { pressed: true }).textContent).toBe(
    "labelGray",
  );
  expect(screen.queryByText("Fern")).toBeNull();
  await userEvent.click(
    screen.getByRole("button", { name: "labelMoreColors" }),
  );
  await userEvent.click(await screen.findByRole("button", { name: "Fern" }));
  expect(screen.getByRole("button", { pressed: true }).textContent).toBe(
    "Fern",
  );
  await userEvent.click(
    screen.getByRole("button", { name: "labelFewerColors" }),
  );
  expect(
    screen.getByRole("button", { name: /labelMoreColors.*Fern/ }),
  ).toBeTruthy();
});

it("honors the configured palette, including an empty one", async () => {
  const color = { type: "color-oklch-hue", oklchHue: 157 } as const;
  const colors = [{ id: "brand", name: "Brand", color }];
  const onValueChange = vi.fn();
  const view = render(
    <AppColorPicker colors={colors} onValueChange={onValueChange} />,
  );
  expect(screen.getAllByRole("button")).toHaveLength(1);
  await userEvent.click(screen.getByRole("button", { name: "Brand" }));
  expect(onValueChange).toHaveBeenCalledWith(color);
  expect(initialAppColor(colors)).toEqual(color);
  view.rerender(<AppColorPicker colors={[]} onValueChange={onValueChange} />);
  expect(screen.queryByRole("button")).toBeNull();
  expect(initialAppColor([])).toEqual(fallbackAppColor);
  expect(Object.values(workspaceColors)).toContainEqual(
    initialAppColor(undefined),
  );
});

it("uses stone gray for resources with no color, including navigation, and keeps neutral surfaces separate", () => {
  render(
    <>
      <ContainerStyled>Panel</ContainerStyled>
      <ContainerStyled appColor={undefined}>Resource</ContainerStyled>
      <ContainerStyled appColor={undefined} variant="navigation">
        Header
      </ContainerStyled>
      <ContainerStyled variant="navigation">Tabs</ContainerStyled>
    </>,
  );
  expect(
    screen.getByText("Resource").style.getPropertyValue("--color-default"),
  ).toBe("rgb(102 102 102 / 1)");
  expect(screen.getByText("Resource").getAttribute("data-app-foreground")).toBe(
    "white",
  );
  expect(screen.getByText("Panel").hasAttribute("data-app-foreground")).toBe(
    false,
  );
  expect(screen.getByText("Header").getAttribute("data-tint")).toBe("gray");
  expect(screen.getByText("Tabs").hasAttribute("data-tint")).toBe(false);
  expect(screen.getByText("Tabs").classList.contains("sa-glass")).toBe(true);
});

it("matches opaque palette values and preserves theme contrast for translucent and legacy colors", () => {
  for (const [tint, color] of Object.entries(workspaceColors)) {
    expect(workspaceTint({ ...color, opacity: 1 })).toEqual(tint);
    expect(appColorForeground(color)).toBe("white");
  }
  const bright = {
    type: "color-rgb",
    red: 250,
    green: 230,
    blue: 240,
  } as const;
  expect(workspaceTint(bright)).toBeUndefined();
  expect(appColorForeground(bright)).toBe("black");
  for (const color of [
    { ...workspaceColors.olive, opacity: 0.3 },
    { type: "color-oklch-hue", oklchHue: 60 },
  ] as const) {
    expect(workspaceTint(color)).toBeUndefined();
    expect(appColorForeground(color)).toBeUndefined();
  }
});
