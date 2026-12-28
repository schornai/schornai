import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { startPageSettings } from "../../../.storybook/start-page-fixtures";
import { StartPageEditor } from "../../../app/(settings)/_components/StartPageEditor";

const meta = {
  title: "Web/(settings)/StartPageEditor",
  component: StartPageEditor,
  args: { ...startPageSettings, scope: "personal" },
} satisfies Meta<typeof StartPageEditor>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const System: Story = {
  args: { scope: "system" },
};
export const Locked: Story = {
  args: {
    system: { ...startPageSettings.system, allowUserOverride: false },
    personal: { mode: "dashboard", agentId: null },
  },
};
export const Unavailable: Story = {
  args: {
    personal: {
      mode: "agent",
      agentId: "44444444-4444-4444-8444-444444444444",
    },
  },
};
export const Error: Story = { parameters: { scenario: "error" } };
export const Pending: Story = { parameters: { scenario: "pending" } };
export const ChooseAgent: Story = {
  async play({ canvas, canvasElement, userEvent }) {
    const save = canvas.getByRole("button", { name: "Speichern" });
    await expect(save).toBeDisabled();
    await userEvent.click(canvas.getByLabelText("Meine Startseite"));
    const popup = within(canvasElement.ownerDocument.body);
    await userEvent.type(
      await popup.findByLabelText("Nach Agent oder Arbeitsplatz suchen"),
      "Vertrieb",
    );
    await userEvent.click(
      await popup.findByRole("option", { name: /Assistent · Vertrieb/ }),
    );
    await expect(canvas.getByText("Assistent · Vertrieb")).toBeVisible();
    await expect(save).toBeEnabled();
  },
};
