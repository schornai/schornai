import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Calculator } from "lucide-react";
import { ChatStepDetails } from "../../../../../../app/(main)/agent/[agentId]/[activityId]/_components/ChatStepDetails";

const meta = {
  title: "Web/Agent/ChatToolCall",
  component: ChatStepDetails,
  args: {
    part: {
      type: "tool-calculator",
      toolCallId: "calculation",
      state: "input-available",
      input: { expression: "6 × 7" },
    },
    icon: <Calculator />,
    title: "Taschenrechner: 6 × 7",
    children: "6 × 7 = 42",
  },
} satisfies Meta<typeof ChatStepDetails>;
export default meta;
export const Pending: StoryObj<typeof meta> = {};
