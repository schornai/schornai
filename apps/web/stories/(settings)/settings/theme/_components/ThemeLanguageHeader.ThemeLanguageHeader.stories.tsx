import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { Card } from "@schornio/aibox-package-ui/components/card";
import { ThemeLanguageHeader } from "../../../../../app/(settings)/settings/theme/_components/ThemeLanguageHeader";

const meta = {
  title: "Web/(settings)/settings/theme/ThemeLanguageHeader",
  component: ThemeLanguageHeader,
  args: {
    language: "Englisch",
    defaultDescription: "Standard für alle Sprachen ohne eigenen Text",
    isDefault: false,
    disabled: false,
    onSetDefault: fn(),
  },
  decorators: [
    (Story) => (
      <Card>
        <Story />
      </Card>
    ),
  ],
} satisfies Meta<typeof ThemeLanguageHeader>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Selected: Story = {
  args: { isDefault: true },
  play: async ({ canvas }) => {
    const star = canvas.getByRole("button", {
      name: "Englisch ist Standard",
      pressed: true,
    });
    await expect(star).toBeDisabled();
  },
};
export const Disabled: Story = { args: { disabled: true } };
