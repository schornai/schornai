import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { useState } from "react";
import { Tabs } from "@schornio/aibox-package-ui/components/tabs";
import { ThemeBaseTab } from "../../../../../app/(settings)/settings/theme/_components/ThemeBaseTab";

const meta = {
  title: "Web/(settings)/settings/theme/ThemeBaseTab",
  component: ThemeBaseTab,
  args: { value: "", onChange: fn(), disabled: false, invalid: false },
  decorators: [
    (Story) => (
      <Tabs value="base">
        <Story />
      </Tabs>
    ),
  ],
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return (
      <ThemeBaseTab
        {...args}
        value={value}
        onChange={(next) => {
          setValue(next);
          args.onChange(next);
        }}
      />
    );
  },
} satisfies Meta<typeof ThemeBaseTab>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Custom: Story = {
  args: {
    value:
      ':root {\n  --primary: oklch(0.55 0.18 270);\n  --font-sans: "Public Sans", sans-serif;\n}\n\n.dark {\n  --primary: oklch(0.75 0.15 270);\n}',
  },
};
export const Invalid: Story = {
  args: { value: "--primary: coral;", invalid: true },
};
