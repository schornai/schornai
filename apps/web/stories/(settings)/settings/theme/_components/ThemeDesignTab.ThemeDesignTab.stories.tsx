import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { defaultDesign } from "@schornio/aibox-package-database/config/themeDesign";
import { fn } from "storybook/test";
import { useState } from "react";
import { Tabs } from "@schornio/aibox-package-ui/components/tabs";
import { ThemeDesignTab } from "../../../../../app/(settings)/settings/theme/_components/ThemeDesignTab";

const meta = {
  title: "Web/(settings)/settings/theme/ThemeDesignTab",
  component: ThemeDesignTab,
  args: {
    theme: {
      version: "theme-v2",
    },
    setTheme: fn(),
    isBusy: false,
  },
  decorators: [
    (Story) => (
      <Tabs value="design">
        <Story />
      </Tabs>
    ),
  ],
  render: function Render(args) {
    const [theme, setTheme] = useState(args.theme);
    return <ThemeDesignTab {...args} theme={theme} setTheme={setTheme} />;
  },
} satisfies Meta<typeof ThemeDesignTab>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};

export const Invalid: Story = {
  args: {
    theme: {
      version: "theme-v2",
      design: { ...defaultDesign, primary: "#12" },
    },
  },
};
export const Pending: Story = {
  args: {
    isBusy: true,
    theme: {
      version: "theme-v2",
      design: {
        base: "gray",
        font: "system",
        heading: "body",
        primary: "#fcba32",
        radius: 0,
      },
    },
  },
};
