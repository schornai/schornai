import { type ImportPlan, IMPORT_STAGING_BUCKET } from "./importTransaction.ts";
import { StorageSession } from "../storage/_utils/StorageSession.ts";
import { archiveBucket } from "../storage/_utils/repositoryHistory.ts";

/** One immutable copy serves as rollback data and, if the import succeeds,
 * as the previous version. The durable plan also covers recovery after a
 * restart. Older plans, placeholders and orphan sidecars use staging only. */
export function getImportBackups(plan: ImportPlan) {
  const versions = new Map<string, string>();
  const originals = new Set(
    plan.files
      .filter((file) => file.path === file.basePath && file.hadOriginal)
      .map((file) => file.path),
  );
  for (const { storage, path, versionId } of plan.processing) {
    const { storagePath } = StorageSession.getStoragePath(path, storage);
    if (versionId && originals.has(storagePath))
      versions.set(storagePath, versionId);
  }
  const backups = new Map<string, { bucket: string; path: string }>();
  for (const file of plan.files) {
    if (!file.hadOriginal) continue;
    const versionId = versions.get(file.basePath);
    backups.set(
      file.path,
      versionId
        ? {
            bucket: archiveBucket,
            path: versionId + "/file" + file.path.slice(file.basePath.length),
          }
        : { bucket: IMPORT_STAGING_BUCKET, path: file.backup },
    );
  }
  return backups;
}
