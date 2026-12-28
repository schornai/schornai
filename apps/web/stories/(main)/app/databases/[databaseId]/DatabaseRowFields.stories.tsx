import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseRowFields } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseCellEditor";
import { films, journal } from "./fixtures";
import { expect, fn, waitFor } from "storybook/test";
import { useArgs } from "storybook/preview-api";

const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseRowFields",
  component: DatabaseRowFields,
  args: {
    database: journal,
    tableId: films.id,
    columns: films.columns,
    values: films.rows[0]!.values,
    original: films.rows[0]!.values,
    busy: false,
    change: fn(),
    startUpload: fn(),
  },
  render: function Fields(args) {
    const [, update] = useArgs();
    return (
      <div className="max-w-md">
        <DatabaseRowFields
          {...args}
          change={(id, next) => {
            args.change(id, next);
            update({ values: { ...args.values, [id]: next } });
          }}
        />
      </div>
    );
  },
} satisfies Meta<typeof DatabaseRowFields>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Edit: Story = {
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByLabelText("Titel")).toHaveValue(
      "Die Reise zum Mond",
    );
    const seen = canvas.getByRole("checkbox", { name: "Gesehen" });
    await expect(seen).toBeChecked();
    await userEvent.click(seen);
    await waitFor(() =>
      expect(
        canvas.getByRole("checkbox", { name: "Gesehen" }),
      ).not.toBeChecked(),
    );
  },
};
