import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import {
  CollectionSkeleton,
  EditorSkeleton,
} from "../../app/_components/RouteSkeletons";

const meta = {
  title: "Web/RouteSkeletons",
  component: CollectionSkeleton,
} satisfies Meta<typeof CollectionSkeleton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Collection: Story = {};
export const Editor: Story = { render: () => <EditorSkeleton /> };
