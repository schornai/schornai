import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { SignInWelcome } from "../../../app/signin/_components/SignInWelcome";

const meta = {
  title: "Web/SignIn/SignInWelcome",
  component: SignInWelcome,
  args: {
    children:
      "# Willkommen\n\nHier geht es zur **Anmeldung**. [Hilfe](/help)\n\n- Erster Schritt\n\n> Hinweis zur Anmeldung\n\n| Dienst | Status |\n| --- | --- |\n| Konto | Aktiv |",
  },
} satisfies Meta<typeof SignInWelcome>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const heading = canvas.getByRole("heading", { name: "Willkommen" });
    const panel = heading.closest(".bg-primary")!;
    const foreground = getComputedStyle(panel).color;

    for (const element of [
      heading,
      canvas.getByText("Hier geht es zur", { exact: false }),
      canvas.getByText("Anmeldung", { exact: true }),
      canvas.getByRole("link", { name: "Hilfe" }),
      canvas.getByRole("blockquote"),
      canvas.getByRole("columnheader", { name: "Dienst" }),
    ]) {
      await expect(getComputedStyle(element).color).toBe(foreground);
    }
    await expect(
      getComputedStyle(canvas.getByRole("listitem"), "::marker").color,
    ).toBe(foreground);
  },
};
