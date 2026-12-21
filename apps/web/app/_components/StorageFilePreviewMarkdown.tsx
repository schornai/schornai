import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@schornio/aibox-package-ui/components/empty";
import type {
  Storage,
  StorageFileContent,
  StorageObject,
} from "@schornio/aibox-package-database/storage/_types";
import { Code } from "@schornio/aibox-package-ui/components/code";
import { FileIcon } from "./FileIcon";
import { MarkdownProse } from "@schornio/aibox-package-ui/components/markdown-prose";
import { getFileCategory } from "@schornio/aibox-package-utils/getFileTypeLabel";
import { storageFileUrl } from "@/lib/storageFileUrl";
import { useT } from "next-i18next/client";

export function StorageFilePreviewMarkdown({
  fileContent,
  fileObject,
  storage,
}: {
  fileContent: Extract<StorageFileContent, { type: "markdown" }>;
  fileObject: StorageObject;
  storage?: Storage;
}) {
  const { t } = useT("common", { keyPrefix: "_components.StorageFilePreview" });
  const fileExtension = fileObject.path.split(".").pop();
  const fileCategory =
    fileExtension === "md" ? "rich-text" : getFileCategory(fileObject.path);

  switch (fileCategory) {
    case "code":
      return (
        <div className="[&_>_pre]:scroll-fade-x w-full max-w-full overflow-x-scroll [&_>_pre]:rounded-md [&_>_pre]:p-3">
          <Code
            lang={/\.html?$/i.test(fileObject.path) ? "html" : fileExtension}
          >
            {fileContent.current}
          </Code>
        </div>
      );
    case "plain-text":
      return (
        <pre className="rounded-md border p-3 text-sm whitespace-break-spaces shadow-md">
          {fileContent.current}
        </pre>
      );
    case "presentation":
    case "rich-text":
    case "spreadsheet":
    case "image":
      return (
        <>
          {fileCategory === "image" && storage ? (
            <div className="bg-muted overflow-hidden rounded-md border shadow-md">
              <img
                className="max-h-80 w-full object-contain"
                alt={fileObject.name}
                src={storageFileUrl(storage, fileObject.path)}
              />
            </div>
          ) : undefined}
          {fileContent.current ? (
            <MarkdownProse className="bg-background max-w-full rounded-md border p-3 shadow-md">
              {fileContent.current}
            </MarkdownProse>
          ) : (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileIcon path={fileObject.path} />
                </EmptyMedia>
                <EmptyTitle>{t("descriptionEmpty")}</EmptyTitle>
              </EmptyHeader>
            </Empty>
          )}
        </>
      );
    default:
      return <pre className="whitespace-pre-wrap">{fileContent.current}</pre>;
  }
}
