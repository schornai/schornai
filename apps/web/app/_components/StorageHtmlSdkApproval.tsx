"use client";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@schornio/aibox-package-ui/components/alert-dialog";
import { Table2, X } from "lucide-react";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import type { SdkApproval } from "@/lib/htmlSdk/dispatch";
import { StorageHtmlSdkRow } from "./StorageHtmlSdkRow";
import { cn } from "@schornio/aibox-package-ui/lib/utils";
import { useT } from "next-i18next/client";

const prompts = {
  ask: ["labelAsk", "descriptionAsk"],
  auto: ["labelEnable", "descriptionAuto"],
  external: ["labelRead", "descriptionExternal"],
  profile: ["labelProfile", "descriptionProfile"],
} as const;
const fieldLabels = {
  email: "labelEmail",
  firstName: "labelFirstName",
  id: "labelId",
  lastName: "labelLastName",
  name: "labelName",
} as const;
const operations = {
  "files.create": "labelCreateFile",
  "files.delete": "labelRemoveFile",
  "files.mkdir": "labelFolder",
  "files.transcribe": "labelTranscribe",
  "files.update": "labelUpdateFile",
  "table.create": "labelCreateRow",
  "table.delete": "labelRemoveRow",
  "table.update": "labelUpdateRow",
} as const;

const rowPrompts = {
  "table.create": "descriptionCreateRow",
  "table.delete": "descriptionRemoveRow",
  "table.update": "descriptionUpdateRow",
} as const;

export function StorageHtmlSdkApproval({
  approval,
  path,
  isPending,
  failed,
  accept,
  reject,
}: {
  approval: SdkApproval;
  path: string;
  isPending: boolean;
  failed?: boolean;
  accept: () => void;
  reject: () => void;
}) {
  const { t } = useT("common", {
    keyPrefix: "_components.StorageHtmlSdkApproval",
  });
  const { target, request, mode, resource } = approval;
  const remove = request.op === "table.delete" || request.op === "files.delete";
  const [title, description] = prompts[mode];
  const rowPrompt =
    mode === "ask" && request.op in rowPrompts
      ? rowPrompts[request.op as keyof typeof rowPrompts]
      : undefined;
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !isPending) reject();
      }}
    >
      <AlertDialogContent
        className={cn(
          "max-h-[90dvh] overflow-auto",
          approval.row && "data-[size=default]:sm:max-w-md",
        )}
      >
        <AlertDialogHeader className="min-w-0">
          <AlertDialogTitle>{t(title)}</AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere">
            {t(rowPrompt ?? description, { path })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {resource.type === "user" ? (
          <ul className="list-inside list-disc text-sm">
            {resource.fields.map((field) => (
              <li key={field}>{t(fieldLabels[field])}</li>
            ))}
          </ul>
        ) : (
          <div className="flex min-w-0 flex-col gap-2 wrap-anywhere">
            <strong className="flex items-center gap-2 text-sm">
              {resource.type === "table" && (
                <Table2
                  className="text-muted-foreground size-4 shrink-0"
                  aria-hidden
                />
              )}
              {target}
            </strong>
            {!rowPrompt && request.op in operations && (
              <p className="text-sm">
                {t(operations[request.op as keyof typeof operations])}
              </p>
            )}
            {"path" in request && (
              <code className="text-sm">{request.path}</code>
            )}
            {approval.row && (
              <StorageHtmlSdkRow
                row={approval.row}
                update={request.op === "table.update"}
              />
            )}
            {"base64" in request && (
              <p className="text-sm">
                {t("labelBinary", {
                  bytes: atob(request.base64).length,
                  type: request.mimeType ?? "application/octet-stream",
                })}
              </p>
            )}
            {"text" in request && (
              <pre className="bg-muted max-h-48 overflow-auto rounded-md p-2 text-xs whitespace-pre-wrap">
                {request.text}
              </pre>
            )}
          </div>
        )}
        {failed && (
          <p role="alert" className="text-destructive text-sm">
            {t("errorWrite")}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>
            {t(failed ? "labelClose" : "labelReject")}
          </AlertDialogCancel>
          {!failed && (
            <ButtonAction
              variant={remove ? "destructive" : "default"}
              isPending={isPending}
              onClick={accept}
            >
              {remove && <X data-icon="inline-start" />}
              {t(mode === "ask" ? "labelConfirm" : "labelAllow")}
            </ButtonAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
