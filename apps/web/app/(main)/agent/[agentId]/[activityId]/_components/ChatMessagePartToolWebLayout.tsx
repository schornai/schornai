"use client";

import { useT } from "next-i18next/client";
import type { AppColor } from "@schornio/aibox-package-database/_shared/_types";
import type { ChatMessage } from "@schornio/aibox-package-database/chat/_types";
import { ChatStepDetails, getToolCallStatus } from "./ChatStepDetails";
import { CollapsibleTrigger } from "@schornio/aibox-package-ui/components/collapsible";
import {
  Alert,
  AlertDescription,
} from "@schornio/aibox-package-ui/components/alert";
import { ContainerChatMessagePart } from "./ContainerChatMessagePart";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { CodeInline } from "@schornio/aibox-package-ui/components/code-inline";
import { Separator } from "@schornio/aibox-package-ui/components/separator";
import type { ReactNode } from "react";

export function WebSourceLink({
  url,
  children,
}: {
  url: string;
  children: ReactNode;
}) {
  try {
    const parsed = new URL(url);
    if (
      ["https:", "http:"].includes(parsed.protocol) &&
      !parsed.username &&
      !parsed.password
    )
      return (
        <a
          className="break-words underline"
          href={parsed.href}
          target="_blank"
          rel="noopener noreferrer"
        >
          {children}
        </a>
      );
  } catch {
    /* Historical or malformed tool output remains plain text. */
  }
  return <span>{children}</span>;
}

export function ChatMessagePartToolWebLayout({
  agentColor,
  part,
  icon,
  title,
  inputLabel,
  inputValue,
  children,
}: {
  agentColor?: AppColor;
  part: Extract<
    ChatMessage["parts"][number],
    {
      type:
        | "tool-web-fetch"
        | "tool-web-search"
        | "tool-agent-search"
        | "tool-agent-ask"
        | "tool-calculator"
        | "tool-chat-set-label"
        | "tool-chat-current-date-time"
        | "tool-chat-response-suggestions";
    }
  >;
  icon: ReactNode;
  title: string;
  inputLabel: string;
  inputValue?: string;
  children: ReactNode;
}) {
  const { t } = useT("agent", {
    keyPrefix: "_components.ChatMessagePartToolWebLayout",
  });
  const output = part.output?.ok ? part.output : undefined;
  const error =
    part.state === "output-error"
      ? part.errorText
      : part.output?.ok === false
        ? part.output.error
        : undefined;
  const state = getToolCallStatus(part, part.output?.ok === false);

  return (
    <ChatStepDetails
      part={part}
      icon={icon}
      title={
        <>
          {title}
          {inputValue && <>: {inputValue}</>}
        </>
      }
      status={state}
    >
      <ContainerChatMessagePart agentColor={agentColor}>
        <div className="p-3 wrap-anywhere">
          {inputLabel}: <CodeInline>{inputValue}</CodeInline>
        </div>
        <Separator />
        <div className="flex min-w-0 flex-col gap-3 p-3 wrap-anywhere">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>
                {part.type === "tool-agent-ask"
                  ? t("errorConsultation")
                  : part.type === "tool-agent-search"
                    ? t("errorAgentSearch")
                    : error}
              </AlertDescription>
            </Alert>
          )}
          {!output && !error && <p role="status">{t(state)}</p>}
          {children}
        </div>
        <CollapsibleTrigger
          render={
            <Button
              className="w-full aria-expanded:bg-transparent"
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
