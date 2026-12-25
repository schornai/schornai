import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { useState } from "react";
import { AppColorPicker } from "../../app/_components/AppColorPicker";
import { workspaceColors } from "@schornio/aibox-package-ui/lib/app-colors";

const meta = {
  title: "Web/AppColorPicker",
  component: AppColorPicker,
  args: { onValueChange: fn() },
  render: function Picker(args) {
    const [value, setValue] = useState(args.value);
    return (
      <AppColorPicker
        {...args}
        value={value}
        onValueChange={(color) => {
          setValue(color);
          args.onValueChange(color);
        }}
      />
    );
  },
} satisfies Meta<typeof AppColorPicker>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Cobalt: Story = { args: { value: workspaceColors.cobalt } };
export const ExistingHue: Story = {
  args: { value: { type: "color-oklch-hue", oklchHue: 30 } },
};
export const MoreColors: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { expanded: false }),
    );
    const hue = await canvas.findByRole("button", { name: "Fern" });
    await userEvent.click(hue);
    await expect(hue).toHaveAttribute("aria-pressed", "true");
  },
};
export const Custom: Story = {
  args: {
    colors: [
      {
        id: "brand",
        name: "Markenfarbe",
        color: { type: "color-rgb", red: 247, green: 218, blue: 177 },
      },
    ],
  },
};
