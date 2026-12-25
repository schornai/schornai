"use client";

import { Activity, type ReactNode, useEffect, useState } from "react";
import {
  Alert,
  AlertDescription,
} from "@schornio/aibox-package-ui/components/alert";
import {
  CodeXml,
  Eye,
  FileQuestion,
  FileText,
  FoldHorizontal,
  History,
  Maximize,
  Minimize,
  RotateCw,
  Save,
  Undo2,
  UnfoldHorizontal,
} from "lucide-react";
import type {
  Storage,
  StorageFileContent,
  StorageFileObject,
  StorageObject,
} from "@schornio/aibox-package-database/storage/_types";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@schornio/aibox-package-ui/components/tabs";
import {
  getFileCategory,
  canStoreText,
} from "@schornio/aibox-package-utils/getFileTypeLabel";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { MarkdownProse } from "@schornio/aibox-package-ui/components/markdown-prose";
import { StorageBreadcrumbs } from "./StorageBreadcrumbs";
import { StorageFileActions } from "./StorageFileActions";
import { StorageFileEditor } from "./StorageFileEditor";
import { StorageFileHistory } from "./StorageHistoryDialog";
import { StorageFilePreviewMarkdown } from "./StorageFilePreviewMarkdown";
import { StorageFilePreviewTranscription } from "./transcription/StorageFilePreviewTranscription";
import { StorageHtmlFrame } from "./StorageHtmlFrame";
import { StorageMediaPreview } from "./StorageMediaPreview";
import { cn } from "@schornio/aibox-package-ui/lib/utils";
import { fileTabUrl } from "@/lib/storageViewQuery";
import { storageFileUrl } from "@/lib/storageFileUrl";
import { storageToAppBasePath } from "@/lib/storageToAppBasePath";
import { useFileViewPreference } from "./useFileViewPreferences";
import { useStorageFileDraft } from "./useStorageFileDraft";
import { useT } from "next-i18next/client";

type Props = {
  fileContent: StorageFileContent;
  fileObject: StorageObject;
  storage: Storage;
  canWrite?: boolean;
  detailView?: boolean;
  source?: string;
  filesOnly?: boolean;
};

export function StorageFilePreview(props: Props) {
  const { fileObject, fileContent, storage } = props;
  if (props.detailView && fileObject.file)
    return (
      <FileTabs
        key={JSON.stringify([storage, fileObject.path])}
        {...props}
        fileObject={fileObject}
      />
    );

  // Chat tool results are snapshots. Do not mount a live editor or execute
  // scripts from an attachment inside a message.
  return (
    <>
      {fileObject.file && (
        <div className="flex justify-end">
          <StorageFileActions
            file={fileObject}
            hasTextSource={
              fileContent?.type === "markdown" && canStoreText(fileObject.path)
            }
            storage={storage}
            canWrite={props.canWrite}
            navigateAfterChange
          />
        </div>
      )}
      {fileContent?.type === "markdown" ? (
        <StorageFilePreviewMarkdown
          fileContent={fileContent}
          fileObject={fileObject}
          storage={storage}
        />
      ) : (
        <ModelContent {...props} />
      )}
    </>
  );
}

function ModelContent({
  fileObject,
  fileContent,
  storage,
  canWrite,
  onEditingChange,
}: Props & { onEditingChange?: (editing: boolean) => void }) {
  const { t } = useT("common", { keyPrefix: "_components.StorageFilePreview" });
  if (fileContent?.type === "transcript")
    return (
      <StorageFilePreviewTranscription
        canWrite={canWrite}
        onEditingChange={onEditingChange}
        fileContent={fileContent}
        fileObject={fileObject}
        storage={storage}
      />
    );
  if (fileContent?.type === "markdown" && fileContent.current)
    return (
      <pre className="p-4 font-mono text-sm leading-6 [overflow-wrap:anywhere] whitespace-pre-wrap">
        {fileContent.current}
      </pre>
    );
  return (
    <Alert className="mx-auto mt-6 max-w-xl">
      <FileQuestion />
      <AlertDescription>
        {t(
          fileContent?.type === "markdown"
            ? "descriptionEmpty"
            : getFileCategory(fileObject.path) === "unknown"
              ? "descriptionUnknown"
              : "descriptionPending",
        )}
      </AlertDescription>
    </Alert>
  );
}

function TextPage({
  children,
  contained,
  editor,
}: {
  children: ReactNode;
  contained: boolean;
  editor?: boolean;
}) {
  // Keep the editor mounted when changing width so Monaco retains its
  // selection, undo stack and scroll position. Only Monaco scrolls its text.
  return (
    <div
      className={cn(
        "absolute inset-0",
        editor ? "overflow-hidden" : "overflow-auto",
        contained && "@3xl/file:bg-muted @3xl/file:p-6",
      )}
    >
      <div
        data-slot="text-page"
        className={cn(
          editor ? "h-full" : "min-h-full",
          contained &&
            "@3xl/file:bg-card @3xl/file:ring-border mx-auto max-w-3xl @3xl/file:shadow-md @3xl/file:ring-1",
          contained &&
            (editor
              ? "@3xl/file:[&_:is(.monaco-editor,.monaco-editor-background,.margin)]:bg-card! @3xl/file:px-6 @3xl/file:py-10"
              : "[overflow-wrap:anywhere] @3xl/file:p-12"),
        )}
      >
        {children}
      </div>
    </div>
  );
}

function activeFileTab(
  requested: string | null,
  available: { history: boolean; preview: boolean; source: boolean },
) {
  if (requested === "model") return "model";
  if (requested === "history" && available.history) return "history";
  if (available.source && (requested === "source" || requested === "edit"))
    return "source";
  if (available.preview) return "preview";
  return available.source ? "source" : "model";
}

function FileTabs({
  fileObject: file,
  fileContent,
  storage,
  source,
  canWrite,
  filesOnly,
}: Props & { fileObject: StorageFileObject }) {
  const { t } = useT("common", { keyPrefix: "_components.StorageFilePreview" });
  const { t: editorLabel } = useT("common", {
    keyPrefix: "_components.StorageFileEditor",
  });
  const { t: historyLabel } = useT("common", {
    keyPrefix: "_components.StorageHistoryDialog",
  });
  const params = useSearchParams();
  const router = useRouter();
  const category = getFileCategory(file.path, file.type);
  const html =
    storage.type === "documentRepository" && /\.html?$/i.test(file.path);
  const image = category === "image";
  const media =
    category === "audio" ||
    category === "video" ||
    /^(audio|video)\//i.test(file.type);
  const markdown = /\.(?:md|mdx|markdown)$/i.test(file.path);
  const preview = html || image || media || markdown;
  const hasSource = source !== undefined && canStoreText(file.path);
  const history = !!canWrite && storage.type === "documentRepository";
  const urlTab = params.get("tab") ?? params.get("view");
  // The address bar changes immediately, while Next updates useSearchParams
  // in a transition. Keep the controls responsive until that navigation lands.
  const [pendingTab, setPendingTab] = useState<string>();
  const tab = activeFileTab(pendingTab ?? urlTab, {
    history,
    preview,
    source: hasSource,
  });
  useEffect(() => () => setPendingTab(undefined), [urlTab]);
  function selectTab(next: unknown) {
    if (typeof next !== "string" || next === tab) return;
    window.history.pushState(null, "", fileTabUrl(window.location.href, next));
    setPendingTab(next);
  }
  const [editingSegment, setEditingSegment] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [contained, setContained] = useFileViewPreference("readingWidth");
  const [revision, setRevision] = useState(0);
  const [sdkToolbar, setSdkToolbar] = useState<HTMLSpanElement | null>(null);
  const draft = useStorageFileDraft(
    storage,
    file.path,
    hasSource && canWrite ? source : undefined,
  );
  const unsaved = draft.dirty || draft.isPending || editingSegment;
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
  // Reset fullscreen and the preview only when leaving the file, not when
  // the user switches tabs within it.
  useEffect(() => {
    return () => {
      setFullscreen(false);
      // Reopen with a fresh iframe grant or media element. A Web Audio
      // graph cannot be reattached to a previously connected element.
      if (media || html) setRevision((value) => value + 1);
    };
  }, [media, html]);
  useEffect(() => {
    if (!fullscreen) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented)
        setFullscreen(false);
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [fullscreen]);
  const fullscreenLabel = t(
    fullscreen ? "labelExitFullscreen" : "labelFullscreen",
  );
  const editing = tab === "source" && canWrite && hasSource;
  const textView =
    tab === "source" ||
    (tab === "preview" && markdown) ||
    (tab === "model" && fileContent?.type === "markdown");
  const widthLabel = t(contained ? "labelFullWidth" : "labelReadingWidth");
  return (
    <Tabs
      value={tab}
      onValueChange={selectTab}
      className={cn(
        "bg-background @container/file flex min-h-0 min-w-0 flex-1 gap-0",
        fullscreen
          ? "fixed inset-0 z-50 h-dvh overflow-hidden"
          : "min-h-[max(22rem,calc(100dvh-14rem))]",
      )}
    >
      <div className="flex min-h-10 shrink-0 items-center gap-1 px-2 py-1">
        <TabsList aria-label={t("labelView")} variant="line">
          {preview && (
            <TabsTrigger
              value="preview"
              title={t("labelPreview")}
              aria-label={t("labelPreview")}
            >
              <Eye />
              <span className="hidden @[830px]/file:inline">
                {t("labelPreview")}
              </span>
            </TabsTrigger>
          )}
          {hasSource && (
            <TabsTrigger
              value="source"
              title={t("labelSource")}
              aria-label={t("labelSource")}
            >
              <CodeXml />
              <span className="hidden @[830px]/file:inline">
                {t("labelSource")}
              </span>
              {draft.dirty && (
                <span
                  aria-label={t("labelUnsaved")}
                  className="bg-primary size-1.5 rounded-full"
                />
              )}
            </TabsTrigger>
          )}
          <TabsTrigger
            value="model"
            title={t(media ? "labelTranscript" : "labelMarkdown")}
            aria-label={t(media ? "labelTranscript" : "labelMarkdown")}
          >
            <FileText />
            <span className="hidden @[830px]/file:inline">
              {t(media ? "labelTranscript" : "labelMarkdown")}
            </span>
          </TabsTrigger>
          {history && (
            <TabsTrigger
              value="history"
              aria-label={historyLabel("labelHistory")}
              title={historyLabel("labelHistory")}
            >
              <History />
              <span className="hidden @[830px]/file:inline">
                {historyLabel("labelHistory")}
              </span>
            </TabsTrigger>
          )}
        </TabsList>
        <div className="ml-auto flex min-w-0 justify-end overflow-hidden px-1">
          <StorageBreadcrumbs
            basePathApp={storageToAppBasePath(storage) ?? ""}
            path={file.path}
            filesOnly={filesOnly}
            compact
            onNavigate={
              unsaved
                ? (event) => {
                    if (!window.confirm(t("descriptionLeave")))
                      event.preventDefault();
                  }
                : undefined
            }
          />
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {editing && (
            <>
              <Button
                size="sm"
                variant="ghost"
                className="max-sm:size-7 max-sm:p-0"
                aria-label={editorLabel("labelDiscard")}
                disabled={!draft.dirty || draft.isPending}
                onClick={draft.discard}
              >
                <Undo2 />
                <span className="hidden @[830px]/file:inline">
                  {editorLabel("labelDiscard")}
                </span>
              </Button>
              <ButtonAction
                size="sm"
                className="max-sm:size-7 max-sm:p-0"
                isPending={draft.isPending}
                hasErrored={!!draft.error}
                disabled={!draft.dirty && draft.error !== "errorIndex"}
                onClick={draft.save}
                aria-label={editorLabel("labelSave")}
              >
                <Save />
                <span className="hidden @[830px]/file:inline">
                  {editorLabel("labelSave")}
                </span>
              </ButtonAction>
            </>
          )}
          {textView && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="hidden @3xl/file:inline-flex"
              title={widthLabel}
              aria-label={widthLabel}
              onClick={() => setContained(!contained)}
            >
              {contained ? <UnfoldHorizontal /> : <FoldHorizontal />}
            </Button>
          )}
          {tab === "preview" && html && (
            <span className="contents" ref={setSdkToolbar} />
          )}
          {((tab === "preview" && html) || tab === "model") && (
            <Button
              variant="ghost"
              size="icon-sm"
              title={t("labelReload")}
              aria-label={t("labelReload")}
              onClick={() =>
                tab === "model" ? router.refresh() : setRevision((n) => n + 1)
              }
            >
              <RotateCw />
            </Button>
          )}
          <Button
            size="icon-sm"
            variant="ghost"
            title={fullscreenLabel}
            aria-label={fullscreenLabel}
            onClick={() => setFullscreen(!fullscreen)}
          >
            {fullscreen ? <Minimize /> : <Maximize />}
          </Button>
        </div>
      </div>
      {editing && draft.error && (
        <p role="alert" className="text-destructive px-3 py-1 text-sm">
          {editorLabel(draft.error)}
        </p>
      )}
      {preview && (
        <TabsContent value="preview" className="relative min-h-0 overflow-auto">
          {tab === "preview" && (
            <div key={revision} className="absolute inset-0 flex flex-col">
              {html ? (
                <StorageHtmlFrame
                  storage={storage}
                  path={file.path}
                  toolbar={sdkToolbar}
                  className="h-full w-full border-0 bg-white"
                />
              ) : media ? (
                <StorageMediaPreview fileObject={file} storage={storage} />
              ) : image ? (
                <img
                  src={storageFileUrl(storage, file.path)}
                  alt={file.name}
                  className="h-full w-full object-contain"
                />
              ) : (
                <TextPage contained={contained}>
                  <MarkdownProse className="max-w-none p-4">
                    {source}
                  </MarkdownProse>
                </TextPage>
              )}
            </div>
          )}
        </TabsContent>
      )}
      {hasSource && (
        <TabsContent
          value="source"
          className="relative min-h-0 overflow-hidden"
        >
          <TextPage contained={contained} editor>
            <StorageFileEditor
              path={file.path}
              value={draft.text ?? source}
              readOnly={!canWrite || draft.isPending}
              onChange={draft.change}
              onSave={draft.save}
            />
          </TextPage>
        </TabsContent>
      )}
      <TabsContent
        value="model"
        keepMounted={editingSegment}
        className="relative min-h-0 overflow-auto"
      >
        <Activity mode={tab === "model" ? "visible" : "hidden"}>
          <TextPage contained={contained && fileContent?.type === "markdown"}>
            <ModelContent
              fileObject={file}
              fileContent={fileContent}
              storage={storage}
              canWrite={canWrite}
              onEditingChange={setEditingSegment}
            />
          </TextPage>
        </Activity>
      </TabsContent>
      {history && (
        <TabsContent value="history" className="relative min-h-0 overflow-auto">
          {tab === "history" && (
            <div className="absolute inset-0">
              <StorageFileHistory
                storage={storage}
                path={file.path}
                dirty={unsaved}
                onRestored={draft.discard}
              />
            </div>
          )}
        </TabsContent>
      )}
    </Tabs>
  );
}
