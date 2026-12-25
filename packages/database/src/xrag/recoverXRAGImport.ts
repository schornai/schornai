import { deletePreparedXRAGTransfer } from "./deletePreparedXRAGTransfer.ts";
import type { SupabaseClient } from "../_shared/_types.ts";
import { withImportLease } from "./withImportLease.ts";
import { XRAG_BUCKET } from "./_schema.ts";
import { createImportStorageClient } from "./createImportStorageClient.ts";
import { getImportBackups } from "./getImportBackups.ts";
import {
  IMPORT_STAGING_BUCKET,
  readImport,
  renewImport,
} from "./importTransaction.ts";

/** Trusted worker only. Undo is durable and repeatable; do not release reservations
 * or delete backups until every original has been restored. */
export async function recoverXRAGImport(
  id: string,
  {
    supabase,
    token,
    signal,
  }: {
    supabase: SupabaseClient;
    token?: string;
    signal?: AbortSignal;
  },
) {
  let job = await readImport(id, supabase);
  if (job.cleaned_at) return;
  if (!["committed", "rolled_back"].includes(job.state)) {
    const nextToken = crypto.randomUUID();
    let claim = supabase
      .from("xrag_import_transactions")
      .update({
        token: nextToken,
        state: "rolling_back",
        expires_at: new Date(Date.now() + 300_000).toISOString(),
      })
      .eq("id", id)
      .eq("token", job.token)
      .eq("state", job.state);
    // An active caller may unwind immediately. Maintenance only takes expired work.
    claim = token
      ? claim.eq("token", token)
      : claim.lt("expires_at", new Date().toISOString());
    const result = await claim.select("id").maybeSingle();
    if (result.error) throw new Error("XRAG_IMPORT_RECOVERY_FAILED");
    if (!result.data) return;
    job = await readImport(id, supabase);
    const storage = createImportStorageClient(id, nextToken).storage;
    await withImportLease(
      id,
      nextToken,
      supabase,
      signal,
      async (leaseSignal) => {
        if (job.files_applied) {
          const backups = getImportBackups(job.plan);
          for (const file of job.plan.files) {
            leaseSignal.throwIfAborted();
            await renewImport(id, nextToken, supabase);
            // A lost copy response can safely be retried after removing the target.
            const removed = await storage
              .from("database_files")
              .remove([file.path]);
            if (removed.error) throw new Error("XRAG_IMPORT_RECOVERY_FAILED");
            const backup = backups.get(file.path);
            if (backup) {
              const restored = await storage
                .from(backup.bucket)
                .copy(backup.path, file.path, {
                  destinationBucket: "database_files",
                });
              if (restored.error)
                throw new Error("XRAG_IMPORT_RECOVERY_FAILED");
            }
          }
        }
        const finished = await supabase.rpc("finish_xrag_import_rollback", {
          p_id: id,
          p_token: nextToken,
        });
        if (finished.error) throw new Error("XRAG_IMPORT_RECOVERY_FAILED");
      },
    );
    job = await readImport(id, supabase);
  }
  // Terminal state is durable before cleanup; failed cleanup is retried by the scheduler.
  const cleanup = job.plan.files.flatMap((file) =>
    file.stage ? [{ bucket: IMPORT_STAGING_BUCKET, path: file.stage }] : [],
  );
  for (const backup of getImportBackups(job.plan).values()) {
    if (job.state === "rolled_back" || backup.bucket === IMPORT_STAGING_BUCKET)
      cleanup.push(backup);
  }
  for (const [bucket, files] of Map.groupBy(cleanup, (file) => file.bucket)) {
    for (let index = 0; index < files.length; index += 100) {
      signal?.throwIfAborted();
      const removed = await supabase.storage
        .from(bucket)
        .remove(files.slice(index, index + 100).map((file) => file.path));
      if (removed.error) throw new Error("XRAG_IMPORT_CLEANUP_FAILED");
    }
  }
  const stagedArtifacts = job.plan.artifacts.filter(
    (a) => !a.path.startsWith("imported/"),
  );
  if (job.state === "rolled_back" && stagedArtifacts.length) {
    const removed = await supabase.storage
      .from(XRAG_BUCKET)
      .remove(stagedArtifacts.map((a) => a.path));
    if (removed.error) throw new Error("XRAG_IMPORT_CLEANUP_FAILED");
  }
  if (job.plan.source)
    await deletePreparedXRAGTransfer(job.plan.source.path, { supabase });
  const saved = await supabase
    .from("xrag_import_transactions")
    .update({ cleaned_at: new Date().toISOString() })
    .eq("id", id);
  if (saved.error) throw new Error("XRAG_IMPORT_CLEANUP_FAILED");
}
