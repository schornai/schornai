import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, within } from "storybook/test";
import { useState } from "react";
import { Tabs } from "@schornio/aibox-package-ui/components/tabs";
import { ThemeLogosTab } from "../../../../../app/(settings)/settings/theme/_components/ThemeLogosTab";

const meta = {
  title: "Web/(settings)/settings/theme/ThemeLogosTab",
  component: ThemeLogosTab,
  args: {
    theme: {
      version: "theme-v2",
      logo: {
        de: { url: "/api/storage/storybook-avatar.svg", alt: "Firmenlogo" },
      },
    },
    setTheme: fn(),
    setUploadingLanguages: fn(),
    isBusy: false,
  },
  decorators: [
    (Story) => (
      <Tabs value="logos">
        <Story />
      </Tabs>
    ),
  ],
  render: function Render(args) {
    const [theme, setTheme] = useState(args.theme);
    return <ThemeLogosTab {...args} theme={theme} setTheme={setTheme} />;
  },
} satisfies Meta<typeof ThemeLogosTab>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Empty: Story = { args: { theme: { version: "theme-v2" } } };
export const FirstLogo: Story = {
  args: Empty.args,
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Logo hinzufügen" }),
    );
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      await body.findByRole("dialog", { name: "Logo hinzufügen" }),
    ).toHaveAccessibleDescription(/Sprachen ohne eigenes Logo/);
  },
};
export const AdditionalLogo: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Sprachvariante hinzufügen" }),
    );
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      await body.findByRole("dialog", { name: "Sprachvariante hinzufügen" }),
    ).toHaveAccessibleDescription(/nur in dieser Sprache/);
  },
};

export const EnglishDefault: Story = {
  args: {
    theme: {
      version: "theme-v2",
      logo: {
        de: { url: "/api/storage/storybook-avatar.svg", alt: "Deutsches Logo" },
        en: {
          url: "/api/storage/storybook-avatar.svg",
          alt: "Englisches Logo",
        },
      },
    },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Englisch als Standard festlegen" }),
    );
    await expect(
      canvas.getByRole("button", {
        name: "Englisch ist Standard",
        pressed: true,
      }),
    ).toBeDisabled();
    await expect(
      canvas.getByRole("button", {
        name: "Deutsch als Standard festlegen",
        pressed: false,
      }),
    ).toBeEnabled();
  },
};
