import type { SupabaseClient } from "@schornio/aibox-package-database/_shared/_types";
import type { DocumentRepository } from "@schornio/aibox-package-database/documentRepositories/_types";
import type { StorageObject } from "@schornio/aibox-package-database/storage/_types";
import { StorageSession } from "@schornio/aibox-package-database/storage/_utils/StorageSession";
import { list } from "@schornio/aibox-package-database/storage/list";
import { tryAsync } from "@schornio/aibox-package-utils/tryAsync";

export function getRepositoryHtmlPreview(
  repository: DocumentRepository,
  objects: StorageObject[],
) {
  if (!repository.htmlPreview?.autoOpen) return undefined;
  for (const name of repository.htmlPreview.startFiles) {
    const file = objects.find((object) => object.file && object.name === name);
    if (!file) continue;

    const parents = file.path.split("/").slice(0, -1).filter(Boolean);
    const folderHref = [
      `/app/documents/${repository.id}/files`,
      ...parents.map(encodeURIComponent),
    ].join("/");
    return {
      folderHref,
      fileHref: `${folderHref}/${encodeURIComponent(name)}`,
    };
  }
  return undefined;
}

export async function getRepositoryRootHtmlPreview(
  repository: DocumentRepository,
  supabase: SupabaseClient,
) {
  if (!repository.htmlPreview?.autoOpen) return undefined;
  const { data } = await tryAsync(() =>
    list(
      "/",
      new StorageSession({
        storage: {
          type: "documentRepository",
          documentRepositoryId: repository.id,
          workspaceId: repository.workspaceId,
        },
        supabaseStorage: supabase.storage,
      }),
    ),
  );
  return data ? getRepositoryHtmlPreview(repository, data) : undefined;
}
