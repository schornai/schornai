"use client";
import { StoragePickerDialog } from "./StoragePickerDialog";
import { storageTransferFile } from "../_actions/storageTransferFile";
import { type ReactElement, type ReactNode, useId, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useT } from "next-i18next/client";
import {
  Copy,
  FolderInput,
  Download,
  Ellipsis,
  FileDown,
  History,
  RotateCw,
  SlidersHorizontal,
  TextCursorInput,
  X,
} from "lucide-react";
import type {
  Storage,
  StorageFileObject,
} from "@schornio/aibox-package-database/storage/_types";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { DocumentRepositoryIconGroupActionFavorite } from "../(main)/app/documents/_components/DocumentRepositoryIconGroupActionFavorite";
import type { SettingFavorites } from "@schornio/aibox-package-database/config/favoritesSchema";
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@schornio/aibox-package-ui/components/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@schornio/aibox-package-ui/components/dialog";
import { Input } from "@schornio/aibox-package-ui/components/input";
import {
  Field,
  FieldLabel,
  FieldDescription,
} from "@schornio/aibox-package-ui/components/field";
import { StorageActionMenu } from "./StorageActionMenu";
import { storageFileAction } from "../_actions/storageFileAction";
import { storageAppPath } from "@/lib/storageToAppBasePath";
import {
  canStoreText,
  fileNeedsProcessing,
  isTextFile,
} from "@schornio/aibox-package-utils/getFileTypeLabel";

export function StorageFileActions({
  file,
  favorites,
  storage,
  canWrite = false,
  hasTextSource,
  navigateAfterChange = false,
  busy = false,
  children,
  options = false,
}: {
  file: StorageFileObject;
  favorites?: SettingFavorites;
  storage: Storage;
  canWrite?: boolean;
  hasTextSource?: boolean;
  navigateAfterChange?: boolean;
  busy?: boolean;
  options?: boolean;
  children?: (actions: ReactNode) => ReactElement;
}) {
  const { t } = useT("common", { keyPrefix: "_components.StorageFileActions" });
  const id = useId();
  const router = useRouter();
  const repository = storage.type === "documentRepository";
  const removeLabel = repository ? "labelTrash" : "labelDelete";
  const [transfer, setTransfer] = useState<"copy" | "move">();
  const [action, setAction] = useState<"rename" | "delete" | "process">();
  const [name, setName] = useState(file.name);
  const [message, setMessage] = useState<string>();
  const [error, setError] = useState(false);
  const { executeAsync, isPending } = useAction(storageFileAction);
  function openParentFolder() {
    const folder = file.path.split("/").slice(0, -1).join("/");
    router.push(
      `${storageAppPath(storage, folder)}${repository ? "?preview=off" : ""}`,
    );
  }
  // Detail views already have a verified source. Folder menus only have metadata.
  const text =
    hasTextSource ??
    (isTextFile(file.path) ||
      (canStoreText(file.path) &&
        (file.readableContent === "text" || file.type?.startsWith("text/"))));
  const processing = fileNeedsProcessing(file.path);
  const downloadableText = processing ? file.readableContent : text;
  const processable = processing || text;
  const url = (format: string) =>
    `/api/storage-file/download?${new URLSearchParams({ storage: JSON.stringify(storage), path: file.path, format })}`;
  return (
    <>
      <StorageActionMenu
        children={children}
        trigger={
          <Button
            variant="ghost"
            size={options ? "default" : "icon"}
            aria-label={
              options
                ? t("labelOptions")
                : t("labelActions", { name: file.name })
            }
          >
            {options ? (
              <>
                <SlidersHorizontal />
                <span className="sr-only sm:not-sr-only">
                  {t("labelOptions")}
                </span>
              </>
            ) : (
              <Ellipsis />
            )}
          </Button>
        }
        items={
          <DropdownMenuGroup>
            {repository && favorites && (
              <>
                <DocumentRepositoryIconGroupActionFavorite
                  display="menu"
                  documentRepository={{ id: storage.documentRepositoryId }}
                  target={{ filePath: file.path }}
                  favorites={favorites}
                />
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem render={<a href={url("original")} download />}>
              <Download />
              {t("labelDownloadOriginal")}
            </DropdownMenuItem>
            {downloadableText && (
              <DropdownMenuItem render={<a href={url("processed")} download />}>
                <FileDown />
                {t("labelDownloadProcessed")}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              disabled={busy}
              onClick={() => setTransfer("copy")}
            >
              <Copy />
              {t("labelCopy")}
            </DropdownMenuItem>
            {canWrite && (
              <DropdownMenuItem
                disabled={busy}
                onClick={() => setTransfer("move")}
              >
                <FolderInput />
                {t("labelMove")}
              </DropdownMenuItem>
            )}
            {canWrite && (
              <>
                {repository && !options && (
                  <DropdownMenuItem
                    disabled={busy}
                    onClick={() =>
                      router.push(
                        `${storageAppPath(storage, file.path)}?view=history`,
                      )
                    }
                  >
                    <History />
                    {t("labelHistory")}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  disabled={busy}
                  onClick={() => {
                    setName(file.name);
                    setError(false);
                    setAction("rename");
                  }}
                >
                  <TextCursorInput />
                  {t("labelRename")}
                </DropdownMenuItem>
                {processable && (
                  <DropdownMenuItem
                    disabled={busy}
                    onClick={() => {
                      setError(false);
                      setAction("process");
                    }}
                  >
                    <RotateCw />
                    {t("labelProcess")}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  disabled={busy}
                  variant="destructive"
                  onClick={() => {
                    setError(false);
                    setAction("delete");
                  }}
                >
                  <X />
                  {t(removeLabel)}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuGroup>
        }
      />
      <StoragePickerDialog
        open={Boolean(transfer)}
        onOpenChange={(open) => {
          if (!open) setTransfer(undefined);
        }}
        mode="folder"
        currentStorage={canWrite ? storage : undefined}
        title={t(transfer === "move" ? "labelMove" : "labelCopy")}
        description={t(
          transfer === "move" ? "descriptionMove" : "descriptionCopy",
          { name: file.name },
        )}
        onSelect={async (selection) => {
          const response = await storageTransferFile({
            from: { storage, path: file.path },
            to: { storage: selection.storage, folder: selection.path },
            move: transfer === "move",
          });
          if (!response?.data || !response.data.result)
            throw new Error(response?.data?.error ?? "TRANSFER_FAILED");
          setMessage(
            response.data.result.processing === "error"
              ? "descriptionTransferProcessingError"
              : "descriptionTransferred",
          );
          if (transfer === "move" && navigateAfterChange) openParentFolder();
          router.refresh();
        }}
      />
      {message && !children && (
        <p role="status" className="text-muted-foreground text-sm">
          {t(message)}
        </p>
      )}
      {message &&
        children &&
        createPortal(
          <p
            role="status"
            className="bg-background fixed right-4 bottom-4 rounded-lg border p-3 text-sm"
          >
            {t(message)}
          </p>,
          document.body,
        )}
      <Dialog
        open={Boolean(action)}
        onOpenChange={(open) => {
          if (!open && !isPending) setAction(undefined);
        }}
      >
        <DialogContent>
          <form
            className="contents"
            onSubmit={async (event) => {
              event.preventDefault();
              if (!action || isPending) return;
              setError(false);
              setMessage(undefined);
              try {
                const result = await executeAsync({
                  action,
                  storage,
                  path: file.path,
                  newName: name,
                });
                if (!result?.data) throw new Error();
                const data = result.data;
                if ("processing" in data)
                  setMessage(
                    data.processing === "unsupported"
                      ? "descriptionUnsupported"
                      : "descriptionQueued",
                  );
                if (navigateAfterChange && !("processing" in data)) {
                  if (data.file)
                    router.push(storageAppPath(storage, data.file.path));
                  else if (data.deleted) openParentFolder();
                }
                router.refresh();
                setAction(undefined);
              } catch {
                setError(true);
              }
            }}
          >
            <DialogHeader>
              <DialogTitle>
                {t(
                  action === "delete"
                    ? removeLabel
                    : action === "process"
                      ? "labelProcess"
                      : "labelRename",
                )}
              </DialogTitle>
              {action !== "rename" && (
                <DialogDescription>
                  {t(
                    action === "delete"
                      ? repository
                        ? "descriptionTrash"
                        : "descriptionDelete"
                      : "descriptionProcess",
                    { name: file.name },
                  )}
                </DialogDescription>
              )}
            </DialogHeader>
            {action === "rename" && (
              <Field>
                <FieldLabel className="sr-only" htmlFor={id}>
                  {t("labelName")}
                </FieldLabel>
                <Input
                  id={id}
                  value={name}
                  required
                  maxLength={200}
                  disabled={isPending}
                  onChange={(event) => setName(event.target.value)}
                />
              </Field>
            )}
            {error && (
              <FieldDescription role="alert">
                {t(action === "rename" ? "errorRename" : "errorAction")}
              </FieldDescription>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setAction(undefined)}
              >
                {t("labelCancel")}
              </Button>
              <ButtonAction
                type="submit"
                isPending={isPending}
                variant={action === "delete" ? "destructive" : "default"}
              >
                {t(
                  action === "delete" && repository
                    ? "labelTrash"
                    : "labelConfirm",
                )}
              </ButtonAction>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
