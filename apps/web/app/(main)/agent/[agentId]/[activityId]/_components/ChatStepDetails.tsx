"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useT } from "next-i18next/client";
import { CircleX, LoaderCircle } from "lucide-react";
import type { ChatMessage } from "@schornio/aibox-package-database/chat/_types";
import { cn } from "@schornio/aibox-package-ui/lib/utils";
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

type ToolCallPart = Extract<
  ChatMessage["parts"][number],
  { toolCallId: string }
>;
type ReasoningPart = Extract<
  ChatMessage["parts"][number],
  { type: "reasoning" }
>;

export const StepPreviewContext = createContext(false);

export function getToolCallStatus(part: ToolCallPart, failed = false) {
  if (
    part.state === "output-denied" ||
    (part.state === "approval-responded" && !part.approval.approved)
  )
    return "labelDenied";
  if (failed || part.state === "output-error") return "errorRequest";
  if (part.state === "approval-requested") return "labelApproval";
  if (part.state === "output-available" && !part.preliminary)
    return "labelDone";
  return "labelPending";
}

export function ChatStepDetails({
  part,
  icon,
  title,
  status = part.type === "reasoning"
    ? part.state === "streaming"
      ? "labelPending"
      : "labelDone"
    : getToolCallStatus(part),
  statusLabel,
  children,
}: {
  part: ToolCallPart | ReasoningPart;
  icon: ReactNode;
  title: ReactNode;
  status?: ReturnType<typeof getToolCallStatus>;
  statusLabel?: string;
  children: ReactNode;
}) {
  const preview = useContext(StepPreviewContext);
  const { t } = useT("agent", {
    keyPrefix: "_components.ChatMessagePartToolWebLayout",
  });
  const label = statusLabel ?? t(status);
  const pending = status === "labelPending";
  const showStatusText = status === "labelApproval" || status === "labelDenied";
  const row = (
    <Marker render={preview ? undefined : <CollapsibleTrigger />}>
      <MarkerIcon>{icon}</MarkerIcon>
      <MarkerContent
        className={cn({
          truncate: preview,
          shimmer: pending,
        })}
      >
        {title}{" "}
        <span className={showStatusText ? undefined : "sr-only"}>
          · {label}
        </span>
      </MarkerContent>
      {(pending || status === "errorRequest") && (
        <span aria-hidden="true" className="inline-flex shrink-0" title={label}>
          {pending ? (
            <LoaderCircle className="motion-safe:animate-spin" />
          ) : (
            <CircleX className="text-destructive" />
          )}
        </span>
      )}
    </Marker>
  );
  if (preview) return row;
  return (
    <Collapsible>
      {row}
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}
