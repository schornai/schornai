"use client";
import { Separator } from "@schornio/aibox-package-ui/components/separator";
import { XRAGIdentitySettings } from "../../../../../_components/xrag/XRAGIdentitySettings";
import { useDocumentRepositoryEditor } from "./DocumentRepositoryEditor";
import { DocumentRepositoryEditorSettingsAppearance } from "./DocumentRepositoryEditorSettingsAppearance";
import { DocumentRepositoryEditorSettingsDescription } from "./DocumentRepositoryEditorSettingsDescription";
import { DocumentRepositoryEditorSettingsWorkspace } from "./DocumentRepositoryEditorSettingsWorkspace";

export function DocumentRepositoryEditorSettings({
  mode = "update",
}: {
  mode?: "create" | "update";
}) {
  const { defaultDocumentRepository } = useDocumentRepositoryEditor();
  return (
    <>
      <DocumentRepositoryEditorSettingsDescription />

      <Separator className="my-10" />

      <DocumentRepositoryEditorSettingsAppearance />

      <Separator className="my-10" />

      <DocumentRepositoryEditorSettingsWorkspace />

      {mode === "update" && defaultDocumentRepository?.id && (
        <>
          <Separator className="my-10" />
          <XRAGIdentitySettings
            kind="documentRepository"
            id={defaultDocumentRepository.id}
          />
        </>
      )}
    </>
  );
}
