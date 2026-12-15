import { userEvent, within, expect } from "storybook/test";
import { openDialog } from "../../../../.storybook/interaction-helpers";
import { repeatFixtures } from "../../../../.storybook/repeat-fixtures";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { AgentEditorRoleMCPs } from "../../../../app/(main)/agent/_components/AgentEditorRoleMCPs";

const meta = {
  title: "Web/(main)/agent/AgentEditorRoleMCPs",
  component: AgentEditorRoleMCPs,
  args: {
    mcps: [
      {
        headers: {},
        id: "11111111-1111-4111-8111-111111111111",
        type: "http",
        url: "/brand/squared.png",
        name: "Beispiel",
      },
    ],
    roleId: "11111111-1111-4111-8111-111111111111",
    roleIndex: 1,
  },
} satisfies Meta<typeof AgentEditorRoleMCPs>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const MobileActions: Story = {
  decorators: [
    (Story) => (
      <div className="w-[360px] max-w-full">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const oauth = canvas.getByRole("button", { name: "OAuth-App" });
    const headers = canvas.getByRole("button", {
      name: "HTTP Header hinzufügen",
    });
    const remove = canvas.getByRole("button", { name: "Verbindung löschen" });
    const first = oauth.getBoundingClientRect();
    const second = headers.getBoundingClientRect();
    const third = remove.getBoundingClientRect();
    const field = canvas
      .getByRole("textbox", { name: "URL" })
      .getBoundingClientRect();
    for (const button of [first, second, third]) {
      await expect(button.left).toBeCloseTo(field.left);
      await expect(button.right).toBeCloseTo(field.right);
    }
    await expect(second.top).toBeGreaterThan(first.bottom);
    await expect(third.top).toBeGreaterThan(second.bottom);
    await expect(oauth).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(oauth);
    await expect(
      canvas.getByRole("combobox", { name: "OAuth-App" }),
    ).toHaveTextContent("Ohne hinterlegte OAuth-App");
    await userEvent.click(oauth);
  },
};
export const Empty: Story = { parameters: { scenario: "empty" } };
export const Pending: Story = { parameters: { scenario: "pending" } };
export const Error: Story = { parameters: { scenario: "error" } };
export const Success: Story = { parameters: { scenario: "success" } };
export const McpsEmpty: Story = { args: { mcps: [] } };
export const McpsMultiple: Story = {
  args: { mcps: repeatFixtures(meta.args["mcps"]) },
};
export const ConfirmationOpened: Story = { play: openDialog };

export const OAuthOpened: Story = {
  args: {
    mcps: [
      {
        ...meta.args.mcps[0]!,
        name: "Beispiel",
        url: "https://mcp.example.com/mcp",
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "OAuth-App" }));
    await expect(canvas.getByRole("combobox")).toBeVisible();
  },
};
export const OAuthSelected: Story = {
  args: {
    mcps: [
      {
        ...meta.args.mcps[0]!,
        oauthConnectionId: "00000000-0000-4000-8000-000000000001",
      },
    ],
  },
};

export const StoredHeaders: Story = {
  args: { mcps: [{ ...meta.args.mcps[0]!, headers: { Authorization: null } }] },
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByLabelText("Wert");
    await expect(input).toHaveValue("");
    await expect(input).toHaveAttribute("type", "password");
    await expect(input).toHaveAttribute(
      "placeholder",
      "Gespeichert – zum Ersetzen eingeben",
    );
  },
};
