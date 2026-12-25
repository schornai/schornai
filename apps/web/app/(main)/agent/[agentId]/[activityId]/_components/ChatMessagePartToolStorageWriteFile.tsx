import { useT } from "next-i18next/client";
import { ChatStepDetails, getToolCallStatus } from "./ChatStepDetails";
import { CollapsibleTrigger } from "@schornio/aibox-package-ui/components/collapsible";
import { File, FilePenLine } from "lucide-react";
import type { AppColor } from "@schornio/aibox-package-database/_shared/_types";
import { Button } from "@schornio/aibox-package-ui/components/button";
import type { ChatMessage } from "@schornio/aibox-package-database/chat/_types";
import { CodeInline } from "@schornio/aibox-package-ui/components/code-inline";
import { ContainerChatMessagePart } from "./ContainerChatMessagePart";
import Link from "next/link";
import { StorageFilePreview } from "../../../../../_components/StorageFilePreview";
import { storageAppPath } from "@/lib/storageToAppBasePath";

const writeLabels = {
  labelPending: "labelWritePending",
  labelApproval: "labelWriteApproval",
  labelDenied: "labelWriteDenied",
  labelDone: "labelWritten",
  errorRequest: "errorWrite",
} as const;

export function ChatMessagePartToolStorageWriteFileIcon() {
  return <FilePenLine />;
}

export function ChatMessagePartToolStorageWriteFile({
  agentColor,
  part,
}: {
  agentColor?: AppColor;
  part: Extract<
    ChatMessage["parts"][number],
    { type: "tool-storage-write-file" }
  >;
}) {
  const { t } = useT("agent", { keyPrefix: "_components.ChatToolCallStorage" });
  const status = getToolCallStatus(
    part,
    part.state === "output-available" && !part.preliminary && !part.output?.ok,
  );
  const partOutput =
    status === "labelDone" && part.output?.ok ? part.output : undefined;

  return (
    <ChatStepDetails
      part={part}
      icon={<ChatMessagePartToolStorageWriteFileIcon />}
      title={
        <>
          {t("labelWrite")} {part.input?.path}
        </>
      }
      status={status}
    >
      <ContainerChatMessagePart agentColor={agentColor}>
        <div className="p-3 wrap-anywhere">
          <p
            role={status === "errorRequest" ? "alert" : "status"}
            className={
              status === "errorRequest" ? "text-destructive" : undefined
            }
          >
            {t(writeLabels[status])}
            {part.input?.path && (
              <>
                : <CodeInline>{part.input.path}</CodeInline>
              </>
            )}
          </p>

          {partOutput && (
            <Button
              nativeButton={false}
              render={
                <Link
                  href={storageAppPath(
                    partOutput.storage,
                    partOutput.storagePath,
                  )}
                />
              }
              size="xs"
              variant="outline"
            >
              <File />
              {t("labelOpenDocument")}
            </Button>
          )}
        </div>
        <hr />

        {partOutput ? (
          <div className="p-3">
            <StorageFilePreview
              fileContent={{
                current: part.input?.content ?? "",
                type: "markdown",
              }}
              fileObject={{
                ...partOutput.file,
                path: partOutput.storagePath,
              }}
              storage={partOutput.storage}
            />
          </div>
        ) : undefined}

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
