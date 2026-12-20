"use client";

import { useState } from "react";
import { useT } from "next-i18next/client";
import { StepPreviewContext } from "./ChatStepDetails";
import { ChatMessagePart, ChatMessagePartIcon } from "./ChatMessagePart";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@schornio/aibox-package-ui/components/collapsible";
import {
  Marker,
  MarkerContent,
  MarkerIcon,
} from "@schornio/aibox-package-ui/components/marker";
import type { AppColor } from "@schornio/aibox-package-database/_shared/_types";
import type { ChatMessage } from "@schornio/aibox-package-database/chat/_types";
import { ChevronRight } from "lucide-react";
import { cn } from "@schornio/aibox-package-ui/lib/utils";

type Part = ChatMessage["parts"][number];
function stepKey(part: Part, index: number) {
  if ("toolCallId" in part) return `tool:${part.toolCallId}`;
  if (part.type === "reasoning" && part.id !== undefined)
    return `reasoning:id:${part.id}:${index}`;
  return `${part.type}:${index}`;
}

function LatestStep({
  part,
  parts,
}: {
  part: Part;
  parts: ChatMessage["parts"];
}) {
  const id = stepKey(part, parts.length - 1);
  const [currentId, setCurrentId] = useState(id);
  const [outgoingId, setOutgoingId] = useState<string>();
  if (currentId !== id) {
    setCurrentId(id);
    setOutgoingId(currentId);
  }
  const outgoing =
    outgoingId &&
    parts.find((candidate, index) => stepKey(candidate, index) === outgoingId);
  return (
    <StepPreviewContext value={true}>
      <div
        className="relative mt-2 overflow-hidden pl-3"
        aria-live="polite"
        aria-atomic="true"
      >
        {outgoing && (
          <div
            key={outgoingId}
            aria-hidden="true"
            inert
            className="animate-out fade-out slide-out-to-top-full fill-mode-forwards absolute inset-x-0 top-0 pl-3 duration-200 motion-reduce:hidden"
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget)
                setOutgoingId(undefined);
            }}
          >
            <ChatMessagePart part={outgoing} />
          </div>
        )}
        <div
          key={id}
          className={cn(
            outgoing &&
              "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-full duration-200",
          )}
        >
          <ChatMessagePart part={part} />
        </div>
      </div>
    </StepPreviewContext>
  );
}

export function ChatMessageStep({
  active = false,
  agentColor,
  parts,
}: {
  active?: boolean;
  agentColor?: AppColor;
  parts: ChatMessage["parts"];
}) {
  const [open, setOpen] = useState(false);
  const { t } = useT("agent", { keyPrefix: "_components.ChatMessageStep" });
  const last = parts.at(-1);
  const showLatest =
    last && (last.type === "reasoning" || "toolCallId" in last);
  const streaming = parts.some(
    (part) =>
      "state" in part &&
      (part.state === "streaming" || part.state === "input-streaming"),
  );

  const uniquePartTypes = Array.from(
    new Set(
      parts.map((part) =>
        part.type.startsWith("tool-platform_")
          ? ("tool-platform_" as const)
          : part.type.startsWith("tool-database-")
            ? ("tool-database-" as const)
            : part.type,
      ),
    ),
  );

  if (parts.length === 1 && !showLatest) {
    return <ChatMessagePart agentColor={agentColor} part={parts[0]!} />;
  }

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Marker render={<CollapsibleTrigger className="group/button" />}>
        <MarkerContent className={cn({ shimmer: streaming })}>
          {t("labelSteps", { count: parts.length })}
        </MarkerContent>
        {uniquePartTypes.map((partType) => (
          <MarkerIcon key={partType}>
            <ChatMessagePartIcon partType={partType} />
          </MarkerIcon>
        ))}
        <MarkerIcon>
          <ChevronRight className="transition-transform duration-300 group-data-panel-open/button:rotate-90" />
        </MarkerIcon>
      </Marker>

      {active && !open && showLatest && (
        <LatestStep part={last} parts={parts} />
      )}
      <CollapsibleContent>
        <div className="flex flex-col gap-3 py-3 pl-3">
          {parts.map((part, index) => (
            <ChatMessagePart
              agentColor={agentColor}
              key={stepKey(part, index)}
              part={part}
            />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
