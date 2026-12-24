import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { FieldGroup } from "@schornio/aibox-package-ui/components/field";
import { useArgs } from "storybook/preview-api";
import { expect, fn } from "storybook/test";
import { DatabaseTableAccessFields } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseTableAccessFields";

const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseTableAccessFields",
  component: DatabaseTableAccessFields,
  args: {
    value: {
      userRead: { mode: "all" },
      editorRead: { mode: "all" },
      editorWrite: { mode: "all" },
    },
    onChange: fn(),
  },
  render: function Fields(args) {
    const [, update] = useArgs();
    return (
      <FieldGroup className="max-w-md">
        <DatabaseTableAccessFields
          {...args}
          onChange={(value) => update({ value })}
        />
      </FieldGroup>
    );
  },
} satisfies Meta<typeof DatabaseTableAccessFields>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const choices = canvas.getAllByRole("combobox");
    await expect(choices).toHaveLength(3);
    for (const choice of choices)
      await expect(choice).toHaveTextContent("Alle Zeilen");
  },
};
