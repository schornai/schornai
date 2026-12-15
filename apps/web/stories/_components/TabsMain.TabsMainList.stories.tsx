import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import {
  TabsMainList,
  TabsMainTriggerBase,
} from "../../app/_components/TabsMain";
import { Button } from "@schornio/aibox-package-ui/components/button";
import {
  BotMessageSquare,
  Shapes,
  Lightbulb,
  Settings2,
  CirclePlus,
} from "lucide-react";

const meta = {
  title: "Web/TabsMainList",
  component: TabsMainList,
  args: { children: "Beispielinhalt", stickyTop: false },
} satisfies Meta<typeof TabsMainList>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const StickyTop_false: Story = { args: {} };
export const StickyTop_true: Story = { args: { stickyTop: true } };
export const StickyTop_missing: Story = { args: { stickyTop: undefined } };
export const Empty: Story = { parameters: { scenario: "empty" } };
export const Pending: Story = { parameters: { scenario: "pending" } };
export const Error: Story = { parameters: { scenario: "error" } };
export const Success: Story = { parameters: { scenario: "success" } };
export const Scrolled: Story = {
  render: () => (
    <div className="h-64 overflow-auto" data-testid="scroll-area">
      <div className="h-22" />
      <TabsMainList stickyTop>
        <TabsMainTriggerBase>
          <BotMessageSquare />
          Übersicht
        </TabsMainTriggerBase>
        <TabsMainTriggerBase>
          <Shapes />
          Rollen
        </TabsMainTriggerBase>
        <TabsMainTriggerBase>
          <Lightbulb />
          Unterstützung
        </TabsMainTriggerBase>
        <TabsMainTriggerBase isCurrentView>
          <Settings2 />
          Einstellungen
        </TabsMainTriggerBase>
        <Button size="sm">
          <CirclePlus />
          Erstellen
        </Button>
      </TabsMainList>
      <p className="text-muted-foreground min-h-96 text-center leading-8">
        Wähle einen Namen für den Agenten. Der Name hilft dir, den Agenten in
        der Liste wiederzufinden.
      </p>
    </div>
  ),
  play: async ({ canvas }) => {
    const scrollArea = canvas.getByTestId("scroll-area");
    scrollArea.scrollTop = 34;
    const bar = canvas.getByRole("button", {
      name: "Einstellungen",
    }).parentElement!;
    if (
      CSS.supports("backdrop-filter", "blur(1px)") &&
      !matchMedia(
        "(prefers-reduced-transparency: reduce), (forced-colors: active)",
      ).matches
    ) {
      await expect(getComputedStyle(bar).backdropFilter).toContain(
        "blur(12px)",
      );
    }
  },
};
