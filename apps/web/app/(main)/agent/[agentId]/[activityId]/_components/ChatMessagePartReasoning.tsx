"use client";

import { useT } from "next-i18next/client";
import { CollapsibleTrigger } from "@schornio/aibox-package-ui/components/collapsible";
import { ChatStepDetails } from "./ChatStepDetails";
import type { AppColor } from "@schornio/aibox-package-database/_shared/_types";
import { Brain } from "lucide-react";
import { Button } from "@schornio/aibox-package-ui/components/button";
import type { ChatMessage } from "@schornio/aibox-package-database/chat/_types";
import { ContainerChatMessagePart } from "./ContainerChatMessagePart";
import { MarkdownProse } from "@schornio/aibox-package-ui/components/markdown-prose";

export function ChatMessagePartReasoningIcon() {
  return <Brain />;
}

export function ChatMessagePartReasoning({
  agentColor,
  part,
}: {
  agentColor?: AppColor;
  part: Extract<ChatMessage["parts"][number], { type: "reasoning" }>;
}) {
  const { t } = useT("agent", {
    keyPrefix: "_components.ChatMessagePartReasoning",
  });
  return (
    <ChatStepDetails
      part={part}
      icon={<ChatMessagePartReasoningIcon />}
      title={t("labelThinking")}
    >
      <ContainerChatMessagePart agentColor={agentColor}>
        <MarkdownProse className="prose-sm max-w-full p-6">
          {part.text}
        </MarkdownProse>
        <CollapsibleTrigger
          render={
            <Button
              className="text-muted-foreground w-full aria-expanded:bg-transparent"
              size="xs"
              variant="ghost"
            >
              {t("labelClose")}
            </Button>
          }
        />
      </ContainerChatMessagePart>
    </ChatStepDetails>
  );
}
