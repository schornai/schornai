import { StorageFileActions } from "../../../../../../_components/StorageFileActions";
import { notFound } from "next/navigation";
import { getWorkspaceClaims } from "../../../../../../_models/getWorkspaceClaims";
import {
  HeaderMain,
  HeaderMainContent,
  HeaderMainAsideContent,
} from "@schornio/aibox-package-ui/components/header-main";
import type { DocumentRepository } from "@schornio/aibox-package-database/documentRepositories/_types";
import { FolderOpen } from "lucide-react";
import { StorageFilePreview } from "../../../../../../_components/StorageFilePreview";
import type { StorageObject } from "@schornio/aibox-package-database/storage/_types";
import { StorageSession } from "@schornio/aibox-package-database/storage/_utils/StorageSession";
import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import { getCurrentUserConfigFavorites } from "../../../../../../_models/currentUserConfigFavorites";
import { loadStorageFile } from "../../../../../../_models/loadStorageFile";
import { tryAsync } from "@schornio/aibox-package-utils/tryAsync";

export async function File({
  file,
  repository: documentRepository,
}: {
  file: StorageObject;
  repository: DocumentRepository;
}) {
  const [supabase, workspaceClaims, { favorites, showInSidebar, version }] =
    await Promise.all([
      createSupabaseServerClient(),
      getWorkspaceClaims(),
      getCurrentUserConfigFavorites(),
    ]);
  const canWrite =
    workspaceClaims.isAdmin ||
    workspaceClaims.claims.some(
      (claim) =>
        claim.id === documentRepository.workspaceId &&
        ["editor", "workspace-admin", "admin"].includes(claim.claim ?? ""),
    );

  const storage = {
    documentRepositoryId: documentRepository.id,
    type: "documentRepository" as const,
    workspaceId: documentRepository.workspaceId,
  };

  const storageSession = new StorageSession({
    storage,
    supabaseStorage: supabase.storage,
  });

  const { data } = await tryAsync(() =>
    loadStorageFile(file.path, storageSession),
  );
  if (!data) notFound();

  return (
    <>
      <HeaderMain appColor={documentRepository.color}>
        <HeaderMainContent>
          <FolderOpen />
          {documentRepository.name}
        </HeaderMainContent>
        <HeaderMainAsideContent>
          {file.file && (
            <StorageFileActions
              file={file}
              favorites={{ favorites, showInSidebar, version }}
              hasTextSource={data.source !== undefined}
              storage={storage}
              canWrite={canWrite}
              navigateAfterChange
              options
            />
          )}
        </HeaderMainAsideContent>
      </HeaderMain>

      <StorageFilePreview
        key={file.path}
        detailView
        canWrite={canWrite}
        filesOnly={documentRepository.htmlPreview?.autoOpen}
        {...data}
        fileObject={file}
        storage={storage}
      />
    </>
  );
}
