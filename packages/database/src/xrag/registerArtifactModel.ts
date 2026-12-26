import {
  canonicalOllamaName,
  ollamaAliases,
} from "../aiModel/canonicalOllamaName.ts";
import { importedOllamaLocation } from "xrag/ollamaModelLocation";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "../_shared/_types.ts";
import type { XRAG } from "./_schema.ts";
import { mapAIModel } from "../aiModel/_mappers.ts";
import { ollamaManifestSchema } from "xrag/schema";

async function ollamaRegistration(
  xrag: Extract<XRAG, { xrag_type: "ollamaModel" }>,
  manifest: Buffer | undefined,
  supabase: SupabaseClient,
  existingId?: string,
) {
  if (!manifest) throw new Error("XRAG_MISSING_PAYLOAD");
  ollamaManifestSchema.parse(JSON.parse(manifest.toString("utf8")));
  const digest = createHash("sha256").update(manifest).digest("hex");
  const { identifier } = importedOllamaLocation(xrag);
  // A pre-existing tag may have been discovered before its archive arrived,
  // or published with a custom archive identifier or implicit :latest.
  const { data: row, error } = await supabase
    .from("ai_models")
    .select()
    .in("type", ["ollama_llm_v1", "ollama_embedding_v1"])
    .in("config->>ollamaIdentifier", ollamaAliases(identifier))
    .maybeSingle();
  if (error) throw new Error("MODEL_READ_FAILED");
  if (existingId && existingId !== row?.id)
    throw new Error("XRAG_MODEL_IDENTIFIER_CONFLICT");
  const existing = row && mapAIModel(row);
  if (existing && existing.type !== xrag.meta.type)
    throw new Error("XRAG_MODEL_TYPE_CONFLICT");
  const previous = existing?.config;
  // The installer will never overwrite a local tag. Keep the active model's
  // registration intact until its owner removes that tag.
  if (
    (previous?.discovered || previous?.digest) &&
    previous.availability !== "missing" &&
    previous.digest !== digest
  )
    throw new Error("XRAG_MODEL_DIGEST_CONFLICT");
  // New publications and discovery must compete for the same unique key
  // even when an archive uses a different, human-assigned identifier.
  const registrationId =
    row?.identifier ??
    (xrag.ollamaIdentifier
      ? canonicalOllamaName(identifier)
      : xrag.meta.identifier);
  return {
    config: {
      availability:
        previous?.digest === digest ? previous.availability : "missing",
      contextSize: xrag.meta.contextSize,
      digest,
      ollamaIdentifier: previous?.ollamaIdentifier ?? identifier,
      publishedDigest: digest,
      ...(registrationId !== xrag.meta.identifier && {
        publishedIdentifier: xrag.meta.identifier,
      }),
      ...(xrag.meta.type === "ollama_llm_v1"
        ? {
            featureThinking: xrag.meta.featureThinking,
            featureTools: xrag.meta.featureTools,
            featureVision: xrag.meta.featureVision,
          }
        : { embeddingVectorSize: xrag.meta.embeddingVectorSize }),
    },
    identifier: registrationId,
    row,
  };
}

/** Server-only: global admin publication registers a model once for the whole instance. */
export async function registerArtifactModel(
  xrag: XRAG,
  metadata: Map<string, Buffer>,
  { supabase }: { supabase: SupabaseClient },
) {
  if (xrag.xrag_type !== "mlxWhisperModel" && xrag.xrag_type !== "ollamaModel")
    return undefined;
  const { data: existing, error } = await supabase
    .from("ai_models")
    .select("id,type,config")
    .eq("identifier", xrag.meta.identifier)
    .maybeSingle();
  if (error) throw new Error("MODEL_READ_FAILED");
  const type =
    xrag.xrag_type === "mlxWhisperModel" ? "mlx_whisper_v1" : xrag.meta.type;
  if (existing && existing.type !== type)
    throw new Error("MODEL_TYPE_CONFLICT");
  const previous = existing?.config as { fileSystemIdentifier?: string } | null;
  // Preserve old model paths; new installs on all machines use the same identifier.
  const fileSystemIdentifier =
    previous?.fileSystemIdentifier ??
    createHash("sha256").update(xrag.meta.identifier).digest("hex");
  const ollama =
    xrag.xrag_type === "ollamaModel"
      ? await ollamaRegistration(
          xrag,
          metadata.get("manifest.json"),
          supabase,
          existing?.id,
        )
      : undefined;
  let image: { path: string; storage: string; type: string } | undefined;
  for (const extension of ["png", "jpg", "gif", "webp"]) {
    const bytes = metadata.get(`image.${extension}`);
    if (!bytes) continue;
    const path = `xrag/${createHash("sha256").update(bytes).digest("hex")}.${extension}`;
    const { error: imageError } = await supabase.storage
      .from("model_images")
      .upload(path, bytes, {
        upsert: true,
        contentType: extension === "jpg" ? "image/jpeg" : `image/${extension}`,
      });
    if (imageError) throw new Error("MODEL_IMAGE_FAILED");
    image = { path, storage: "model_images", type: "supabase-storage-path" };
    break;
  }
  const values = {
    config: ollama?.config ?? { fileSystemIdentifier },
    identifier: ollama?.identifier ?? xrag.meta.identifier,
    name: xrag.meta.name,
    type,
    ...(metadata.has("description.md")
      ? { description: metadata.get("description.md")!.toString("utf8") }
      : {}),
    ...(image ? { image } : {}),
  } as const;
  const models = supabase.from("ai_models");
  // Discovery runs concurrently. A stale write must fail and be retried
  // against the new snapshot rather than publishing a private replacement.
  const result = !ollama
    ? await models.upsert(values, { onConflict: "identifier" })
    : ollama.row
      ? await models
          .update(values)
          .eq("id", ollama.row.id)
          .eq("config", JSON.stringify(ollama.row.config))
          .select("id")
          .single()
      : await models.insert(values);
  if (result.error) throw new Error("MODEL_REGISTRATION_FAILED");
  return xrag.xrag_type === "mlxWhisperModel"
    ? fileSystemIdentifier
    : undefined;
}
