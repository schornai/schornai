import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";
import { ModelRemove } from "../../../../app/(settings)/models/_components/ModelRemove";
const meta = {
  title: "Web/(settings)/models/ModelRemove",
  component: ModelRemove,
  args: {
    model: {
      id: "local",
      name: "nomic-embed-text:latest",
      identifier: "nomic-embed-text:latest",
      type: "ollama_embedding_v1",
      ollama: {
        availability: "available",
        discovered: true,
        digest: "example-digest",
      },
      usage: { agents: [], indexes: ["Anleitungen", "Handbücher"] },
    },
  },
} satisfies Meta<typeof ModelRemove>;
export default meta;
export const Default: StoryObj<typeof meta> = {};
export const ConfirmOllama: StoryObj<typeof meta> = {
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Modell löschen" }),
    );
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      await body.findByText("Anleitungen, Handbücher"),
    ).toBeVisible();
  },
};
