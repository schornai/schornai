import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { useState } from "react";
import { Tabs } from "@schornio/aibox-package-ui/components/tabs";
import { ThemeTextTab } from "../../../../../app/(settings)/settings/theme/_components/ThemeTextTab";
const meta = {
  title: "Web/(settings)/settings/theme/ThemeTextTab",
  component: ThemeTextTab,
  args: {
    welcomeMessage: { de: "# Willkommen" },
    accessMessage: {},
    onWelcomeMessageChange: fn(),
    onAccessMessageChange: fn(),
    disabled: false,
  },
  decorators: [
    (Story) => (
      <Tabs value="texts">
        <Story />
      </Tabs>
    ),
  ],
  render: function Render(args) {
    const [welcomeMessage, onWelcomeMessageChange] = useState(
      args.welcomeMessage,
    );
    const [accessMessage, onAccessMessageChange] = useState(args.accessMessage);
    return (
      <ThemeTextTab
        {...args}
        welcomeMessage={welcomeMessage}
        onWelcomeMessageChange={onWelcomeMessageChange}
        accessMessage={accessMessage}
        onAccessMessageChange={onAccessMessageChange}
      />
    );
  },
} satisfies Meta<typeof ThemeTextTab>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Empty: Story = {
  args: { welcomeMessage: {}, accessMessage: {} },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("button", { name: "Text hinzufügen" }),
    ).toBeEnabled();
    await expect(
      canvas.getByRole("button", { name: "Vorlage hinzufügen" }),
    ).toBeEnabled();
  },
};

export const IndependentDefaults: Story = {
  args: {
    welcomeMessage: { de: "Willkommen", en: "Welcome" },
    accessMessage: {
      de: { subject: "Dein Zugang", body: "Hallo {{firstName}}" },
      en: { subject: "Your account", body: "Hello {{firstName}}" },
    },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getAllByRole("button", {
        name: "Englisch als Standard festlegen",
      })[1]!,
    );
    await expect(
      canvas.getByRole("button", {
        name: "Deutsch ist Standard",
        pressed: true,
      }),
    ).toBeDisabled();
    await expect(
      canvas.getByRole("button", {
        name: "Englisch ist Standard",
        pressed: true,
      }),
    ).toBeDisabled();
  },
};
