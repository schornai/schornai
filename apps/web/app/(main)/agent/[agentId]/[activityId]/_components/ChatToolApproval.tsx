"use client";
import { Check, Database, DraftingCompass, ShieldCheck, X } from "lucide-react";
import type { AppColor } from "@schornio/aibox-package-database/_shared/_types";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ChatCancelGeneration } from "./ChatCancelGeneration";
import { ChatMCPAuthorization } from "./ChatMCPAuthorization";
import { ChatToolApprovalContent } from "./ChatToolApprovalContent";
import { ChatToolApprovalStorageTransferFile } from "./ChatToolApprovalStorageTransferFile";
import { ChatToolApprovalStorageWriteFile } from "./ChatToolApprovalStorageWriteFile";
import { ChatToolApprovalWebFetch } from "./ChatToolApprovalWebFetch";
import { ChatToolApprovalWebSearch } from "./ChatToolApprovalWebSearch";
import { ContainerStyled } from "@schornio/aibox-package-ui/components/container-styled";
import type { DatabaseCatalog } from "@schornio/aibox-package-database/database/_types";
import { PlatformToolPreview } from "./PlatformToolPreview";
import type { ToolApprovalRequest } from "@schornio/aibox-realtime/documents/chat/getChatInteraction";
import type { ToolMCP } from "@schornio/aibox-package-database/chat/_types";
import { logError } from "@schornio/aibox-package-ui/components/error-log";
import { submitCurrentMessage } from "../_actions/submitCurrentMessage";
import { useAction } from "next-safe-action/hooks";
import { useCanSendMessage } from "./ChatContext";
import { useChatComposeMessage } from "./ChatComposeMessageContext";
import { useState } from "react";
import { useT } from "next-i18next/client";

export type MCPServerDisplay = { id: string; name?: string; host?: string };

export function ChatToolApproval({
  agentColor,
  databases,
  mcpServers = [],
  request,
}: {
  agentColor?: AppColor;
  databases?: DatabaseCatalog;
  mcpServers?: MCPServerDisplay[];
  request: ToolApprovalRequest;
}) {
  const { t } = useT("agent", { keyPrefix: "_components.ChatToolApproval" });
  const {
    activityId,
    agentId,
    approvalSubmitted,
    submitToolApproval,
    waitForSubmittedChanges,
  } = useChatComposeMessage();
  const [syncError, setSyncError] = useState(false);
  const canSend = useCanSendMessage();
  const { executeAsync, isPending, hasErrored } =
    useAction(submitCurrentMessage);
  const mcpInput =
    request.toolName === "mcp"
      ? (request.input as Partial<ToolMCP["input"]> | null)
      : null;
  const mcpServer = mcpServers.find(
    (server) => server.id === mcpInput?.serverId,
  );
  const disabled = !canSend || isPending || approvalSubmitted;
  const resume = () => {
    setSyncError(false);
    void waitForSubmittedChanges()
      .then(() => executeAsync({ activityId, agentId }))
      .catch((error) => {
        setSyncError(true);
        logError("ChatToolApproval", error);
      });
  };
  const submit = (approved: boolean) => {
    submitToolApproval({ approvalId: request.approvalId, approved });
    resume();
  };

  return (
    <ContainerStyled
      appColor={agentColor}
      variant="accent"
      className="bg-background dark:bg-background rounded-lg border border-(--color-default) shadow-[0_0_24px_2px_color-mix(in_oklab,var(--color-default)_35%,transparent)] ring-(--color-default) focus-within:ring-1"
    >
      <ChatToolApprovalDetails
        request={request}
        mcpServer={mcpServer}
        databases={databases}
      />
      {hasErrored || syncError ? (
        <p className="text-destructive px-3 text-sm" role="alert">
          {t("errorSubmit")}
        </p>
      ) : undefined}
      <div className="flex items-center justify-end gap-1 p-1">
        <ChatCancelGeneration />
        {(hasErrored || syncError) && approvalSubmitted ? (
          <Button
            disabled={!canSend || isPending}
            onClick={resume}
            size="sm"
            variant="ghost"
          >
            {t("labelRetry")}
          </Button>
        ) : approvalSubmitted || isPending ? (
          <p className="text-muted-foreground px-2 py-1 text-sm" role="status">
            {t("labelSubmitting")}
          </p>
        ) : (
          <>
            <Button
              disabled={disabled}
              onClick={() => submit(false)}
              size="sm"
              variant="destructive"
            >
              <X />
              {t("labelReject")}
            </Button>
            {request.toolName === "mcp" ? (
              <ChatMCPAuthorization
                agentId={agentId}
                activityId={activityId}
                approvalId={request.approvalId}
                mcpId={mcpServer?.id ?? ""}
                disabled={disabled || !mcpServer}
              />
            ) : (
              <Button
                disabled={disabled}
                onClick={() => submit(true)}
                size="sm"
                variant="default"
              >
                <Check />
                {t("labelApprove")}
              </Button>
            )}
          </>
        )}
      </div>
    </ContainerStyled>
  );
}

// Register additional tool-specific approval components here.
function ChatToolApprovalDetails({
  request,
  databases,
  mcpServer,
}: {
  mcpServer?: MCPServerDisplay;
  databases?: DatabaseCatalog;
  request: ToolApprovalRequest;
}) {
  const { t } = useT("agent", { keyPrefix: "_components.ChatToolApproval" });
  const { t: platformT } = useT("agent", {
    keyPrefix: "_components.PlatformToolPreview",
  });
  const nativeDatabase = request.toolName.startsWith("database-");
  if (nativeDatabase || request.toolName.startsWith("platform_")) {
    const target = request.input as {
      databaseId?: unknown;
      tableId?: unknown;
    } | null;
    const db = databases?.find((item) => item.id === target?.databaseId);
    const table = db?.tables.find((item) => item.id === target?.tableId);
    return (
      <ChatToolApprovalContent
        description={
          db && table ? db.name + " · " + table.name : t("descriptionAction")
        }
        icon={nativeDatabase ? <Database /> : <DraftingCompass />}
        title={platformT(`tools.${request.toolName}`, {
          defaultValue: request.toolName,
        })}
      >
        <PlatformToolPreview
          toolName={request.toolName}
          value={request.input}
        />
      </ChatToolApprovalContent>
    );
  }
  switch (request.toolName) {
    case "mcp": {
      const name = mcpServer?.name?.trim();
      const host = mcpServer?.host;
      const toolName = (request.input as Partial<ToolMCP["input"]> | null)
        ?.toolName;
      return (
        <ChatToolApprovalContent
          description={t("descriptionMCP")}
          icon={<ShieldCheck className="size-4" />}
          title={t("labelMCP")}
        >
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted-foreground">{t("labelMCPService")}</dt>
            <dd className="min-w-0 wrap-anywhere">
              {name || host || t("labelMCPUnavailable")}
              {name && host && name !== host && (
                <span className="text-muted-foreground"> ({host})</span>
              )}
            </dd>
            <dt className="text-muted-foreground">{t("labelMCPAction")}</dt>
            <dd className="min-w-0 wrap-anywhere">
              {typeof toolName === "string" && toolName.trim()
                ? toolName
                : t("labelMCPDiscovery")}
            </dd>
          </dl>
        </ChatToolApprovalContent>
      );
    }
    case "storage-copy-file":
    case "storage-move-file":
      return (
        <ChatToolApprovalStorageTransferFile
          input={request.input}
          move={request.toolName === "storage-move-file"}
        />
      );
    case "web-fetch":
      return <ChatToolApprovalWebFetch input={request.input} />;
    case "web-search":
      return <ChatToolApprovalWebSearch input={request.input} />;
    case "storage-write-file":
      return <ChatToolApprovalStorageWriteFile input={request.input} />;
    default:
      return (
        <ChatToolApprovalContent
          description={t("descriptionAction")}
          icon={<ShieldCheck className="size-4" />}
          title={t("labelTitle")}
        />
      );
  }
}
