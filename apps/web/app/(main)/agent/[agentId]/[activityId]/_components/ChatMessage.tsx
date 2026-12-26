"use client";

import {
  Message,
  MessageContent,
} from "@schornio/aibox-package-ui/components/message";
import type { AppColor } from "@schornio/aibox-package-database/_shared/_types";
import { ChatMessageFooter } from "./ChatMessageFooter";
import { ChatMessagePart } from "./ChatMessagePart";
import { ChatMessageStep } from "./ChatMessageStep";
import type { ChatMessage as ChatMessageType } from "@schornio/aibox-package-database/chat/_types";
import { ChatMessageUser } from "./ChatMessageUser";
import { Fragment } from "react";
import { MessageScrollerItem } from "@schornio/aibox-package-ui/components/message-scroller";

type ChatMessagePart = ChatMessageType["parts"][number];

function groupMessageParts(parts: ChatMessagePart[]) {
  const visibleParts = parts.filter((part) => part.type !== "step-start");

  const partGroups: (
    | [
        "standalone",
        Extract<
          ChatMessagePart,
          {
            type:
              | "text"
              | "data-contextCompression"
              | "data-agentHandoff"
              | "tool-agent-handoff";
          }
        >,
      ]
    | ["grouped", ChatMessagePart[]]
  )[] = [];

  let currentGroup: ["grouped", ChatMessagePart[]] | undefined = undefined;

  for (const part of visibleParts) {
    if (
      part.type === "text" ||
      part.type === "data-contextCompression" ||
      part.type === "data-agentHandoff" ||
      part.type === "tool-agent-handoff"
    ) {
      if (currentGroup) {
        partGroups.push(currentGroup);
        currentGroup = undefined;
      }

      partGroups.push(["standalone", part]);
    } else {
      if (!currentGroup) {
        currentGroup = ["grouped", []];
      }
      currentGroup[1].push(part);
    }
  }

  if (currentGroup) {
    partGroups.push(currentGroup);
  }

  return partGroups;
}

export function ChatMessage({
  agentColor,
  generationPending,
  message,
}: {
  agentColor?: AppColor;
  generationPending?: boolean;
  message: ChatMessageType;
}) {
  const last = message.role === "assistant" ? message.parts.at(-1) : undefined;
  const handoff =
    last?.type === "data-agentHandoff" || last?.type === "tool-agent-handoff"
      ? last
      : undefined;
  const groups =
    message.role === "assistant"
      ? groupMessageParts(handoff ? message.parts.slice(0, -1) : message.parts)
      : [];
  return (
    <MessageScrollerItem scrollAnchor={message.role === "user"}>
      <Message align={message.role === "user" ? "end" : undefined}>
        <MessageContent>
          {message.role === "user" ? (
            <ChatMessageUser
              message={message}
              agentColor={agentColor}
              generationPending={generationPending}
            />
          ) : undefined}

          {message.role === "assistant"
            ? groups.map(([groupType, content], index) => (
                <Fragment key={`${message.id}_${groupType}_${index}`}>
                  {groupType === "standalone" ? (
                    <ChatMessagePart agentColor={agentColor} part={content} />
                  ) : undefined}
                  {groupType === "grouped" ? (
                    <ChatMessageStep
                      agentColor={agentColor}
                      parts={content}
                      active={
                        generationPending &&
                        !handoff &&
                        index === groups.length - 1
                      }
                    />
                  ) : undefined}
                </Fragment>
              ))
            : undefined}

          {!(
            message.role === "user" &&
            message.parts.some((part) => part.type === "data-voice")
          ) && <ChatMessageFooter message={message} />}
          {handoff && <ChatMessagePart part={handoff} />}
        </MessageContent>
      </Message>
    </MessageScrollerItem>
  );
}
